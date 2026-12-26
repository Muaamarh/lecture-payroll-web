import ExcelJS from 'exceljs';
import {
  calculateMonth,
  formatDateArabicShort,
  HOLIDAY_LABELS,
} from '../shared/calculator';
import {
  ARABIC_MONTHS,
  DAY_KEYS,
  DAY_LABELS,
  TIME_SLOTS,
  WEEK_ORDINALS,
  type HolidayRecord,
  type MonthlySheet,
  type ProfessorProfile,
  type SystemSettings,
  type UserRecord,
} from '../shared/types';
import {
  getAuditStatusMeta,
  getStudyLevelLabel,
  normalizeArabicSearch,
} from '../utils/format';
import type { AuditStatus } from '../shared/types';

const NAVY_HEX = 'FF1E3A5F';
const NAVY_TINT_HEX = 'FFEFF4FA';
const EMERALD_HEX = 'FF059669';
const EMERALD_TINT_HEX = 'FFECFDF5';
const HOLIDAY_FILL_HEX = 'FFFEF2F2';
const BORDER_HEX = 'FFCBD5E1';

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDER_HEX } },
  left: { style: 'thin', color: { argb: BORDER_HEX } },
  bottom: { style: 'thin', color: { argb: BORDER_HEX } },
  right: { style: 'thin', color: { argb: BORDER_HEX } },
};

function styleHeaderCell(cell: ExcelJS.Cell, bg = NAVY_HEX, fg = 'FFFFFFFF') {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
  cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: fg } };
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  cell.border = thinBorder;
}

function sanitizeWorksheetName(wb: ExcelJS.Workbook, rawName: string): string {
  const cleaned = rawName.replace(/[\\/*?:[\]]/g, ' ').replace(/\s+/g, ' ').trim() || 'تدريسي';
  const base = cleaned.slice(0, 31);
  if (!wb.getWorksheet(base)) return base;
  let counter = 2;
  while (counter < 999) {
    const suffix = ` (${counter})`;
    const candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    if (!wb.getWorksheet(candidate)) return candidate;
    counter += 1;
  }
  return `${base.slice(0, 26)}-${Date.now().toString().slice(-4)}`;
}

function appendProfessorSheetToWorkbook(
  wb: ExcelJS.Workbook,
  rawSheetName: string,
  user: UserRecord,
  profile: ProfessorProfile | undefined,
  sheet: MonthlySheet,
  holidays: HolidayRecord[],
  settings: SystemSettings,
  includeExtraScheduleSheet = true,
): ExcelJS.Worksheet {
  const monthLabel = `${ARABIC_MONTHS[sheet.month] || sheet.month} ${sheet.year}`;
  const sheetName = sanitizeWorksheetName(wb, rawSheetName);
  const ws = wb.addWorksheet(sheetName, {
    views: [{ rightToLeft: true }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  // Store canonical email-based owner ID in a hidden column for safe self-only import verification
  ws.getColumn(10).hidden = true;
  ws.getCell('J3').value = user.id.trim().toLowerCase();

  ws.columns = [
    { width: 28 }, // A
    { width: 12 }, // B
    { width: 11 }, // C
    { width: 11 }, // D
    { width: 11 }, // E
    { width: 11 }, // F
    { width: 11 }, // G
    { width: 11 }, // H
    { width: 13 }, // I
  ];

  const calc = calculateMonth(sheet, {
    weeklyQuota: user.weeklyQuota,
    academicTitle: user.academicTitle,
    rates: settings.rates,
    holidays,
    autoDeductHolidays: profile?.autoDeductHolidays ?? true,
  });

  const baseRates = settings.rates[user.academicTitle];

  // Title Row
  ws.mergeCells('A1:I1');
  const titleCell = ws.getCell('A1');
  titleCell.value = 'استمارة احتساب أجور المحاضرات الإضافية';
  titleCell.font = { name: 'Arial', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEX } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 30;

  ws.mergeCells('A2:I2');
  const subCell = ws.getCell('A2');
  subCell.value = `${user.university} / ${user.college} / ${user.department} — ${monthLabel} — العام الدراسي ${settings.academicYear}`;
  subCell.font = { name: 'Arial', size: 10, bold: true, color: { argb: NAVY_HEX } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_TINT_HEX } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 20;

  // Professor Info Rows
  ws.getCell('A3').value = 'اسم التدريسي:';
  ws.mergeCells('B3:D3');
  ws.getCell('B3').value = user.fullName;
  ws.getCell('E3').value = 'النصاب:';
  ws.getCell('F3').value = user.weeklyQuota;
  ws.mergeCells('G3:H3');
  ws.getCell('G3').value = 'أجور الساعة / أولية:';
  ws.getCell('I3').value = baseRates.undergrad;
  ws.getCell('I3').numFmt = '#,##0';

  ws.getCell('A4').value = 'اللقب العلمي:';
  ws.mergeCells('B4:D4');
  ws.getCell('B4').value = user.academicTitle;
  ws.getCell('E4').value = 'المنصب:';
  ws.getCell('F4').value = user.position;
  ws.mergeCells('G4:H4');
  ws.getCell('G4').value = 'أجور الساعة / عليا:';
  ws.getCell('I4').value = baseRates.postgrad;
  ws.getCell('I4').numFmt = '#,##0';

  for (const r of [3, 4]) {
    ws.getRow(r).height = 21;
    for (let c = 1; c <= 9; c++) {
      const cell = ws.getCell(r, c);
      cell.border = thinBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.font = {
        name: 'Arial',
        size: 10,
        bold: c === 1 || c === 5 || c === 7 || c === 9,
      };
    }
  }

  let cursor = 6;
  const weekUndergradRefs: string[] = [];
  const weekPostgradRefs: string[] = [];

  sheet.weeks.forEach((week, idx) => {
    const wCalc = calc.weeks[idx];
    const promoSuffix = wCalc.promotionNote ? ` — (${wCalc.promotionNote})` : '';

    // Week banner
    ws.mergeCells(`A${cursor}:I${cursor}`);
    const wBanner = ws.getCell(`A${cursor}`);
    wBanner.value = `الأسبوع ${WEEK_ORDINALS[idx] || idx + 1}    من ${formatDateArabicShort(week.startDate)}    إلى ${formatDateArabicShort(week.endDate)}${promoSuffix}`;
    styleHeaderCell(wBanner, NAVY_TINT_HEX, NAVY_HEX);
    ws.getRow(cursor).height = 20;
    cursor++;

    // Columns header
    ws.mergeCells(`A${cursor}:B${cursor}`);
    ws.getCell(`A${cursor}`).value = 'نوع المحاضرة / النشاط';
    DAY_KEYS.forEach((dk, dIdx) => {
      ws.getCell(cursor, 3 + dIdx).value = DAY_LABELS[dk];
    });
    ws.getCell(cursor, 8).value = 'مشاريع';
    ws.getCell(cursor, 9).value = 'المجموع';
    for (let c = 1; c <= 9; c++) {
      styleHeaderCell(ws.getCell(cursor, c));
    }
    ws.getRow(cursor).height = 20;
    cursor++;

    // Row 1: Undergrad
    const ugRow = cursor;
    ws.mergeCells(`A${ugRow}:B${ugRow}`);
    ws.getCell(`A${ugRow}`).value = 'أولية / عملي + نظري';
    DAY_KEYS.forEach((dk, dIdx) => {
      const hol = wCalc.dayHolidays[dk];
      const cell = ws.getCell(ugRow, 3 + dIdx);
      if (profile?.autoDeductHolidays !== false && hol) {
        cell.value = HOLIDAY_LABELS[hol.type];
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HOLIDAY_FILL_HEX } };
        cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFB91C1C' } };
      } else {
        cell.value = week.undergrad[dk];
      }
    });
    ws.getCell(ugRow, 8).value = week.undergrad.projects;
    ws.getCell(ugRow, 9).value = {
      formula: `SUM(C${ugRow}:H${ugRow})`,
      result: wCalc.undergradTotal,
    };
    cursor++;

    // Row 2: Masters
    const msRow = cursor;
    ws.mergeCells(`A${msRow}:B${msRow}`);
    ws.getCell(`A${msRow}`).value = week.mastersMultiplierEnabled
      ? 'ماجستير / نظري × 2'
      : 'ماجستير / نظري (× 1)';
    DAY_KEYS.forEach((dk, dIdx) => {
      const hol = wCalc.dayHolidays[dk];
      const cell = ws.getCell(msRow, 3 + dIdx);
      if (profile?.autoDeductHolidays !== false && hol) {
        cell.value = HOLIDAY_LABELS[hol.type];
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HOLIDAY_FILL_HEX } };
        cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFB91C1C' } };
      } else {
        cell.value = week.masters[dk];
      }
    });
    ws.getCell(msRow, 8).value = week.masters.projects;
    const msMult = week.mastersMultiplierEnabled ? 2 : 1;
    ws.getCell(msRow, 9).value = {
      formula: `(SUM(C${msRow}:G${msRow})*${msMult})+H${msRow}`,
      result: wCalc.mastersTotal,
    };
    cursor++;

    // Row 3: PhD
    const phRow = cursor;
    ws.mergeCells(`A${phRow}:B${phRow}`);
    ws.getCell(`A${phRow}`).value = week.phdMultiplierEnabled
      ? 'دكتوراه / نظري × 2'
      : 'دكتوراه / نظري (× 1)';
    DAY_KEYS.forEach((dk, dIdx) => {
      const hol = wCalc.dayHolidays[dk];
      const cell = ws.getCell(phRow, 3 + dIdx);
      if (profile?.autoDeductHolidays !== false && hol) {
        cell.value = HOLIDAY_LABELS[hol.type];
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HOLIDAY_FILL_HEX } };
        cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFB91C1C' } };
      } else {
        cell.value = week.phd[dk];
      }
    });
    ws.getCell(phRow, 8).value = week.phd.projects;
    const phMult = week.phdMultiplierEnabled ? 2 : 1;
    ws.getCell(phRow, 9).value = {
      formula: `(SUM(C${phRow}:G${phRow})*${phMult})+H${phRow}`,
      result: wCalc.phdTotal,
    };
    cursor++;

    // Row 4: Supervision & committees
    const supRow = cursor;
    ws.mergeCells(`A${supRow}:B${supRow}`);
    ws.getCell(`A${supRow}`).value = 'الإشراف واللجان';
    ws.getCell(supRow, 3).value = 'تربوي:';
    ws.getCell(supRow, 4).value = week.supervision.educational;
    ws.getCell(supRow, 5).value = 'لجان:';
    ws.getCell(supRow, 6).value = week.supervision.committees;
    ws.getCell(supRow, 7).value = 'أخرى:';
    ws.getCell(supRow, 8).value = week.supervision.other;
    ws.getCell(supRow, 9).value = {
      formula: `D${supRow}+F${supRow}+H${supRow}`,
      result: wCalc.supervisionTotal,
    };
    cursor++;

    // Borders & alignment for 4 rows
    for (let r = ugRow; r <= supRow; r++) {
      ws.getRow(r).height = 19;
      for (let c = 1; c <= 9; c++) {
        const cell = ws.getCell(r, c);
        cell.border = thinBorder;
        if (!cell.font?.color) {
          cell.font = { name: 'Arial', size: 10, bold: c === 1 || c === 9 };
        }
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }
    }

    // Payable hours summary lines
    const payUgRow = cursor;
    ws.mergeCells(`A${payUgRow}:D${payUgRow}`);
    ws.getCell(`A${payUgRow}`).value =
      'عدد الساعات الإضافية الأولية = (المجموع + اللجان) - النصاب =';
    ws.getCell(`E${payUgRow}`).value = {
      formula: `MAX(0,(I${ugRow}+F${supRow})-$F$3)`,
      result: wCalc.payableUndergrad,
    };
    ws.mergeCells(`F${payUgRow}:I${payUgRow}`);
    ws.getCell(`F${payUgRow}`).value = `السعر الأولي: ${wCalc.effectiveUndergradRate.toLocaleString('en-US')} د.ع`;
    weekUndergradRefs.push(`E${payUgRow}`);
    cursor++;

    const payPgRow = cursor;
    ws.mergeCells(`A${payPgRow}:D${payPgRow}`);
    ws.getCell(`A${payPgRow}`).value =
      'عدد الساعات الإضافية العليا (بعد تصفية العجز إن وجد) =';
    ws.getCell(`E${payPgRow}`).value = {
      formula: `IF((I${ugRow}+F${supRow})-$F$3>=0,I${msRow}+I${phRow},MAX(0,(I${msRow}+I${phRow})+((I${ugRow}+F${supRow})-$F$3)))`,
      result: wCalc.payablePostgrad,
    };
    ws.mergeCells(`F${payPgRow}:I${payPgRow}`);
    ws.getCell(`F${payPgRow}`).value = `السعر العالي: ${wCalc.effectivePostgradRate.toLocaleString('en-US')} د.ع`;
    weekPostgradRefs.push(`E${payPgRow}`);
    cursor++;

    for (const r of [payUgRow, payPgRow]) {
      ws.getRow(r).height = 18;
      for (let c = 1; c <= 9; c++) {
        const cell = ws.getCell(r, c);
        cell.border = thinBorder;
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.font = { name: 'Arial', size: 9, bold: c === 5 };
      }
    }

    cursor++; // Blank separator
  });

  // Monthly Summary Table
  const sumHeaderRow = cursor;
  ws.mergeCells(`A${sumHeaderRow}:I${sumHeaderRow}`);
  ws.getCell(`A${sumHeaderRow}`).value = 'خلاصة الأسابيع والمبلغ المستحق للشهر';
  styleHeaderCell(ws.getCell(`A${sumHeaderRow}`));
  cursor++;

  const colHdrRow = cursor;
  ws.getCell(colHdrRow, 1).value = 'الأسبوع';
  ws.getCell(colHdrRow, 2).value = 'ساعات أولية';
  ws.getCell(colHdrRow, 3).value = 'سعر أولية';
  ws.mergeCells(colHdrRow, 4, colHdrRow, 4);
  ws.getCell(colHdrRow, 4).value = 'مبلغ أولية';
  ws.getCell(colHdrRow, 5).value = 'ساعات عليا';
  ws.getCell(colHdrRow, 6).value = 'سعر عليا';
  ws.getCell(colHdrRow, 7).value = 'مبلغ عليا';
  ws.mergeCells(colHdrRow, 8, colHdrRow, 9);
  ws.getCell(colHdrRow, 8).value = 'المبلغ الكلي (د.ع)';
  for (let c = 1; c <= 9; c++) {
    styleHeaderCell(ws.getCell(colHdrRow, c), NAVY_TINT_HEX, NAVY_HEX);
  }
  cursor++;

  const firstSumRow = cursor;
  calc.weeks.forEach((wCalc, idx) => {
    const r = cursor;
    ws.getCell(r, 1).value = WEEK_ORDINALS[idx] || idx + 1;
    ws.getCell(r, 2).value = {
      formula: weekUndergradRefs[idx],
      result: wCalc.payableUndergrad,
    };
    ws.getCell(r, 3).value = wCalc.effectiveUndergradRate;
    ws.getCell(r, 4).value = {
      formula: `B${r}*C${r}`,
      result: wCalc.undergradAmount,
    };
    ws.getCell(r, 5).value = {
      formula: weekPostgradRefs[idx],
      result: wCalc.payablePostgrad,
    };
    ws.getCell(r, 6).value = wCalc.effectivePostgradRate;
    ws.getCell(r, 7).value = {
      formula: `E${r}*F${r}`,
      result: wCalc.postgradAmount,
    };
    ws.mergeCells(r, 8, r, 9);
    ws.getCell(r, 8).value = {
      formula: `D${r}+G${r}`,
      result: wCalc.totalAmount,
    };

    for (let c = 1; c <= 9; c++) {
      const cell = ws.getCell(r, c);
      cell.border = thinBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.font = { name: 'Arial', size: 10, bold: c === 1 || c === 8 };
      if ([3, 4, 6, 7, 8].includes(c)) cell.numFmt = '#,##0';
    }
    cursor++;
  });

  const lastSumRow = cursor - 1;
  const totalsRow = cursor;
  ws.getCell(totalsRow, 1).value = 'المجموع الكلي';
  ws.getCell(totalsRow, 2).value = {
    formula: `SUM(B${firstSumRow}:B${lastSumRow})`,
    result: calc.totalPayableUndergrad,
  };
  ws.getCell(totalsRow, 3).value = '-';
  ws.getCell(totalsRow, 4).value = {
    formula: `SUM(D${firstSumRow}:D${lastSumRow})`,
    result: calc.totalUndergradAmount,
  };
  ws.getCell(totalsRow, 5).value = {
    formula: `SUM(E${firstSumRow}:E${lastSumRow})`,
    result: calc.totalPayablePostgrad,
  };
  ws.getCell(totalsRow, 6).value = '-';
  ws.getCell(totalsRow, 7).value = {
    formula: `SUM(G${firstSumRow}:G${lastSumRow})`,
    result: calc.totalPostgradAmount,
  };
  ws.mergeCells(totalsRow, 8, totalsRow, 9);
  ws.getCell(totalsRow, 8).value = {
    formula: `SUM(H${firstSumRow}:H${lastSumRow})`,
    result: calc.grandTotal,
  };
  for (let c = 1; c <= 9; c++) {
    const cell = ws.getCell(totalsRow, c);
    cell.border = thinBorder;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EMERALD_TINT_HEX } };
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: EMERALD_HEX } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    if ([4, 7, 8].includes(c)) cell.numFmt = '#,##0';
  }
  cursor += 2;

  // Grand Total + Tafqeet
  ws.mergeCells(`A${cursor}:C${cursor}`);
  ws.getCell(`A${cursor}`).value = 'المبلغ الكلي المستحق للشهر:';
  styleHeaderCell(ws.getCell(`A${cursor}`), EMERALD_HEX, 'FFFFFFFF');
  ws.mergeCells(`D${cursor}:I${cursor}`);
  const gtCell = ws.getCell(`D${cursor}`);
  gtCell.value = { formula: `H${totalsRow}`, result: calc.grandTotal };
  gtCell.numFmt = '#,##0 "د.ع"';
  styleHeaderCell(gtCell, EMERALD_TINT_HEX, EMERALD_HEX);
  ws.getRow(cursor).height = 24;
  cursor++;

  ws.mergeCells(`A${cursor}:I${cursor}`);
  const tafCell = ws.getCell(`A${cursor}`);
  tafCell.value = `مبلغاً وقدره: ${calc.tafqeet}`;
  tafCell.font = { name: 'Arial', size: 10, bold: true, color: { argb: NAVY_HEX } };
  tafCell.alignment = { horizontal: 'center', vertical: 'middle' };
  tafCell.border = thinBorder;
  cursor += 2;

  // 3 Official Notes
  const notes = [
    'يرجى من كل تدريسي التأكد من:',
    '1. تدوين اسم الموضوع والمرحلة الدراسية بدقة في جدول الدروس الأسبوعي.',
    '2. التمييز بين المحاضرات النظرية والعملية ومعامل الدراسات العليا (×2).',
    '3. مطابقة الساعات المدونة مع جدول الدروس الأسبوعي المعتمد واستبعاد العطل والامتحانات.',
  ];
  notes.forEach((line, i) => {
    ws.mergeCells(`A${cursor}:I${cursor}`);
    const c = ws.getCell(`A${cursor}`);
    c.value = line;
    c.font = { name: 'Arial', size: 9, bold: i === 0 };
    c.alignment = { horizontal: 'right', vertical: 'middle' };
    cursor++;
  });

  cursor++;

  // Weekly Schedule Table
  ws.mergeCells(`A${cursor}:I${cursor}`);
  ws.getCell(`A${cursor}`).value = 'جدول الدروس الأسبوعي المعتمد';
  styleHeaderCell(ws.getCell(`A${cursor}`));
  cursor++;

  ws.mergeCells(cursor, 1, cursor, 2);
  ws.getCell(cursor, 1).value = 'اليوم / الوقت';
  TIME_SLOTS.forEach((slot, sIdx) => {
    ws.getCell(cursor, 3 + sIdx).value = slot;
  });
  for (let c = 1; c <= 9; c++) {
    styleHeaderCell(ws.getCell(cursor, c), NAVY_TINT_HEX, NAVY_HEX);
  }
  cursor++;

  DAY_KEYS.forEach((dk, dayIdx) => {
    ws.mergeCells(cursor, 1, cursor, 2);
    ws.getCell(cursor, 1).value = DAY_LABELS[dk];
    TIME_SLOTS.forEach((slot, sIdx) => {
      const matched = profile?.schedule.find(
        (s) => s.dayIndex === dayIdx && s.timeSlot === slot,
      );
      ws.getCell(cursor, 3 + sIdx).value = matched
        ? `${matched.subject} (${matched.hours} س)`
        : '';
    });
    for (let c = 1; c <= 9; c++) {
      const cell = ws.getCell(cursor, c);
      cell.border = thinBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.font = { name: 'Arial', size: 9, bold: c === 1 };
    }
    ws.getRow(cursor).height = 22;
    cursor++;
  });

  cursor++;

  // Supervision Students Table
  ws.mergeCells(`A${cursor}:I${cursor}`);
  ws.getCell(`A${cursor}`).value = 'أسماء طلبة الإشراف في الدراسات الأولية والعليا إن وجدت';
  styleHeaderCell(ws.getCell(`A${cursor}`));
  cursor++;

  ws.getCell(cursor, 1).value = 'ت';
  ws.mergeCells(cursor, 2, cursor, 3);
  ws.getCell(cursor, 2).value = 'مشاريع التخرج';
  ws.mergeCells(cursor, 4, cursor, 6);
  ws.getCell(cursor, 4).value = 'ماجستير';
  ws.mergeCells(cursor, 7, cursor, 9);
  ws.getCell(cursor, 7).value = 'دكتوراه';
  for (let c = 1; c <= 9; c++) {
    styleHeaderCell(ws.getCell(cursor, c), NAVY_TINT_HEX, NAVY_HEX);
  }
  cursor++;

  const ugStudents = (profile?.supervisionStudents || []).filter((s) => s.level === 'UNDERGRAD');
  const msStudents = (profile?.supervisionStudents || []).filter((s) => s.level === 'MASTERS');
  const phStudents = (profile?.supervisionStudents || []).filter((s) => s.level === 'PHD');
  const maxRows = Math.max(4, ugStudents.length, msStudents.length, phStudents.length);

  for (let i = 0; i < maxRows; i++) {
    ws.getCell(cursor, 1).value = i + 1;
    ws.mergeCells(cursor, 2, cursor, 3);
    ws.getCell(cursor, 2).value = ugStudents[i]?.name || '';
    ws.mergeCells(cursor, 4, cursor, 6);
    ws.getCell(cursor, 4).value = msStudents[i]?.name || '';
    ws.mergeCells(cursor, 7, cursor, 9);
    ws.getCell(cursor, 7).value = phStudents[i]?.name || '';
    for (let c = 1; c <= 9; c++) {
      const cell = ws.getCell(cursor, c);
      cell.border = thinBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.font = { name: 'Arial', size: 9 };
    }
    cursor++;
  }

  // Supervision counts row
  ws.getCell(cursor, 1).value = 'المجموع';
  ws.mergeCells(cursor, 2, cursor, 3);
  ws.getCell(cursor, 2).value = ugStudents.length;
  ws.mergeCells(cursor, 4, cursor, 6);
  ws.getCell(cursor, 4).value = msStudents.length;
  ws.mergeCells(cursor, 7, cursor, 9);
  ws.getCell(cursor, 7).value = phStudents.length;
  for (let c = 1; c <= 9; c++) {
    const cell = ws.getCell(cursor, c);
    cell.border = thinBorder;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.font = { name: 'Arial', size: 10, bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_TINT_HEX } };
  }
  cursor += 2;

  // Signatures footer
  ws.mergeCells(`A${cursor}:D${cursor}`);
  ws.getCell(`A${cursor}`).value = `التدريسي: ${user.fullName}       التوقيع: .......................`;
  ws.mergeCells(`E${cursor}:I${cursor}`);
  ws.getCell(`E${cursor}`).value = `رئيس القسم: ${profile?.departmentHeadName || user.fullName}       التوقيع: .......................`;
  ws.getRow(cursor).height = 28;
  for (const ref of [`A${cursor}`, `E${cursor}`]) {
    const c = ws.getCell(ref);
    c.font = { name: 'Arial', size: 10, bold: true };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  }

  // Extra schedule detail sheet for clarity (single-professor exports only)
  if (includeExtraScheduleSheet && profile?.schedule.length) {
    const wsSched = wb.addWorksheet('تفاصيل الجدول', { views: [{ rightToLeft: true }] });
    wsSched.columns = [
      { header: 'اليوم', width: 14 },
      { header: 'الوقت', width: 14 },
      { header: 'المادة', width: 28 },
      { header: 'المرحلة', width: 18 },
      { header: 'نوع الدراسة', width: 16 },
      { header: 'نوع المحاضرة', width: 14 },
      { header: 'الساعات', width: 10 },
    ];
    wsSched.getRow(1).eachCell((cell) => styleHeaderCell(cell));
    profile.schedule.forEach((s) => {
      wsSched.addRow([
        DAY_LABELS[DAY_KEYS[s.dayIndex] || 'sun'],
        s.timeSlot,
        s.subject,
        s.stage,
        getStudyLevelLabel(s.studyLevel),
        s.lectureType === 'THEORY' ? 'نظري' : 'عملي',
        s.hours,
      ]);
    });
  }

  return ws;
}

/**
 * ينشئ مصنف Excel (.xlsx) مطابق تماماً لاستمارة احتساب أجور المحاضرات الإضافية الرسمية.
 */
export function buildProfessorMonthlyWorkbook(
  user: UserRecord,
  profile: ProfessorProfile | undefined,
  sheet: MonthlySheet,
  holidays: HolidayRecord[],
  settings: SystemSettings,
): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'نظام احتساب أجور المحاضرات الإضافية';
  wb.created = new Date();
  appendProfessorSheetToWorkbook(
    wb,
    `${ARABIC_MONTHS[sheet.month] || sheet.month}`,
    user,
    profile,
    sheet,
    holidays,
    settings,
  );
  return wb;
}

export async function exportProfessorMonthlyExcel(
  user: UserRecord,
  profile: ProfessorProfile | undefined,
  sheet: MonthlySheet,
  holidays: HolidayRecord[],
  settings: SystemSettings,
): Promise<void> {
  const wb = buildProfessorMonthlyWorkbook(user, profile, sheet, holidays, settings);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = user.fullName.replace(/[\\/:*?"<>|]/g, '_');
  a.href = url;
  a.download = `استمارة_${safeName}_${sheet.year}-${String(sheet.month).padStart(2, '0')}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function buildProfessorMonthlyExcelBlob(
  user: UserRecord,
  profile: ProfessorProfile | undefined,
  sheet: MonthlySheet,
  holidays: HolidayRecord[],
  settings: SystemSettings,
): Promise<{ blob: Blob; filename: string }> {
  const wb = buildProfessorMonthlyWorkbook(user, profile, sheet, holidays, settings);
  const buffer = await wb.xlsx.writeBuffer();
  const safeName = user.fullName.replace(/[\\/:*?"<>|]/g, '_');
  return {
    blob: new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename: `استمارة_${safeName}_${sheet.year}-${String(sheet.month).padStart(2, '0')}.xlsx`,
  };
}

/**
 * يستورد بيانات استمارة شهرية من ملف Excel (.xlsx) مطابق للنموذج الرسمي.
 * عند تمرير expectedUser يتم التحقق من هوية المالك واستيراد ورقة ذلك التدريسي فقط.
 */
export async function importProfessorMonthlyExcelBuffer(
  arrayBuffer: ArrayBuffer,
  baseSheet: MonthlySheet,
  expectedUser?: Pick<UserRecord, 'id' | 'email' | 'fullName'>,
): Promise<MonthlySheet> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(arrayBuffer);
  const candidateSheets = wb.worksheets.filter(
    (sheet) => sheet.name !== 'كشف القسم المجمع' && sheet.name !== 'تفاصيل الجدول',
  );
  if (candidateSheets.length === 0) {
    throw new Error('ملف الإكسل فارغ ولا يحتوي على أوراق عمل.');
  }

  let ws: ExcelJS.Worksheet | undefined = candidateSheets[0];

  if (expectedUser) {
    const expectedId = expectedUser.id.trim().toLowerCase();
    const expectedEmail = expectedUser.email.trim().toLowerCase();
    const expectedName = normalizeArabicSearch(expectedUser.fullName);

    let hasExplicitOwner = false;
    let matchedById: ExcelJS.Worksheet | undefined;
    let matchedByName: ExcelJS.Worksheet | undefined;

    for (const candidate of candidateSheets) {
      const ownerId = String(candidate.getCell('J3').value ?? '').trim().toLowerCase();
      const nameCell = normalizeArabicSearch(String(candidate.getCell('B3').value ?? ''));
      if (ownerId || nameCell) {
        hasExplicitOwner = true;
      }
      if (ownerId && (ownerId === expectedId || ownerId === expectedEmail)) {
        matchedById = candidate;
        break;
      }
      if (!matchedByName && nameCell && expectedName && nameCell === expectedName) {
        matchedByName = candidate;
      }
    }

    if (matchedById) {
      ws = matchedById;
    } else if (matchedByName) {
      ws = matchedByName;
    } else if (hasExplicitOwner) {
      throw new Error(
        'هذا الملف لا يحتوي على بياناتك الشخصية — يُسمح لكل تدريسي باستيراد بياناته ومعلوماته فقط.',
      );
    }
  }

  if (!ws) {
    throw new Error('ملف الإكسل فارغ ولا يحتوي على أوراق عمل.');
  }

  const nextWeeks = baseSheet.weeks.map((w) => ({
    ...w,
    undergrad: { ...w.undergrad },
    masters: { ...w.masters },
    phd: { ...w.phd },
    supervision: { ...w.supervision },
  }));

  const readNumericCell = (row: ExcelJS.Row, colIdx: number): number => {
    const val = row.getCell(colIdx).value;
    if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, val);
    if (val && typeof val === 'object' && 'result' in val && typeof val.result === 'number') {
      return Math.max(0, val.result);
    }
    const parsed = Number(val);
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  };

  let currentWeekIdx = -1;
  ws.eachRow((row) => {
    const label = String(row.getCell(1).value ?? '').trim();
    if (!label) return;

    if (label.startsWith('الأسبوع')) {
      const idx = WEEK_ORDINALS.findIndex((ord) => label.includes(ord));
      if (idx >= 0 && idx < 5) {
        currentWeekIdx = idx;
      }
      return;
    }

    if (currentWeekIdx < 0 || currentWeekIdx >= nextWeeks.length) return;
    const targetWeek = nextWeeks[currentWeekIdx];

    if (label.startsWith('أولية')) {
      DAY_KEYS.forEach((dk, i) => {
        targetWeek.undergrad[dk] = readNumericCell(row, 3 + i);
      });
      targetWeek.undergrad.projects = readNumericCell(row, 8);
    } else if (label.startsWith('ماجستير')) {
      DAY_KEYS.forEach((dk, i) => {
        targetWeek.masters[dk] = readNumericCell(row, 3 + i);
      });
      targetWeek.masters.projects = readNumericCell(row, 8);
    } else if (label.startsWith('دكتوراه')) {
      DAY_KEYS.forEach((dk, i) => {
        targetWeek.phd[dk] = readNumericCell(row, 3 + i);
      });
      targetWeek.phd.projects = readNumericCell(row, 8);
    } else if (label.startsWith('الإشراف')) {
      targetWeek.supervision.educational = readNumericCell(row, 4);
      targetWeek.supervision.committees = readNumericCell(row, 6);
      targetWeek.supervision.other = readNumericCell(row, 8);
    }
  });

  return {
    ...baseSheet,
    weeks: nextWeeks,
    updatedAt: new Date().toISOString(),
  };
}

export interface DepartmentExportRow {
  professor: UserRecord;
  undergradHours: number;
  postgradHours: number;
  deductedHolidays: number;
  totalAmount: number;
  lastSyncedAt: string | null;
  status: AuditStatus;
}

export async function exportDepartmentConsolidatedExcel(
  rows: DepartmentExportRow[],
  year: number,
  month: number,
  settings: SystemSettings,
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const monthLabel = `${ARABIC_MONTHS[month] || month} ${year}`;
  const ws = wb.addWorksheet('كشف القسم المجمع', {
    views: [{ rightToLeft: true }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1 },
  });

  ws.columns = [
    { width: 6 },
    { width: 28 },
    { width: 16 },
    { width: 18 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 18 },
    { width: 20 },
  ];

  ws.mergeCells('A1:I1');
  ws.getCell('A1').value = `كشف مستحقات أجور المحاضرات الإضافية للقسم — ${monthLabel} — العام الدراسي ${settings.academicYear}`;
  styleHeaderCell(ws.getCell('A1'));
  ws.getRow(1).height = 28;

  const headers = [
    'ت',
    'اسم التدريسي',
    'اللقب العلمي',
    'المنصب',
    'ساعات أولية',
    'ساعات عليا',
    'أيام العطل',
    'المبلغ المستحق (د.ع)',
    'حالة التدقيق',
  ];
  headers.forEach((h, i) => {
    ws.getCell(2, i + 1).value = h;
    styleHeaderCell(ws.getCell(2, i + 1), NAVY_TINT_HEX, NAVY_HEX);
  });

  let r = 3;
  rows.forEach((item, idx) => {
    ws.getCell(r, 1).value = idx + 1;
    ws.getCell(r, 2).value = item.professor.fullName;
    ws.getCell(r, 3).value = item.professor.academicTitle;
    ws.getCell(r, 4).value = item.professor.position;
    ws.getCell(r, 5).value = item.undergradHours;
    ws.getCell(r, 6).value = item.postgradHours;
    ws.getCell(r, 7).value = item.deductedHolidays;
    ws.getCell(r, 8).value = item.totalAmount;
    ws.getCell(r, 8).numFmt = '#,##0';
    ws.getCell(r, 9).value = getAuditStatusMeta(item.status).label;
    for (let c = 1; c <= 9; c++) {
      const cell = ws.getCell(r, c);
      cell.border = thinBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    }
    r++;
  });

  const lastData = r - 1;
  ws.mergeCells(r, 1, r, 4);
  ws.getCell(r, 1).value = 'المجموع الإجمالي للقسم';
  ws.getCell(r, 5).value = { formula: `SUM(E3:E${lastData})` };
  ws.getCell(r, 6).value = { formula: `SUM(F3:F${lastData})` };
  ws.getCell(r, 7).value = { formula: `SUM(G3:G${lastData})` };
  ws.getCell(r, 8).value = { formula: `SUM(H3:H${lastData})` };
  ws.getCell(r, 8).numFmt = '#,##0';
  ws.getCell(r, 9).value = `${rows.length} تدريسي`;
  for (let c = 1; c <= 9; c++) {
    const cell = ws.getCell(r, c);
    cell.border = thinBorder;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EMERALD_TINT_HEX } };
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: EMERALD_HEX } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `كشف_القسم_${year}-${String(month).padStart(2, '0')}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface MultiProfessorExportItem {
  user: UserRecord;
  profile: ProfessorProfile | undefined;
  sheet: MonthlySheet;
  status: AuditStatus;
}

/**
 * ينشئ مصنف Excel شاملاً لبيانات التدريسيين المحددين (ورقة ملخص مجمع + ورقة مفصلة لكل تدريسي).
 */
export function buildMultiProfessorWorkbook(
  items: MultiProfessorExportItem[],
  year: number,
  month: number,
  holidays: HolidayRecord[],
  settings: SystemSettings,
): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'نظام احتساب أجور المحاضرات الإضافية';
  wb.created = new Date();

  const monthLabel = `${ARABIC_MONTHS[month] || month} ${year}`;
  const summaryWs = wb.addWorksheet('كشف القسم المجمع', {
    views: [{ rightToLeft: true }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1 },
  });

  summaryWs.columns = [
    { width: 6 },
    { width: 28 },
    { width: 16 },
    { width: 18 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 18 },
    { width: 20 },
  ];

  summaryWs.mergeCells('A1:I1');
  summaryWs.getCell('A1').value = `كشف مستحقات أجور المحاضرات الإضافية للقسم — ${monthLabel} — العام الدراسي ${settings.academicYear}`;
  styleHeaderCell(summaryWs.getCell('A1'));
  summaryWs.getRow(1).height = 28;

  const headers = [
    'ت',
    'اسم التدريسي',
    'اللقب العلمي',
    'المنصب',
    'ساعات أولية',
    'ساعات عليا',
    'أيام العطل',
    'المبلغ المستحق (د.ع)',
    'حالة التدقيق',
  ];
  headers.forEach((h, i) => {
    summaryWs.getCell(2, i + 1).value = h;
    styleHeaderCell(summaryWs.getCell(2, i + 1), NAVY_TINT_HEX, NAVY_HEX);
  });

  let r = 3;
  items.forEach((item, idx) => {
    const calc = calculateMonth(item.sheet, {
      weeklyQuota: item.user.weeklyQuota,
      academicTitle: item.user.academicTitle,
      rates: settings.rates,
      holidays,
      autoDeductHolidays: item.profile?.autoDeductHolidays ?? true,
    });
    summaryWs.getCell(r, 1).value = idx + 1;
    summaryWs.getCell(r, 2).value = item.user.fullName;
    summaryWs.getCell(r, 3).value = item.user.academicTitle;
    summaryWs.getCell(r, 4).value = item.user.position;
    summaryWs.getCell(r, 5).value = calc.totalPayableUndergrad;
    summaryWs.getCell(r, 6).value = calc.totalPayablePostgrad;
    summaryWs.getCell(r, 7).value = calc.totalDeductedHolidayDays;
    summaryWs.getCell(r, 8).value = calc.grandTotal;
    summaryWs.getCell(r, 8).numFmt = '#,##0';
    summaryWs.getCell(r, 9).value = getAuditStatusMeta(item.status).label;
    for (let c = 1; c <= 9; c++) {
      const cell = summaryWs.getCell(r, c);
      cell.border = thinBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    }
    r++;
  });

  const lastData = r - 1;
  summaryWs.mergeCells(r, 1, r, 4);
  summaryWs.getCell(r, 1).value = 'المجموع الإجمالي للتدريسيين المحددين';
  summaryWs.getCell(r, 5).value = lastData >= 3 ? { formula: `SUM(E3:E${lastData})` } : 0;
  summaryWs.getCell(r, 6).value = lastData >= 3 ? { formula: `SUM(F3:F${lastData})` } : 0;
  summaryWs.getCell(r, 7).value = lastData >= 3 ? { formula: `SUM(G3:G${lastData})` } : 0;
  summaryWs.getCell(r, 8).value = lastData >= 3 ? { formula: `SUM(H3:H${lastData})` } : 0;
  summaryWs.getCell(r, 8).numFmt = '#,##0';
  summaryWs.getCell(r, 9).value = `${items.length} تدريسي`;
  for (let c = 1; c <= 9; c++) {
    const cell = summaryWs.getCell(r, c);
    cell.border = thinBorder;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EMERALD_TINT_HEX } };
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: EMERALD_HEX } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  }

  for (const item of items) {
    appendProfessorSheetToWorkbook(
      wb,
      item.user.fullName,
      item.user,
      item.profile,
      item.sheet,
      holidays,
      settings,
      false,
    );
  }

  return wb;
}

export async function exportSelectedProfessorsExcel(
  items: MultiProfessorExportItem[],
  year: number,
  month: number,
  holidays: HolidayRecord[],
  settings: SystemSettings,
): Promise<void> {
  const wb = buildMultiProfessorWorkbook(items, year, month, holidays, settings);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `بيانات_التدريسيين_${year}-${String(month).padStart(2, '0')}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
