import {
  type AcademicTitle,
  type AuditStatusRecord,
  DAY_KEYS,
  type DayHours,
  type DayKey,
  type HolidayRecord,
  type MonthCalculationResult,
  type MonthlySheet,
  type RateTable,
  type SystemSettings,
  type WeekCalculationResult,
  type WeekSheet,
} from './types';
import { tafqeetIQD } from './tafqeet';

export const DEFAULT_RATES: RateTable = {
  'أستاذ': { undergrad: 10000, postgrad: 20000 },
  'أستاذ مساعد': { undergrad: 8000, postgrad: 12000 },
  'مدرس': { undergrad: 6000, postgrad: 10000 },
  'مدرس مساعد': { undergrad: 5000, postgrad: 8000 },
};

export const HOLIDAY_LABELS: Record<HolidayRecord['type'], string> = {
  OFFICIAL: 'عطلة رسمية',
  EID: 'عطلة العيد',
  SPRING: 'عطلة ربيعية',
  EXAMS: 'امتحانات',
  EMERGENCY: 'عطلة طارئة',
};

export function formatSheetId(professorId: string, year: number, month: number): string {
  return `${professorId}:${year}-${String(month).padStart(2, '0')}`;
}

export function formatIQD(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function emptyDayHours(): DayHours {
  return { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0, projects: 0 };
}

function parseIsoDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = parseIsoDate(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return toIsoDate(d);
}

export function formatDateArabicShort(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function getWeekDayDates(startDate: string): Record<DayKey, string> {
  return {
    sun: startDate,
    mon: addDaysIso(startDate, 1),
    tue: addDaysIso(startDate, 2),
    wed: addDaysIso(startDate, 3),
    thu: addDaysIso(startDate, 4),
  };
}

export function findHolidayForDate(
  isoDate: string,
  holidays: HolidayRecord[],
): HolidayRecord | null {
  if (!isoDate) return null;
  for (const h of holidays) {
    const end = h.endDate || h.date;
    if (isoDate >= h.date && isoDate <= end) {
      return h;
    }
  }
  return null;
}

export interface CalculateWeekOptions {
  weeklyQuota: number;
  academicTitle: AcademicTitle;
  rates: RateTable;
  holidays: HolidayRecord[];
  autoDeductHolidays: boolean;
}

export function calculateWeek(
  week: WeekSheet,
  options: CalculateWeekOptions,
): WeekCalculationResult {
  const { weeklyQuota, academicTitle, rates, holidays, autoDeductHolidays } = options;
  const dayDates = getWeekDayDates(week.startDate);

  const dayHolidays = {} as Record<DayKey, HolidayRecord | null>;
  const effectiveUndergradDays = {} as Record<DayKey, number>;
  const effectiveMastersDays = {} as Record<DayKey, number>;
  const effectivePhdDays = {} as Record<DayKey, number>;

  let deductedHolidayDays = 0;

  for (const key of DAY_KEYS) {
    const holiday = findHolidayForDate(dayDates[key], holidays);
    dayHolidays[key] = holiday;

    const uVal = Number(week.undergrad[key]) || 0;
    const mVal = Number(week.masters[key]) || 0;
    const pVal = Number(week.phd[key]) || 0;

    if (autoDeductHolidays && holiday) {
      deductedHolidayDays += 1;
      effectiveUndergradDays[key] = 0;
      effectiveMastersDays[key] = 0;
      effectivePhdDays[key] = 0;
    } else {
      effectiveUndergradDays[key] = Math.max(0, uVal);
      effectiveMastersDays[key] = Math.max(0, mVal);
      effectivePhdDays[key] = Math.max(0, pVal);
    }
  }

  const undergradSum = DAY_KEYS.reduce((acc, k) => acc + effectiveUndergradDays[k], 0);
  const undergradProjects = Math.max(0, Number(week.undergrad.projects) || 0);
  const undergradTotal = undergradSum + undergradProjects;

  const mastersFactor = week.mastersMultiplierEnabled ? 2 : 1;
  const mastersSum = DAY_KEYS.reduce((acc, k) => acc + effectiveMastersDays[k], 0);
  const mastersProjects = Math.max(0, Number(week.masters.projects) || 0);
  const mastersTotal = mastersSum * mastersFactor + mastersProjects;

  const phdFactor = week.phdMultiplierEnabled ? 2 : 1;
  const phdSum = DAY_KEYS.reduce((acc, k) => acc + effectivePhdDays[k], 0);
  const phdProjects = Math.max(0, Number(week.phd.projects) || 0);
  const phdTotal = phdSum * phdFactor + phdProjects;

  const educational = Math.max(0, Number(week.supervision.educational) || 0);
  const committees = Math.max(0, Number(week.supervision.committees) || 0);
  const other = Math.max(0, Number(week.supervision.other) || 0);
  const supervisionTotal = educational + committees + other;

  const hasActivity = undergradTotal + mastersTotal + phdTotal + committees > 0;

  let rawUndergrad = 0;
  let rawPostgrad = 0;
  let payableUndergrad = 0;
  let payablePostgrad = 0;
  let deficitDeductedFromPostgrad = 0;

  // Mid-month promotion / weekly quota / spring-summer break handling
  const override = week.promotionOverride;
  const allDaysSpringBreak = DAY_KEYS.every((k) => dayHolidays[k]?.type === 'SPRING');
  const isSpringOrSummerBreak = Boolean(week.springOrSummerBreak) || allDaysSpringBreak;

  const baseQuota =
    override?.enabled && typeof override.weeklyQuota === 'number' && override.weeklyQuota >= 0
      ? override.weeklyQuota
      : weeklyQuota;
  const effectiveQuota = isSpringOrSummerBreak ? 0 : Math.max(0, baseQuota);

  if (hasActivity) {
    rawUndergrad = undergradTotal + committees - effectiveQuota;
    payableUndergrad = rawUndergrad > 0 ? rawUndergrad : 0;
    rawPostgrad = mastersTotal + phdTotal;

    if (rawUndergrad >= 0) {
      payablePostgrad = rawPostgrad;
    } else {
      payablePostgrad = Math.max(0, rawPostgrad + rawUndergrad);
      deficitDeductedFromPostgrad = rawPostgrad - payablePostgrad;
    }
  }

  const effectiveTitle: AcademicTitle =
    override?.enabled && override.academicTitle ? override.academicTitle : academicTitle;
  const basePair = rates[effectiveTitle] ?? DEFAULT_RATES[effectiveTitle];

  const effectiveUndergradRate =
    override?.enabled && typeof override.undergradRate === 'number' && override.undergradRate >= 0
      ? override.undergradRate
      : basePair.undergrad;
  const effectivePostgradRate =
    override?.enabled && typeof override.postgradRate === 'number' && override.postgradRate >= 0
      ? override.postgradRate
      : basePair.postgrad;

  const promotionNote = override?.enabled && override.note ? override.note : null;

  const undergradAmount = payableUndergrad * effectiveUndergradRate;
  const postgradAmount = payablePostgrad * effectivePostgradRate;
  const totalAmount = undergradAmount + postgradAmount;

  return {
    weekIndex: week.weekIndex,
    dayDates,
    dayHolidays,
    effectiveUndergradDays,
    effectiveMastersDays,
    effectivePhdDays,
    deductedHolidayDays,
    undergradTotal,
    mastersTotal,
    phdTotal,
    supervisionTotal,
    hasActivity,
    rawUndergrad,
    rawPostgrad,
    deficitDeductedFromPostgrad,
    payableUndergrad,
    payablePostgrad,
    effectiveTitle,
    effectiveQuota,
    isSpringOrSummerBreak,
    effectiveUndergradRate,
    effectivePostgradRate,
    promotionNote,
    undergradAmount,
    postgradAmount,
    totalAmount,
  };
}

export function calculateMonth(
  sheet: MonthlySheet,
  options: CalculateWeekOptions,
): MonthCalculationResult {
  const weeks = sheet.weeks.map((week) => calculateWeek(week, options));

  const totalPayableUndergrad = weeks.reduce((sum, w) => sum + w.payableUndergrad, 0);
  const totalUndergradAmount = weeks.reduce((sum, w) => sum + w.undergradAmount, 0);
  const totalPayablePostgrad = weeks.reduce((sum, w) => sum + w.payablePostgrad, 0);
  const totalPostgradAmount = weeks.reduce((sum, w) => sum + w.postgradAmount, 0);
  const totalSupervision = weeks.reduce((sum, w) => sum + w.supervisionTotal, 0);
  const totalDeductedHolidayDays = weeks.reduce((sum, w) => sum + w.deductedHolidayDays, 0);
  const grandTotal = totalUndergradAmount + totalPostgradAmount;

  return {
    weeks,
    totalPayableUndergrad,
    totalUndergradAmount,
    totalPayablePostgrad,
    totalPostgradAmount,
    totalSupervision,
    totalDeductedHolidayDays,
    grandTotal,
    tafqeet: tafqeetIQD(grandTotal),
  };
}

/**
 * يولّد 5 أسابيع (الأحد .. الخميس) متسلسلة لتقويم الشهر المطلوب
 */
export function generateMonthWeeks(year: number, month: number): WeekSheet[] {
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const dayOfWeek = firstOfMonth.getUTCDay(); // 0 = Sunday

  // Move to the Sunday starting the week containing the 1st, or the 1st Sunday if Fri/Sat
  let startSun = new Date(firstOfMonth);
  if (dayOfWeek === 5) {
    startSun.setUTCDate(startSun.getUTCDate() + 2);
  } else if (dayOfWeek === 6) {
    startSun.setUTCDate(startSun.getUTCDate() + 1);
  } else {
    startSun.setUTCDate(startSun.getUTCDate() - dayOfWeek);
  }

  const weeks: WeekSheet[] = [];
  for (let i = 1; i <= 5; i++) {
    const startDate = toIsoDate(startSun);
    const endDate = addDaysIso(startDate, 4);
    weeks.push({
      weekIndex: i,
      startDate,
      endDate,
      undergrad: emptyDayHours(),
      masters: emptyDayHours(),
      phd: emptyDayHours(),
      mastersMultiplierEnabled: true,
      phdMultiplierEnabled: true,
      supervision: { educational: 0, committees: 0, other: 0 },
    });
    startSun.setUTCDate(startSun.getUTCDate() + 7);
  }

  return weeks;
}

export function createEmptyMonthlySheet(
  professorId: string,
  year: number,
  month: number,
): MonthlySheet {
  return {
    id: formatSheetId(professorId, year, month),
    professorId,
    year,
    month,
    weeks: generateMonthWeeks(year, month),
    savedLocked: false,
    submittedAt: null,
    updatedAt: new Date().toISOString(),
  };
}

export const SUBMISSION_GRACE_MS = 30 * 60 * 1000;

export type MonthlySheetLockMode =
  | 'EDITING'
  | 'SAVED_LOCKED'
  | 'IN_GRACE_PERIOD'
  | 'SUBMITTED_LOCKED'
  | 'APPROVED_LOCKED';

export interface MonthlySheetLockEvaluation {
  mode: MonthlySheetLockMode;
  isInputLocked: boolean;
  canSaveLock: boolean;
  canUnlockEdit: boolean;
  canSubmitForAudit: boolean;
  canWithdrawSubmission: boolean;
  graceRemainingMs: number;
  visibleToAccountant: boolean;
  isCorrectionRequested: boolean;
}

export function evaluateMonthlySheetLock(
  sheet: Pick<MonthlySheet, 'savedLocked' | 'submittedAt'>,
  auditStatus: Pick<AuditStatusRecord, 'status'> | undefined,
  nowMs: number = Date.now(),
): MonthlySheetLockEvaluation {
  if (auditStatus?.status === 'APPROVED') {
    return {
      mode: 'APPROVED_LOCKED',
      isInputLocked: true,
      canSaveLock: false,
      canUnlockEdit: false,
      canSubmitForAudit: false,
      canWithdrawSubmission: false,
      graceRemainingMs: 0,
      visibleToAccountant: true,
      isCorrectionRequested: false,
    };
  }

  if (auditStatus?.status === 'CORRECTION_REQUIRED') {
    const saved = Boolean(sheet.savedLocked);
    return {
      mode: saved ? 'SAVED_LOCKED' : 'EDITING',
      isInputLocked: saved,
      canSaveLock: !saved,
      canUnlockEdit: saved,
      canSubmitForAudit: true,
      canWithdrawSubmission: false,
      graceRemainingMs: 0,
      visibleToAccountant: true,
      isCorrectionRequested: true,
    };
  }

  if (sheet.submittedAt) {
    const submittedMs = Date.parse(sheet.submittedAt);
    if (!Number.isNaN(submittedMs)) {
      const elapsed = nowMs - submittedMs;
      if (elapsed < SUBMISSION_GRACE_MS) {
        return {
          mode: 'IN_GRACE_PERIOD',
          isInputLocked: true,
          canSaveLock: false,
          canUnlockEdit: false,
          canSubmitForAudit: false,
          canWithdrawSubmission: true,
          graceRemainingMs: Math.max(0, SUBMISSION_GRACE_MS - elapsed),
          visibleToAccountant: false,
          isCorrectionRequested: false,
        };
      }
      return {
        mode: 'SUBMITTED_LOCKED',
        isInputLocked: true,
        canSaveLock: false,
        canUnlockEdit: false,
        canSubmitForAudit: false,
        canWithdrawSubmission: false,
        graceRemainingMs: 0,
        visibleToAccountant: true,
        isCorrectionRequested: false,
      };
    }
  }

  if (auditStatus?.status === 'PENDING_REVIEW' && sheet.submittedAt === undefined) {
    return {
      mode: 'SUBMITTED_LOCKED',
      isInputLocked: true,
      canSaveLock: false,
      canUnlockEdit: false,
      canSubmitForAudit: false,
      canWithdrawSubmission: false,
      graceRemainingMs: 0,
      visibleToAccountant: true,
      isCorrectionRequested: false,
    };
  }

  const saved = Boolean(sheet.savedLocked);
  return {
    mode: saved ? 'SAVED_LOCKED' : 'EDITING',
    isInputLocked: saved,
    canSaveLock: !saved,
    canUnlockEdit: saved,
    canSubmitForAudit: true,
    canWithdrawSubmission: false,
    graceRemainingMs: 0,
    visibleToAccountant: false,
    isCorrectionRequested: false,
  };
}

export interface AuditLockEvaluation {
  locked: boolean;
  reason: 'manual' | 'timer' | null;
  remainingDays: number | null;
  expiresAt: string | null;
}

/**
 * يتحقق من حالة قفل بوابة التدقيق المالي (قفل يدوي من رئيس القسم أو مؤقت تلقائي بعد مدة محددة)
 */
export function isFinancialAuditLocked(
  settings: SystemSettings,
  nowMs: number = Date.now(),
): AuditLockEvaluation {
  const lock = settings.auditLock;
  if (!lock) {
    return { locked: false, reason: null, remainingDays: null, expiresAt: null };
  }

  if (lock.manualLocked) {
    return { locked: true, reason: 'manual', remainingDays: 0, expiresAt: null };
  }

  if (
    typeof lock.autoLockAfterDays === 'number' &&
    lock.autoLockAfterDays > 0 &&
    lock.autoLockStartedAt
  ) {
    const startMs = Date.parse(lock.autoLockStartedAt);
    if (!Number.isNaN(startMs)) {
      const expiresMs = startMs + lock.autoLockAfterDays * 86_400_000;
      const expiresAt = new Date(expiresMs).toISOString();
      if (nowMs >= expiresMs) {
        return { locked: true, reason: 'timer', remainingDays: 0, expiresAt };
      }
      const remainingDays = Math.max(
        1,
        Math.ceil((expiresMs - nowMs) / 86_400_000),
      );
      return { locked: false, reason: null, remainingDays, expiresAt };
    }
  }

  return { locked: false, reason: null, remainingDays: null, expiresAt: null };
}
