import { describe, expect, it } from 'vitest';
import {
  calculateMonth,
  calculateWeek,
  createEmptyMonthlySheet,
  DEFAULT_RATES,
  emptyDayHours,
  evaluateMonthlySheetLock,
  isFinancialAuditLocked,
  SUBMISSION_GRACE_MS,
} from '../src/shared/calculator';
import {
  KHAMAEL_ID,
  RANA_ID,
  SEED_HOLIDAYS,
  SEED_MONTHLY_SHEETS,
  SEED_PROFILES,
  SEED_SETTINGS,
  SEED_USERS,
} from '../src/shared/demo-seed';
import {
  buildMultiProfessorWorkbook,
  buildProfessorMonthlyWorkbook,
  importProfessorMonthlyExcelBuffer,
} from '../src/services/excelExporter';
import type { WeekSheet } from '../src/shared/types';

function makeWeek(overrides: Partial<WeekSheet> = {}): WeekSheet {
  return {
    weekIndex: 1,
    startDate: '2026-12-06',
    endDate: '2026-12-10',
    undergrad: emptyDayHours(),
    masters: emptyDayHours(),
    phd: emptyDayHours(),
    mastersMultiplierEnabled: true,
    phdMultiplierEnabled: true,
    supervision: { educational: 0, committees: 0, other: 0 },
    ...overrides,
  };
}

describe('Payroll Calculation Engine (محرك الحسابات)', () => {
  it('matches Dr. Khamael December 2026 Excel sheet exactly (1,200,000 IQD)', () => {
    const khamael = SEED_USERS.find((u) => u.id === KHAMAEL_ID)!;
    const decSheet = SEED_MONTHLY_SHEETS.find((s) => s.id === `${KHAMAEL_ID}:2026-12`)!;

    const result = calculateMonth(decSheet, {
      weeklyQuota: khamael.weeklyQuota, // 4
      academicTitle: khamael.academicTitle, // أستاذ
      rates: DEFAULT_RATES,
      holidays: SEED_HOLIDAYS,
      autoDeductHolidays: true,
    });

    expect(result.weeks.map((w) => w.payableUndergrad)).toEqual([4, 4, 4, 4, 0]);
    expect(result.weeks.map((w) => w.payablePostgrad)).toEqual([12, 12, 12, 8, 8]);
    expect(result.weeks.map((w) => w.totalAmount)).toEqual([
      280_000,
      280_000,
      280_000,
      200_000,
      160_000,
    ]);
    expect(result.totalPayableUndergrad).toBe(16);
    expect(result.totalUndergradAmount).toBe(160_000);
    expect(result.totalPayablePostgrad).toBe(52);
    expect(result.totalPostgradAmount).toBe(1_040_000);
    expect(result.grandTotal).toBe(1_200_000);
    expect(result.tafqeet).toBe('مليون ومائتان ألف دينار عراقي فقط لا غير');
  });

  it('matches Dr. Khamael November 2026 mid-month promotion sheet (760,000 IQD)', () => {
    const khamael = SEED_USERS.find((u) => u.id === KHAMAEL_ID)!;
    const novSheet = SEED_MONTHLY_SHEETS.find((s) => s.id === `${KHAMAEL_ID}:2026-11`)!;

    const result = calculateMonth(novSheet, {
      weeklyQuota: khamael.weeklyQuota,
      academicTitle: khamael.academicTitle,
      rates: DEFAULT_RATES,
      holidays: SEED_HOLIDAYS,
      autoDeductHolidays: true,
    });

    // Weeks 1-3 at assistant professor rates (8,000 / 12,000) -> 160,000 each
    expect(result.weeks[0].effectiveTitle).toBe('أستاذ مساعد');
    expect(result.weeks[0].totalAmount).toBe(160_000);
    expect(result.weeks[1].totalAmount).toBe(160_000);
    expect(result.weeks[2].totalAmount).toBe(160_000);
    // Week 4 promoted to professor rates (10,000 / 20,000) -> 280,000
    expect(result.weeks[3].effectiveTitle).toBe('أستاذ');
    expect(result.weeks[3].promotionNote).toBe('تغيير اللقب العلمي إلى أستاذ');
    expect(result.weeks[3].totalAmount).toBe(280_000);
    expect(result.grandTotal).toBe(760_000);
  });

  it('deducts quota deficit from postgraduate hours first', () => {
    const week = makeWeek({
      undergrad: { ...emptyDayHours(), sun: 2 }, // 2 < quota 4 => raw = -2
      masters: { ...emptyDayHours(), mon: 3 },   // 3 * 2 = 6 postgrad
      supervision: { educational: 0, committees: 0, other: 0 },
    });

    const result = calculateWeek(week, {
      weeklyQuota: 4,
      academicTitle: 'أستاذ',
      rates: DEFAULT_RATES,
      holidays: [],
      autoDeductHolidays: true,
    });

    expect(result.rawUndergrad).toBe(-2);
    expect(result.payableUndergrad).toBe(0);
    expect(result.deficitDeductedFromPostgrad).toBe(2);
    expect(result.payablePostgrad).toBe(4);
    expect(result.totalAmount).toBe(4 * 20_000);
  });

  it('includes committee hours in undergrad total before quota subtraction', () => {
    const week = makeWeek({
      undergrad: { ...emptyDayHours(), sun: 3 },
      supervision: { educational: 1, committees: 3, other: 2 },
    });

    const result = calculateWeek(week, {
      weeklyQuota: 4,
      academicTitle: 'مدرس',
      rates: DEFAULT_RATES,
      holidays: [],
      autoDeductHolidays: true,
    });

    // (3 + 3 committees) - 4 quota = 2 payable undergrad
    expect(result.payableUndergrad).toBe(2);
    expect(result.supervisionTotal).toBe(6);
    expect(result.undergradAmount).toBe(2 * 6_000);
  });

  it('respects ×2 postgraduate multiplier ON and OFF', () => {
    const base = makeWeek({
      undergrad: { ...emptyDayHours(), sun: 4 },
      masters: { ...emptyDayHours(), mon: 2, projects: 3 },
      phd: { ...emptyDayHours(), tue: 1 },
    });

    const onRes = calculateWeek(base, {
      weeklyQuota: 4,
      academicTitle: 'أستاذ',
      rates: DEFAULT_RATES,
      holidays: [],
      autoDeductHolidays: false,
    });
    // Masters: 2*2 + 3 = 7, PhD: 1*2 = 2 => 9
    expect(onRes.mastersTotal).toBe(7);
    expect(onRes.phdTotal).toBe(2);
    expect(onRes.payablePostgrad).toBe(9);

    const offRes = calculateWeek(
      { ...base, mastersMultiplierEnabled: false, phdMultiplierEnabled: false },
      {
        weeklyQuota: 4,
        academicTitle: 'أستاذ',
        rates: DEFAULT_RATES,
        holidays: [],
        autoDeductHolidays: false,
      },
    );
    // Masters: 2*1 + 3 = 5, PhD: 1*1 = 1 => 6
    expect(offRes.mastersTotal).toBe(5);
    expect(offRes.phdTotal).toBe(1);
    expect(offRes.payablePostgrad).toBe(6);
  });

  it('toggles automatic holiday deduction properly', () => {
    // 2026-12-28 (Mon) is بدء الامتحانات النهائية
    const week = makeWeek({
      startDate: '2026-12-27',
      endDate: '2026-12-31',
      undergrad: { ...emptyDayHours(), sun: 2, mon: 4, projects: 2 },
    });

    const deducted = calculateWeek(week, {
      weeklyQuota: 4,
      academicTitle: 'أستاذ',
      rates: DEFAULT_RATES,
      holidays: SEED_HOLIDAYS,
      autoDeductHolidays: true,
    });
    expect(deducted.effectiveUndergradDays.mon).toBe(0);
    expect(deducted.deductedHolidayDays).toBeGreaterThanOrEqual(3); // Mon 28, Tue 29, Wed 30
    expect(deducted.payableUndergrad).toBe(0);

    const kept = calculateWeek(week, {
      weeklyQuota: 4,
      academicTitle: 'أستاذ',
      rates: DEFAULT_RATES,
      holidays: SEED_HOLIDAYS,
      autoDeductHolidays: false,
    });
    expect(kept.effectiveUndergradDays.mon).toBe(4);
    expect(kept.deductedHolidayDays).toBe(0);
    expect(kept.payableUndergrad).toBe(4);
  });

  it('builds a valid RTL ExcelJS workbook matching official structure', async () => {
    const khamael = SEED_USERS.find((u) => u.id === KHAMAEL_ID)!;
    const profile = SEED_PROFILES.find((p) => p.userId === KHAMAEL_ID)!;
    const decSheet = SEED_MONTHLY_SHEETS.find((s) => s.id === `${KHAMAEL_ID}:2026-12`)!;

    const wb = buildProfessorMonthlyWorkbook(
      khamael,
      profile,
      decSheet,
      SEED_HOLIDAYS,
      SEED_SETTINGS,
    );
    expect(wb.worksheets.length).toBe(1);
    const ws = wb.getWorksheet('كانون الأول');
    expect(ws).toBeDefined();
    expect(ws!.views[0]?.rightToLeft).toBe(true);

    // Verify exact official Iraqi university template coordinates & styling
    expect(ws!.getCell('A1').value).toBe('استمارة احتساب اجور المحاضرات الاضافية');
    expect(ws!.getCell('B3').value).toBe(khamael.fullName);
    expect(ws!.getCell('F3').value).toBe(4);
    expect(ws!.getCell('I3').value).toBe(10000);
    expect(ws!.getCell('I4').value).toBe(20000);
    expect(ws!.getColumn(10).hidden).toBe(true);
    expect(ws!.getCell('J3').value).toBe(khamael.id);
    expect(String(ws!.getCell('A6').value)).toMatch(/^الأسبوع الأول/);
    expect(String(ws!.getCell('A42').value)).toMatch(/^الأسبوع الخامس/);
    expect(ws!.getCell('A11').value).toBe('الأشراف و اللجان');
    expect((ws!.getCell('F59').value as { result: number }).result).toBe(1_200_000);
    expect((ws!.getCell('C62').value as { result: number }).result).toBe(1_200_000);
    expect(ws!.getCell('C62').numFmt).toBe('"د.ع." #,##0.00_-');
    expect(ws!.getCell('A69').value).toBe('اليوم');
    expect(ws!.getCell('B70').value).toBe('تعلم الآلة نظري');
    expect(ws!.getCell('A79').value).toBe('ت');
    expect(ws!.getCell('A84').value).toBe('المجموع');
    expect(ws!.getCell('A87').value).toBe('التدريسي:');
    expect(ws!.getCell('A91').value).toBe('رئيس القسم:');

    const buffer = await wb.xlsx.writeBuffer();
    expect(buffer.byteLength).toBeGreaterThan(2000);

    // Round-trip import from Excel buffer
    const emptyTarget = createEmptyMonthlySheet(KHAMAEL_ID, 2026, 12);
    const imported = await importProfessorMonthlyExcelBuffer(
      buffer as ArrayBuffer,
      emptyTarget,
    );
    const importedCalc = calculateMonth(imported, {
      weeklyQuota: khamael.weeklyQuota,
      academicTitle: khamael.academicTitle,
      rates: DEFAULT_RATES,
      holidays: SEED_HOLIDAYS,
      autoDeductHolidays: true,
    });
    expect(importedCalc.grandTotal).toBe(1_200_000);
  });

  it('round-trips supervision hours and selects matching month sheet on import', async () => {
    const ExcelJS = (await import('exceljs')).default;
    const khamael = SEED_USERS.find((u) => u.id === KHAMAEL_ID)!;
    const profile = SEED_PROFILES.find((p) => p.userId === KHAMAEL_ID)!;
    const novSheet = SEED_MONTHLY_SHEETS.find((s) => s.id === `${KHAMAEL_ID}:2026-11`)!;
    const decSheet = SEED_MONTHLY_SHEETS.find((s) => s.id === `${KHAMAEL_ID}:2026-12`)!;

    const novWithSup = {
      ...novSheet,
      weeks: novSheet.weeks.map((w, i) =>
        i === 0 ? { ...w, supervision: { educational: 2, committees: 3, other: 1 } } : w,
      ),
    };
    const decWithSup = {
      ...decSheet,
      weeks: decSheet.weeks.map((w, i) =>
        i === 0 ? { ...w, supervision: { educational: 5, committees: 4, other: 2 } } : w,
      ),
    };

    const novWb = buildProfessorMonthlyWorkbook(khamael, profile, novWithSup, SEED_HOLIDAYS, SEED_SETTINGS);
    const decWb = buildProfessorMonthlyWorkbook(khamael, profile, decWithSup, SEED_HOLIDAYS, SEED_SETTINGS);

    const combinedWb = new ExcelJS.Workbook();
    for (const [name, srcWb] of [
      ['11', novWb],
      ['12', decWb],
    ] as const) {
      const srcWs = srcWb.worksheets[0];
      const destWs = combinedWb.addWorksheet(name);
      srcWs.eachRow({ includeEmpty: false }, (row, rIdx) => {
        row.eachCell({ includeEmpty: false }, (cell, cIdx) => {
          destWs.getCell(rIdx, cIdx).value = cell.value;
        });
      });
    }

    const buffer = (await combinedWb.xlsx.writeBuffer()) as ArrayBuffer;
    const targetDec = createEmptyMonthlySheet(KHAMAEL_ID, 2026, 12);
    const importedDec = await importProfessorMonthlyExcelBuffer(buffer, targetDec, khamael);
    expect(importedDec.weeks[0].supervision).toEqual({
      educational: 5,
      committees: 4,
      other: 2,
    });

    const targetNov = createEmptyMonthlySheet(KHAMAEL_ID, 2026, 11);
    const importedNov = await importProfessorMonthlyExcelBuffer(buffer, targetNov, khamael);
    expect(importedNov.weeks[0].supervision).toEqual({
      educational: 2,
      committees: 3,
      other: 1,
    });
  });

  it('evaluates Admin manual lock and 30-day auto-lock timer accurately', () => {
    const start = '2026-12-01T00:00:00.000Z';
    const day10 = Date.parse('2026-12-11T00:00:00.000Z');
    const day31 = Date.parse('2027-01-01T00:00:00.000Z');

    expect(isFinancialAuditLocked(SEED_SETTINGS).locked).toBe(false);

    const manualLocked = isFinancialAuditLocked({
      ...SEED_SETTINGS,
      auditLock: { manualLocked: true, autoLockAfterDays: null, autoLockStartedAt: null },
    });
    expect(manualLocked.locked).toBe(true);
    expect(manualLocked.reason).toBe('manual');

    const timedSettings = {
      ...SEED_SETTINGS,
      auditLock: { manualLocked: false, autoLockAfterDays: 30, autoLockStartedAt: start },
    };
    const beforeExpiry = isFinancialAuditLocked(timedSettings, day10);
    expect(beforeExpiry.locked).toBe(false);
    expect(beforeExpiry.remainingDays).toBe(20);

    const afterExpiry = isFinancialAuditLocked(timedSettings, day31);
    expect(afterExpiry.locked).toBe(true);
    expect(afterExpiry.reason).toBe('timer');
  });

  it('sets weekly quota to 0 during spring/summer break', () => {
    const week = makeWeek({
      undergrad: { ...emptyDayHours(), projects: 2 },
      masters: { ...emptyDayHours(), projects: 8 },
      springOrSummerBreak: true,
    });

    const result = calculateWeek(week, {
      weeklyQuota: 4,
      academicTitle: 'أستاذ مساعد',
      rates: DEFAULT_RATES,
      holidays: [],
      autoDeductHolidays: true,
    });

    expect(result.isSpringOrSummerBreak).toBe(true);
    expect(result.effectiveQuota).toBe(0);
    expect(result.payableUndergrad).toBe(2);
    expect(result.payablePostgrad).toBe(8);
  });
});

describe('Monthly sheet save/lock & 30-minute submission grace window', () => {
  const baseMs = Date.parse('2026-12-26T12:00:00.000Z');
  const submittedIso = new Date(baseMs).toISOString();

  it('starts new draft in EDITING mode, unlocked and hidden from accountant', () => {
    const draft = createEmptyMonthlySheet(RANA_ID, 2026, 12);
    const ev = evaluateMonthlySheetLock(draft, undefined, baseMs);
    expect(ev.mode).toBe('EDITING');
    expect(ev.isInputLocked).toBe(false);
    expect(ev.canSaveLock).toBe(true);
    expect(ev.canUnlockEdit).toBe(false);
    expect(ev.canSubmitForAudit).toBe(true);
    expect(ev.canWithdrawSubmission).toBe(false);
    expect(ev.visibleToAccountant).toBe(false);
  });

  it('locks inputs on Save (SAVED_LOCKED) while allowing Unlock Edit and staying hidden from accountant', () => {
    const ev = evaluateMonthlySheetLock({ savedLocked: true, submittedAt: null }, undefined, baseMs);
    expect(ev.mode).toBe('SAVED_LOCKED');
    expect(ev.isInputLocked).toBe(true);
    expect(ev.canUnlockEdit).toBe(true);
    expect(ev.canSaveLock).toBe(false);
    expect(ev.canSubmitForAudit).toBe(true);
    expect(ev.visibleToAccountant).toBe(false);
  });

  it('keeps sheet hidden from accountant during 30-minute grace period and allows withdrawal', () => {
    const at10Min = evaluateMonthlySheetLock(
      { savedLocked: true, submittedAt: submittedIso },
      { status: 'PENDING_REVIEW' },
      baseMs + 10 * 60 * 1000,
    );
    expect(at10Min.mode).toBe('IN_GRACE_PERIOD');
    expect(at10Min.isInputLocked).toBe(true);
    expect(at10Min.canWithdrawSubmission).toBe(true);
    expect(at10Min.visibleToAccountant).toBe(false);
    expect(at10Min.graceRemainingMs).toBe(20 * 60 * 1000);

    const at29Min = evaluateMonthlySheetLock(
      { savedLocked: true, submittedAt: submittedIso },
      { status: 'PENDING_REVIEW' },
      baseMs + 29 * 60 * 1000,
    );
    expect(at29Min.mode).toBe('IN_GRACE_PERIOD');
    expect(at29Min.canWithdrawSubmission).toBe(true);
    expect(at29Min.visibleToAccountant).toBe(false);
  });

  it('locks permanently and becomes visible to accountant after 30 minutes', () => {
    const at30Min = evaluateMonthlySheetLock(
      { savedLocked: true, submittedAt: submittedIso },
      { status: 'PENDING_REVIEW' },
      baseMs + SUBMISSION_GRACE_MS,
    );
    expect(at30Min.mode).toBe('SUBMITTED_LOCKED');
    expect(at30Min.isInputLocked).toBe(true);
    expect(at30Min.canWithdrawSubmission).toBe(false);
    expect(at30Min.visibleToAccountant).toBe(true);
  });

  it('returns to EDITING and hides from accountant after withdrawal', () => {
    const withdrawn = evaluateMonthlySheetLock(
      { savedLocked: false, submittedAt: null },
      undefined,
      baseMs + 5 * 60 * 1000,
    );
    expect(withdrawn.mode).toBe('EDITING');
    expect(withdrawn.isInputLocked).toBe(false);
    expect(withdrawn.canSubmitForAudit).toBe(true);
    expect(withdrawn.visibleToAccountant).toBe(false);
  });

  it('unlocks for professor when accountant requests correction while remaining visible to accountant', () => {
    const corr = evaluateMonthlySheetLock(
      { savedLocked: false, submittedAt: null },
      { status: 'CORRECTION_REQUIRED' },
      baseMs + 60 * 60 * 1000,
    );
    expect(corr.mode).toBe('EDITING');
    expect(corr.isInputLocked).toBe(false);
    expect(corr.isCorrectionRequested).toBe(true);
    expect(corr.canSubmitForAudit).toBe(true);
    expect(corr.visibleToAccountant).toBe(true);
  });
});

describe('Scoped multi-professor Excel export & self-only import', () => {
  it('extracts ONLY the signed-in professor sheet from a multi-professor workbook and rejects other-owner files', async () => {
    const khamael = SEED_USERS.find((u) => u.id === KHAMAEL_ID)!;
    const khamaelProfile = SEED_PROFILES.find((p) => p.userId === KHAMAEL_ID)!;
    const khamaelSheet = SEED_MONTHLY_SHEETS.find((s) => s.id === `${KHAMAEL_ID}:2026-12`)!;

    const rana = SEED_USERS.find((u) => u.id === RANA_ID)!;
    const ranaProfile = SEED_PROFILES.find((p) => p.userId === RANA_ID)!;
    const ranaSheet = SEED_MONTHLY_SHEETS.find((s) => s.id === `${RANA_ID}:2026-12`)!;

    // Build multi-professor workbook
    const multiWb = buildMultiProfessorWorkbook(
      [
        { user: khamael, profile: khamaelProfile, sheet: khamaelSheet, status: 'APPROVED' },
        { user: rana, profile: ranaProfile, sheet: ranaSheet, status: 'PENDING_REVIEW' },
      ],
      2026,
      12,
      SEED_HOLIDAYS,
      SEED_SETTINGS,
    );
    expect(multiWb.worksheets.length).toBe(3);
    expect(multiWb.worksheets[0].name).toBe('كشف القسم المجمع');
    const khamaelWs = multiWb.worksheets[1];
    const ranaWs = multiWb.worksheets[2];
    expect(khamaelWs.getCell('A1').value).toBe('استمارة احتساب اجور المحاضرات الاضافية');
    expect(ranaWs.getCell('A1').value).toBe('استمارة احتساب اجور المحاضرات الاضافية');
    expect((khamaelWs.getCell('C62').value as { result: number }).result).toBe(1_200_000);
    const expectedRanaTotal = calculateMonth(ranaSheet, {
      weeklyQuota: rana.weeklyQuota,
      academicTitle: rana.academicTitle,
      rates: DEFAULT_RATES,
      holidays: SEED_HOLIDAYS,
      autoDeductHolidays: ranaProfile.autoDeductHolidays,
    }).grandTotal;
    expect((ranaWs.getCell('C62').value as { result: number }).result).toBe(expectedRanaTotal);

    const multiBuffer = (await multiWb.xlsx.writeBuffer()) as ArrayBuffer;
    const ranaBase = createEmptyMonthlySheet(RANA_ID, 2026, 12);
    const importedForRana = await importProfessorMonthlyExcelBuffer(multiBuffer, ranaBase, rana);

    // Must match Rana's week 1 undergrad hours (sun: 4), NOT Khamael's (sun: 2)
    expect(importedForRana.weeks[0].undergrad.sun).toBe(ranaSheet.weeks[0].undergrad.sun);
    expect(importedForRana.weeks[0].undergrad.sun).not.toBe(khamaelSheet.weeks[0].undergrad.sun);

    // Single-professor Khamael workbook must be REJECTED for Rana
    const khamaelOnlyWb = buildProfessorMonthlyWorkbook(
      khamael,
      khamaelProfile,
      khamaelSheet,
      SEED_HOLIDAYS,
      SEED_SETTINGS,
    );
    const khamaelBuffer = (await khamaelOnlyWb.xlsx.writeBuffer()) as ArrayBuffer;
    await expect(
      importProfessorMonthlyExcelBuffer(khamaelBuffer, ranaBase, rana),
    ).rejects.toThrow('لا يحتوي على بياناتك الشخصية');
  });
});
