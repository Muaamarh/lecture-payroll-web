import ExcelJS from 'exceljs';
import {
  calculateMonth,
  formatDateArabicShort,
  HOLIDAY_LABELS,
} from '../shared/calculator';
import {
  ARABIC_MONTHS,
  DAY_KEYS,
  TIME_SLOTS,
  WEEK_ORDINALS,
  type AuditStatus,
  type HolidayRecord,
  type MonthlySheet,
  type ProfessorProfile,
  type SystemSettings,
  type UserRecord,
} from '../shared/types';
import {
  getAuditStatusMeta,
  normalizeArabicSearch,
} from '../utils/format';

const GRAY_FILL_HEX = 'FFD9D9D9';
const BLACK_HEX = 'FF000000';
const OFFICIAL_FONT = 'Times New Roman';

const SUMMARY_ORDINALS = ['الاول', 'الثاني', 'الثالث', 'الرابع', 'الخامس'];
const SCHEDULE_DAY_LABELS = ['الاحد', 'الاثنين', 'الثلاثاء', 'الاربعاء', 'الخميس'];
const TEMPLATE_TIME_LABELS = [
  '9:30-8:30',
  '10:30-9:30',
  '11:30-10:30',
  '12:30-11:30',
  '1:30-12:30',
  '2:30-1:30',
  '3:30-2:30',
];

const mediumSide: ExcelJS.Border = { style: 'medium', color: { argb: BLACK_HEX } };
const thinSide: ExcelJS.Border = { style: 'thin', color: { argb: BLACK_HEX } };

const mediumBox: Partial<ExcelJS.Borders> = {
  top: mediumSide,
  left: mediumSide,
  bottom: mediumSide,
  right: mediumSide,
};

const grayFill: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: GRAY_FILL_HEX },
};

function makeFont(size = 12, bold = false): Partial<ExcelJS.Font> {
  return { name: OFFICIAL_FONT, size, bold, color: { argb: BLACK_HEX } };
}

function formatDateDmy(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
  if (!m) return formatDateArabicShort(iso);
  return `${Number(m[3])}-${Number(m[2])}-${m[1]}`;
}

function getShortHolidayLabel(hol: HolidayRecord): string {
  const title = (hol.title || '').trim();
  if (title && title.length <= 18) return title;
  return HOLIDAY_LABELS[hol.type];
}

function applyRowBandBorder(
  ws: ExcelJS.Worksheet,
  row: number,
  startCol: number,
  endCol: number,
  top: ExcelJS.Border = mediumSide,
  bottom: ExcelJS.Border = mediumSide,
  outerStart: ExcelJS.Border = mediumSide,
  outerEnd: ExcelJS.Border = mediumSide,
) {
  for (let c = startCol; c <= endCol; c++) {
    const border: Partial<ExcelJS.Borders> = { top, bottom };
    if (c === startCol) border.left = outerStart;
    if (c === endCol) border.right = outerEnd;
    ws.getCell(row, c).border = border;
  }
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
): ExcelJS.Worksheet {
  const sheetName = sanitizeWorksheetName(wb, rawSheetName);
  const ws = wb.addWorksheet(sheetName, {
    views: [{ rightToLeft: true, showGridLines: true }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: {
        left: 0.2,
        right: 0.2,
        top: 0.25,
        bottom: 0.25,
        header: 0.1,
        footer: 0.1,
      },
    },
  });

  // Set column widths A..J before writing cell J3 so hidden state persists
  ws.columns = [
    { width: 12.5 }, // A
    { width: 13 },   // B
    { width: 11.5 }, // C
    { width: 12.5 }, // D
    { width: 11.5 }, // E
    { width: 12.5 }, // F
    { width: 12 },   // G
    { width: 10.5 }, // H
    { width: 10.5 }, // I
    { width: 4, hidden: true }, // J (hidden canonical owner ID)
  ];

  // Store canonical email-based owner ID in hidden column J for safe self-only import verification
  ws.getCell('J3').value = user.id.trim().toLowerCase();

  const autoDeduct = profile?.autoDeductHolidays ?? true;
  const calc = calculateMonth(sheet, {
    weeklyQuota: user.weeklyQuota,
    academicTitle: user.academicTitle,
    rates: settings.rates,
    holidays,
    autoDeductHolidays: autoDeduct,
  });
  const baseRates = settings.rates[user.academicTitle];

  // Row 1: Main Title
  ws.mergeCells('A1:I1');
  const titleCell = ws.getCell('A1');
  titleCell.value = 'استمارة احتساب اجور المحاضرات الاضافية';
  titleCell.font = makeFont(12, true);
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 22;

  // Row 2: Blank spacer
  ws.getRow(2).height = 8;

  // Row 3: Name, Quota, Undergrad Rate
  ws.getRow(3).height = 18;
  ws.getCell('A3').value = 'اسم التدريسي:';
  ws.getCell('A3').font = makeFont(12, false);
  ws.getCell('A3').alignment = { horizontal: 'right', vertical: 'middle' };

  ws.mergeCells('B3:D3');
  ws.getCell('B3').value = user.fullName;
  ws.getCell('B3').font = makeFont(12, false);
  ws.getCell('B3').alignment = { horizontal: 'right', vertical: 'middle' };

  ws.getCell('E3').value = 'النصاب:';
  ws.getCell('E3').font = makeFont(12, false);
  ws.getCell('E3').alignment = { horizontal: 'right', vertical: 'middle' };

  ws.getCell('F3').value = user.weeklyQuota;
  ws.getCell('F3').font = makeFont(12, false);
  ws.getCell('F3').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells('G3:H3');
  ws.getCell('G3').value = 'اجور الساعة / اولية:';
  ws.getCell('G3').font = makeFont(12, false);
  ws.getCell('G3').alignment = { horizontal: 'right', vertical: 'middle' };

  ws.getCell('I3').value = baseRates.undergrad;
  ws.getCell('I3').font = makeFont(12, false);
  ws.getCell('I3').alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getCell('I3').border = mediumBox;

  // Row 4: Academic Title, Postgrad Rate
  ws.getRow(4).height = 18;
  ws.getCell('A4').value = 'اللقب العلمي:';
  ws.getCell('A4').font = makeFont(12, false);
  ws.getCell('A4').alignment = { horizontal: 'right', vertical: 'middle' };

  ws.mergeCells('B4:D4');
  ws.getCell('B4').value = user.academicTitle;
  ws.getCell('B4').font = makeFont(12, false);
  ws.getCell('B4').alignment = { horizontal: 'right', vertical: 'middle' };

  ws.mergeCells('G4:H4');
  ws.getCell('G4').value = 'اجور الساعة / عليا:';
  ws.getCell('G4').font = makeFont(12, false);
  ws.getCell('G4').alignment = { horizontal: 'right', vertical: 'middle' };

  ws.getCell('I4').value = baseRates.postgrad;
  ws.getCell('I4').font = makeFont(12, false);
  ws.getCell('I4').alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getCell('I4').border = mediumBox;

  // Row 5: Quota details / Position
  ws.getRow(5).height = 18;
  ws.getCell('A5').value = 'تفاصيل النصاب:';
  ws.getCell('A5').font = makeFont(12, false);
  ws.getCell('A5').alignment = { horizontal: 'right', vertical: 'middle' };

  ws.mergeCells('B5:I5');
  ws.getCell('B5').value = user.position ? `/${user.position}` : '';
  ws.getCell('B5').font = makeFont(12, false);
  ws.getCell('B5').alignment = { horizontal: 'right', vertical: 'middle' };
  applyRowBandBorder(ws, 5, 1, 9);

  // 5 Weekly Blocks starting at exact rows 6, 15, 24, 33, 42
  const weekUndergradRefs: string[] = [];
  const weekPostgradRefs: string[] = [];
  const weeks = sheet.weeks.slice(0, 5);

  weeks.forEach((week, idx) => {
    const baseRow = 6 + idx * 9;
    const wCalc = calc.weeks[idx];

    // baseRow + 0: Week banner
    ws.getRow(baseRow).height = 18;
    ws.mergeCells(`A${baseRow}:I${baseRow}`);
    const wBanner = ws.getCell(`A${baseRow}`);
    wBanner.value = `الأسبوع ${WEEK_ORDINALS[idx] || idx + 1}            من     ${formatDateDmy(week.startDate)}      الى        ${formatDateDmy(week.endDate)}`;
    wBanner.font = makeFont(12, false);
    wBanner.alignment = { horizontal: 'center', vertical: 'middle' };
    applyRowBandBorder(ws, baseRow, 1, 9);

    // baseRow + 1: Day headers
    const hdrRow = baseRow + 1;
    ws.getRow(hdrRow).height = 18;
    ws.mergeCells(`A${hdrRow}:B${hdrRow}`);
    ws.getCell(`A${hdrRow}`).value = null;
    const dayHeaders = ['الأحد', 'الأثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'مشاريع', 'المجموع'];
    dayHeaders.forEach((label, dIdx) => {
      ws.getCell(hdrRow, 3 + dIdx).value = label;
    });
    for (let c = 1; c <= 9; c++) {
      const cell = ws.getCell(hdrRow, c);
      cell.fill = grayFill;
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = mediumBox;
    }

    // baseRow + 2: Undergrad row
    const ugRow = baseRow + 2;
    ws.getRow(ugRow).height = 18;
    ws.mergeCells(`A${ugRow}:B${ugRow}`);
    ws.getCell(`A${ugRow}`).value = 'أولية / عملي + نظري';
    for (let c = 1; c <= 2; c++) {
      const cell = ws.getCell(ugRow, c);
      cell.fill = grayFill;
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = mediumBox;
    }
    DAY_KEYS.forEach((dk, dIdx) => {
      const hol = wCalc.dayHolidays[dk];
      const cell = ws.getCell(ugRow, 3 + dIdx);
      if (autoDeduct && hol) {
        cell.value = getShortHolidayLabel(hol);
      } else {
        cell.value = week.undergrad[dk] > 0 ? week.undergrad[dk] : null;
      }
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = mediumBox;
    });
    ws.getCell(ugRow, 8).value = week.undergrad.projects > 0 ? week.undergrad.projects : null;
    ws.getCell(ugRow, 8).font = makeFont(12, false);
    ws.getCell(ugRow, 8).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(ugRow, 8).border = mediumBox;

    ws.getCell(ugRow, 9).value = {
      formula: `SUM(C${ugRow}:H${ugRow})`,
      result: wCalc.undergradTotal,
    };
    ws.getCell(ugRow, 9).font = makeFont(12, false);
    ws.getCell(ugRow, 9).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(ugRow, 9).border = mediumBox;

    // baseRow + 3: Masters row
    const msRow = baseRow + 3;
    ws.getRow(msRow).height = 18;
    ws.mergeCells(`A${msRow}:B${msRow}`);
    ws.getCell(`A${msRow}`).value = week.mastersMultiplierEnabled
      ? 'ماجستير / نظري × 2'
      : 'ماجستير / نظري';
    for (let c = 1; c <= 2; c++) {
      const cell = ws.getCell(msRow, c);
      cell.fill = grayFill;
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = mediumBox;
    }
    DAY_KEYS.forEach((dk, dIdx) => {
      const hol = wCalc.dayHolidays[dk];
      const cell = ws.getCell(msRow, 3 + dIdx);
      if (autoDeduct && hol && week.masters[dk] > 0) {
        cell.value = getShortHolidayLabel(hol);
      } else {
        cell.value = week.masters[dk] > 0 ? week.masters[dk] : null;
      }
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = mediumBox;
    });
    ws.getCell(msRow, 8).value = week.masters.projects > 0 ? week.masters.projects : null;
    ws.getCell(msRow, 8).font = makeFont(12, false);
    ws.getCell(msRow, 8).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(msRow, 8).border = mediumBox;

    const msMult = week.mastersMultiplierEnabled ? 2 : 1;
    ws.getCell(msRow, 9).value = {
      formula: `(SUM(C${msRow}:G${msRow})*${msMult})+H${msRow}`,
      result: wCalc.mastersTotal,
    };
    ws.getCell(msRow, 9).font = makeFont(12, false);
    ws.getCell(msRow, 9).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(msRow, 9).border = mediumBox;

    // baseRow + 4: PhD row
    const phRow = baseRow + 4;
    ws.getRow(phRow).height = 18;
    ws.mergeCells(`A${phRow}:B${phRow}`);
    ws.getCell(`A${phRow}`).value = week.phdMultiplierEnabled
      ? 'دكتوراه / نظري × 2'
      : 'دكتوراه / نظري';
    for (let c = 1; c <= 2; c++) {
      const cell = ws.getCell(phRow, c);
      cell.fill = grayFill;
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = mediumBox;
    }
    DAY_KEYS.forEach((dk, dIdx) => {
      const hol = wCalc.dayHolidays[dk];
      const cell = ws.getCell(phRow, 3 + dIdx);
      if (autoDeduct && hol && week.phd[dk] > 0) {
        cell.value = getShortHolidayLabel(hol);
      } else {
        cell.value = week.phd[dk] > 0 ? week.phd[dk] : null;
      }
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = mediumBox;
    });
    ws.getCell(phRow, 8).value = week.phd.projects > 0 ? week.phd.projects : null;
    ws.getCell(phRow, 8).font = makeFont(12, false);
    ws.getCell(phRow, 8).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(phRow, 8).border = mediumBox;

    const phMult = week.phdMultiplierEnabled ? 2 : 1;
    ws.getCell(phRow, 9).value = {
      formula: `(SUM(C${phRow}:G${phRow})*${phMult})+H${phRow}`,
      result: wCalc.phdTotal,
    };
    ws.getCell(phRow, 9).font = makeFont(12, false);
    ws.getCell(phRow, 9).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(phRow, 9).border = mediumBox;

    // baseRow + 5: Supervision & Committees row
    const supRow = baseRow + 5;
    ws.getRow(supRow).height = 18;
    ws.mergeCells(`A${supRow}:B${supRow}`);
    ws.getCell(`A${supRow}`).value = 'الأشراف و اللجان';
    for (let c = 1; c <= 2; c++) {
      const cell = ws.getCell(supRow, c);
      cell.fill = grayFill;
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = mediumBox;
    }
    ws.getCell(supRow, 3).value = 'تربوي:';
    ws.getCell(supRow, 3).font = makeFont(12, false);
    ws.getCell(supRow, 3).alignment = { horizontal: 'right', vertical: 'middle' };

    ws.getCell(supRow, 4).value =
      week.supervision.educational > 0 ? week.supervision.educational : null;
    ws.getCell(supRow, 4).font = makeFont(12, false);
    ws.getCell(supRow, 4).alignment = { horizontal: 'right', vertical: 'middle' };

    ws.getCell(supRow, 5).value = 'لجان:';
    ws.getCell(supRow, 5).font = makeFont(12, false);
    ws.getCell(supRow, 5).alignment = { horizontal: 'right', vertical: 'middle' };

    ws.getCell(supRow, 6).value =
      week.supervision.committees > 0 ? week.supervision.committees : null;
    ws.getCell(supRow, 6).font = makeFont(12, false);
    ws.getCell(supRow, 6).alignment = { horizontal: 'right', vertical: 'middle' };

    ws.getCell(supRow, 7).value = 'اخرى:';
    ws.getCell(supRow, 7).font = makeFont(12, false);
    ws.getCell(supRow, 7).alignment = { horizontal: 'right', vertical: 'middle' };

    ws.getCell(supRow, 8).value =
      week.supervision.other > 0 ? week.supervision.other : null;
    ws.getCell(supRow, 8).font = makeFont(12, false);
    ws.getCell(supRow, 8).alignment = { horizontal: 'right', vertical: 'middle' };

    ws.getCell(supRow, 9).value = null;
    ws.getCell(supRow, 9).font = makeFont(12, false);
    ws.getCell(supRow, 9).border = { right: mediumSide };

    // Determine quota reference for payable formulas
    const quotaRef =
      wCalc.effectiveQuota === 0
        ? null
        : week.promotionOverride?.enabled &&
            typeof week.promotionOverride.weeklyQuota === 'number'
          ? String(wCalc.effectiveQuota)
          : '$F$3';

    // baseRow + 6: Payable undergrad hours
    const payUgRow = baseRow + 6;
    ws.getRow(payUgRow).height = 18;
    ws.mergeCells(`A${payUgRow}:D${payUgRow}`);
    ws.getCell(`A${payUgRow}`).value =
      'عدد الساعات الإضافية الاولية =( المجموع+اللجان) - النصاب =';
    ws.getCell(`A${payUgRow}`).font = makeFont(12, false);
    ws.getCell(`A${payUgRow}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws.getCell(`E${payUgRow}`).value =
      quotaRef === null
        ? { formula: `F${supRow}+I${ugRow}`, result: wCalc.payableUndergrad }
        : {
            formula: `MAX(0,(F${supRow}+I${ugRow})-${quotaRef})`,
            result: wCalc.payableUndergrad,
          };
    ws.getCell(`E${payUgRow}`).font = makeFont(12, false);
    ws.getCell(`E${payUgRow}`).alignment = { horizontal: 'center', vertical: 'middle' };

    ws.mergeCells(`F${payUgRow}:I${payUgRow}`);
    ws.getCell(`F${payUgRow}`).value = wCalc.isSpringOrSummerBreak
      ? 'عطلة ربيعية / صيفية'
      : null;
    ws.getCell(`F${payUgRow}`).font = makeFont(12, false);
    ws.getCell(`F${payUgRow}`).alignment = { horizontal: 'right', vertical: 'middle' };
    applyRowBandBorder(ws, payUgRow, 1, 9);
    weekUndergradRefs.push(`E${payUgRow}`);

    // baseRow + 7: Payable postgrad hours
    const payPgRow = baseRow + 7;
    ws.getRow(payPgRow).height = 18;
    ws.mergeCells(`A${payPgRow}:D${payPgRow}`);
    ws.getCell(`A${payPgRow}`).value = 'عدد الساعات الإضافية العليا= المجموع =';
    ws.getCell(`A${payPgRow}`).font = makeFont(12, false);
    ws.getCell(`A${payPgRow}`).alignment = { horizontal: 'right', vertical: 'middle' };

    ws.getCell(`E${payPgRow}`).value =
      quotaRef === null
        ? { formula: `I${msRow}+I${phRow}`, result: wCalc.payablePostgrad }
        : {
            formula: `IF((F${supRow}+I${ugRow})-${quotaRef}>=0,I${msRow}+I${phRow},MAX(0,(I${msRow}+I${phRow})+((F${supRow}+I${ugRow})-${quotaRef})))`,
            result: wCalc.payablePostgrad,
          };
    ws.getCell(`E${payPgRow}`).font = makeFont(12, false);
    ws.getCell(`E${payPgRow}`).alignment = { horizontal: 'center', vertical: 'middle' };

    ws.mergeCells(`F${payPgRow}:I${payPgRow}`);
    ws.getCell(`F${payPgRow}`).value = null;
    ws.getCell(`F${payPgRow}`).font = makeFont(12, false);
    ws.getCell(`F${payPgRow}`).alignment = { horizontal: 'right', vertical: 'middle' };
    applyRowBandBorder(ws, payPgRow, 1, 9);
    weekPostgradRefs.push(`E${payPgRow}`);

    // baseRow + 8: Blank spacer
    ws.getRow(baseRow + 8).height = 8;
  });

  // Rows 51-52: Blank spacers
  ws.getRow(51).height = 8;
  ws.getRow(52).height = 8;

  // Row 53: Monthly Summary Table Header (A..F)
  ws.getRow(53).height = 36;
  const summaryHeaders = [
    'الاسبوع',
    'عدد الساعات الاضافية / اولية',
    'المبلغ المستحق',
    'عدد الساعات الاضافية / عليا',
    'المبلغ المستحق',
    'المبلغ المستحق الكلي',
  ];
  summaryHeaders.forEach((h, i) => {
    const col = i + 1;
    const cell = ws.getCell(53, col);
    cell.value = h;
    cell.font = makeFont(12, false);
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      top: mediumSide,
      bottom: thinSide,
      left: col === 1 ? mediumSide : thinSide,
      right: col === 6 ? mediumSide : thinSide,
    };
  });

  // Rows 54-58: Weekly Summary Rows
  for (let idx = 0; idx < 5; idx++) {
    const r = 54 + idx;
    const wCalc = calc.weeks[idx];
    ws.getRow(r).height = 18;

    ws.getCell(r, 1).value = SUMMARY_ORDINALS[idx];
    ws.getCell(r, 2).value = weekUndergradRefs[idx]
      ? { formula: weekUndergradRefs[idx], result: wCalc?.payableUndergrad ?? 0 }
      : 0;
    ws.getCell(r, 3).value = {
      formula:
        wCalc && wCalc.effectiveUndergradRate !== baseRates.undergrad
          ? `B${r}*${wCalc.effectiveUndergradRate}`
          : `B${r}*$I$3`,
      result: wCalc?.undergradAmount ?? 0,
    };
    ws.getCell(r, 4).value = weekPostgradRefs[idx]
      ? { formula: weekPostgradRefs[idx], result: wCalc?.payablePostgrad ?? 0 }
      : 0;
    ws.getCell(r, 5).value = {
      formula:
        wCalc && wCalc.effectivePostgradRate !== baseRates.postgrad
          ? `D${r}*${wCalc.effectivePostgradRate}`
          : `D${r}*$I$4`,
      result: wCalc?.postgradAmount ?? 0,
    };
    ws.getCell(r, 6).value = {
      formula: `C${r}+E${r}`,
      result: wCalc?.totalAmount ?? 0,
    };

    for (let c = 1; c <= 6; c++) {
      const cell = ws.getCell(r, c);
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = {
        top: thinSide,
        bottom: thinSide,
        left: c === 1 ? mediumSide : thinSide,
        right: c === 6 ? mediumSide : thinSide,
      };
    }

    if (wCalc?.promotionNote) {
      const noteCell = ws.getCell(r, 7);
      noteCell.value = wCalc.promotionNote;
      noteCell.font = makeFont(12, false);
      noteCell.alignment = { horizontal: 'right', vertical: 'middle' };
    }
  }

  // Row 59: Summary Totals Row
  ws.getRow(59).height = 19;
  ws.getCell(59, 1).value = 'المجموع';
  ws.getCell(59, 2).value = {
    formula: 'SUM(B54:B58)',
    result: calc.totalPayableUndergrad,
  };
  ws.getCell(59, 3).value = {
    formula: 'SUM(C54:C58)',
    result: calc.totalUndergradAmount,
  };
  ws.getCell(59, 4).value = {
    formula: 'SUM(D54:D58)',
    result: calc.totalPayablePostgrad,
  };
  ws.getCell(59, 5).value = {
    formula: 'SUM(E54:E58)',
    result: calc.totalPostgradAmount,
  };
  ws.getCell(59, 6).value = {
    formula: 'SUM(F54:F58)',
    result: calc.grandTotal,
  };
  for (let c = 1; c <= 6; c++) {
    const cell = ws.getCell(59, c);
    cell.font = makeFont(12, false);
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = {
      top: thinSide,
      bottom: mediumSide,
      left: c === 1 ? mediumSide : thinSide,
      right: c === 6 ? mediumSide : thinSide,
    };
  }

  // Rows 60-61: Blank spacers
  ws.getRow(60).height = 10;
  ws.getRow(61).height = 10;

  // Row 62: Grand Total Box
  ws.getRow(62).height = 22;
  ws.mergeCells('A62:B62');
  const gtLabel = ws.getCell('A62');
  gtLabel.value = 'المبلغ الكلي المستحق للشهر';
  gtLabel.font = makeFont(12, false);
  gtLabel.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getCell('A62').border = { top: mediumSide, bottom: mediumSide, left: mediumSide };
  ws.getCell('B62').border = { top: mediumSide, bottom: mediumSide, right: mediumSide };

  ws.mergeCells('C62:D62');
  const gtVal = ws.getCell('C62');
  gtVal.value = { formula: 'F59', result: calc.grandTotal };
  gtVal.numFmt = '"د.ع." #,##0.00_-';
  gtVal.font = makeFont(12, false);
  gtVal.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getCell('C62').border = { top: mediumSide, bottom: mediumSide, left: mediumSide };
  ws.getCell('D62').border = { top: mediumSide, bottom: mediumSide, right: mediumSide };

  // Row 63: Blank spacer
  ws.getRow(63).height = 10;

  // Rows 64-67: 3 Official Notes
  const notes: Array<{ range: string; text: string }> = [
    { range: 'A64:F64', text: 'يرجى من كل تدريسي التأكد من :' },
    { range: 'A65:F65', text: '1. تدوين اسم الموضوع والمرحلة.' },
    { range: 'A66:F66', text: '2. التمييز بين الساعات النظرية والعملية.' },
    { range: 'A67:G67', text: '3. مطابقة الساعات المدونة في الجدول اعلاه مع جدول الدروس الاسبوعي ادناه.' },
  ];
  notes.forEach(({ range, text }, idx) => {
    const r = 64 + idx;
    ws.getRow(r).height = 18;
    ws.mergeCells(range);
    const cell = ws.getCell(`A${r}`);
    cell.value = text;
    cell.font = makeFont(12, false);
    cell.alignment = { horizontal: 'right', vertical: 'middle' };
  });

  // Row 68: Blank spacer
  ws.getRow(68).height = 12;

  // Rows 69-74: Weekly Teaching Schedule (A..H)
  ws.getRow(69).height = 19;
  const schedDayHdr = ws.getCell(69, 1);
  schedDayHdr.value = 'اليوم';
  schedDayHdr.font = makeFont(12, false);
  schedDayHdr.fill = grayFill;
  schedDayHdr.alignment = { horizontal: 'center', vertical: 'middle' };
  schedDayHdr.border = mediumBox;

  TEMPLATE_TIME_LABELS.forEach((slotLabel, sIdx) => {
    const cell = ws.getCell(69, 2 + sIdx);
    cell.value = slotLabel;
    cell.font = makeFont(10, false);
    cell.fill = grayFill;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = mediumBox;
  });

  SCHEDULE_DAY_LABELS.forEach((dayLabel, dayIdx) => {
    const r = 70 + dayIdx;
    ws.getRow(r).height = 19;

    const dayCell = ws.getCell(r, 1);
    dayCell.value = dayLabel;
    dayCell.font = makeFont(12, false);
    dayCell.fill = grayFill;
    dayCell.alignment = { horizontal: 'center', vertical: 'middle' };
    dayCell.border = mediumBox;

    // Default borders across columns B..H
    for (let c = 2; c <= 8; c++) {
      const cell = ws.getCell(r, c);
      cell.font = makeFont(11, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: r === 70 ? mediumSide : thinSide,
        bottom: r === 74 ? mediumSide : thinSide,
        left: c === 2 ? mediumSide : thinSide,
        right: c === 8 ? mediumSide : thinSide,
      };
    }

    // Populate and merge matching schedule entries safely without overlapping merges
    const occupied = new Array<boolean>(TEMPLATE_TIME_LABELS.length).fill(false);
    const daySlots = (profile?.schedule || [])
      .filter((s) => s.dayIndex === dayIdx)
      .sort((a, b) => {
        const ai = TIME_SLOTS.indexOf(a.timeSlot as (typeof TIME_SLOTS)[number]);
        const bi = TIME_SLOTS.indexOf(b.timeSlot as (typeof TIME_SLOTS)[number]);
        return ai - bi;
      });

    for (const entry of daySlots) {
      const sIdx = TIME_SLOTS.indexOf(entry.timeSlot as (typeof TIME_SLOTS)[number]);
      if (sIdx < 0 || sIdx >= TEMPLATE_TIME_LABELS.length || occupied[sIdx]) continue;
      const desiredSpan = Math.max(1, Math.min(Math.round(entry.hours || 1), TEMPLATE_TIME_LABELS.length - sIdx));
      let span = 0;
      while (span < desiredSpan && !occupied[sIdx + span]) {
        occupied[sIdx + span] = true;
        span += 1;
      }
      const startCol = 2 + sIdx;
      const endCol = startCol + span - 1;
      if (endCol > startCol) {
        ws.mergeCells(r, startCol, r, endCol);
      }
      const cell = ws.getCell(r, startCol);
      cell.value = entry.subject;
      cell.font = makeFont(11, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

      for (let c = startCol; c <= endCol; c++) {
        ws.getCell(r, c).border = {
          top: r === 70 ? mediumSide : thinSide,
          bottom: r === 74 ? mediumSide : thinSide,
          left: c === 2 ? mediumSide : c === startCol ? thinSide : undefined,
          right: c === 8 ? mediumSide : c === endCol ? thinSide : undefined,
        };
      }
    }
  });

  // Rows 75-76: Blank spacers
  ws.getRow(75).height = 10;
  ws.getRow(76).height = 10;

  // Row 77: Supervision Students Title
  ws.getRow(77).height = 18;
  ws.mergeCells('A77:G77');
  const supTitle = ws.getCell('A77');
  supTitle.value = 'اسماء طلبة الاشراف في الدراسات الاولية و العليا ان وجدت';
  supTitle.font = makeFont(12, false);
  supTitle.alignment = { horizontal: 'right', vertical: 'middle' };

  // Row 78: Blank spacer
  ws.getRow(78).height = 8;

  // Row 79: Supervision Table Header (A..G)
  ws.getRow(79).height = 19;
  ws.getCell(79, 1).value = 'ت';
  ws.getCell(79, 1).fill = grayFill;
  ws.getCell(79, 1).font = makeFont(12, false);
  ws.getCell(79, 1).alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getCell(79, 1).border = mediumBox;

  const supCols: Array<{ start: number; end: number; label: string }> = [
    { start: 2, end: 3, label: 'مشاريع التخرج' },
    { start: 4, end: 5, label: 'ماجستير' },
    { start: 6, end: 7, label: 'دكتوراه' },
  ];
  supCols.forEach(({ start, end, label }) => {
    ws.mergeCells(79, start, 79, end);
    const cell = ws.getCell(79, start);
    cell.value = label;
    cell.font = makeFont(12, false);
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    ws.getCell(79, start).fill = grayFill;
    ws.getCell(79, end).fill = grayFill;
    ws.getCell(79, start).border = { top: mediumSide, bottom: mediumSide, left: mediumSide, right: thinSide };
    ws.getCell(79, end).border = { top: mediumSide, bottom: mediumSide, left: thinSide, right: mediumSide };
  });

  const ugStudents = (profile?.supervisionStudents || []).filter((s) => s.level === 'UNDERGRAD');
  const msStudents = (profile?.supervisionStudents || []).filter((s) => s.level === 'MASTERS');
  const phStudents = (profile?.supervisionStudents || []).filter((s) => s.level === 'PHD');
  const rowCount = Math.max(4, ugStudents.length, msStudents.length, phStudents.length);

  for (let i = 0; i < rowCount; i++) {
    const r = 80 + i;
    ws.getRow(r).height = 18;

    const numCell = ws.getCell(r, 1);
    numCell.value = i + 1;
    numCell.font = makeFont(12, false);
    numCell.alignment = { horizontal: 'center', vertical: 'middle' };
    numCell.border = mediumBox;

    const values = [ugStudents[i]?.name || null, msStudents[i]?.name || null, phStudents[i]?.name || null];
    supCols.forEach(({ start, end }, gIdx) => {
      ws.mergeCells(r, start, r, end);
      const cell = ws.getCell(r, start);
      cell.value = values[gIdx];
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      ws.getCell(r, start).border = {
        top: thinSide,
        bottom: thinSide,
        left: start === 2 ? mediumSide : thinSide,
        right: thinSide,
      };
      ws.getCell(r, end).border = {
        top: thinSide,
        bottom: thinSide,
        left: thinSide,
        right: end === 7 ? mediumSide : thinSide,
      };
    });
  }

  // Supervision Total Row (Row 84 when <= 4 students)
  const totalSupRow = 80 + rowCount;
  ws.getRow(totalSupRow).height = 18;
  const totalLabel = ws.getCell(totalSupRow, 1);
  totalLabel.value = 'المجموع';
  totalLabel.font = makeFont(12, false);
  totalLabel.alignment = { horizontal: 'center', vertical: 'middle' };
  totalLabel.border = mediumBox;

  const supCounts = [
    ugStudents.length > 0 ? ugStudents.length : null,
    msStudents.length > 0 ? msStudents.length : null,
    phStudents.length > 0 ? phStudents.length : null,
  ];
  supCols.forEach(({ start, end }, gIdx) => {
    ws.mergeCells(totalSupRow, start, totalSupRow, end);
    const cell = ws.getCell(totalSupRow, start);
    cell.value = supCounts[gIdx];
    cell.font = makeFont(12, false);
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(totalSupRow, start).border = {
      top: mediumSide,
      bottom: mediumSide,
      left: mediumSide,
      right: thinSide,
    };
    ws.getCell(totalSupRow, end).border = {
      top: mediumSide,
      bottom: mediumSide,
      left: thinSide,
      right: mediumSide,
    };
  });

  // Signature Rows (Row 87 and Row 91 when <= 4 students)
  const sig1Row = totalSupRow + 3;
  ws.getRow(sig1Row).height = 18;
  ws.getCell(sig1Row, 1).value = 'التدريسي:';
  ws.getCell(sig1Row, 1).font = makeFont(12, false);
  ws.getCell(sig1Row, 1).alignment = { horizontal: 'right', vertical: 'middle' };
  ws.mergeCells(sig1Row, 2, sig1Row, 4);
  ws.getCell(sig1Row, 2).value = user.fullName;
  ws.getCell(sig1Row, 2).font = makeFont(12, false);
  ws.getCell(sig1Row, 2).alignment = { horizontal: 'right', vertical: 'middle' };
  ws.getCell(sig1Row, 5).value = 'التوقيع:';
  ws.getCell(sig1Row, 5).font = makeFont(12, false);
  ws.getCell(sig1Row, 5).alignment = { horizontal: 'right', vertical: 'middle' };

  const sig2Row = totalSupRow + 7;
  ws.getRow(sig2Row).height = 18;
  ws.getCell(sig2Row, 1).value = 'رئيس القسم:';
  ws.getCell(sig2Row, 1).font = makeFont(12, false);
  ws.getCell(sig2Row, 1).alignment = { horizontal: 'right', vertical: 'middle' };
  ws.mergeCells(sig2Row, 2, sig2Row, 4);
  ws.getCell(sig2Row, 2).value = profile?.departmentHeadName || '';
  ws.getCell(sig2Row, 2).font = makeFont(12, false);
  ws.getCell(sig2Row, 2).alignment = { horizontal: 'right', vertical: 'middle' };
  ws.getCell(sig2Row, 5).value = 'التوقيع:';
  ws.getCell(sig2Row, 5).font = makeFont(12, false);
  ws.getCell(sig2Row, 5).alignment = { horizontal: 'right', vertical: 'middle' };

  ws.pageSetup.printArea = `A1:I${sig2Row}`;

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

function pickPreferredMonthSheet(
  sheets: ExcelJS.Worksheet[],
  month: number,
): ExcelJS.Worksheet {
  const monthNum = String(month);
  const monthNameNorm = normalizeArabicSearch(ARABIC_MONTHS[month] || '');
  const matched = sheets.find((s) => {
    const raw = s.name.trim();
    if (raw === monthNum) return true;
    const norm = normalizeArabicSearch(raw);
    return Boolean(monthNameNorm && norm === monthNameNorm);
  });
  return matched || sheets[0];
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

  let ws: ExcelJS.Worksheet | undefined;

  if (expectedUser) {
    const expectedId = expectedUser.id.trim().toLowerCase();
    const expectedEmail = expectedUser.email.trim().toLowerCase();
    const expectedName = normalizeArabicSearch(expectedUser.fullName);

    let hasExplicitOwner = false;
    const matchedById: ExcelJS.Worksheet[] = [];
    const matchedByName: ExcelJS.Worksheet[] = [];

    for (const candidate of candidateSheets) {
      const ownerId = String(candidate.getCell('J3').value ?? '').trim().toLowerCase();
      const nameCell = normalizeArabicSearch(String(candidate.getCell('B3').value ?? ''));
      if (ownerId || nameCell) {
        hasExplicitOwner = true;
      }
      if (ownerId && (ownerId === expectedId || ownerId === expectedEmail)) {
        matchedById.push(candidate);
      } else if (nameCell && expectedName && nameCell === expectedName) {
        matchedByName.push(candidate);
      }
    }

    if (matchedById.length > 0) {
      ws = pickPreferredMonthSheet(matchedById, baseSheet.month);
    } else if (matchedByName.length > 0) {
      ws = pickPreferredMonthSheet(matchedByName, baseSheet.month);
    } else if (hasExplicitOwner) {
      throw new Error(
        'هذا الملف لا يحتوي على بياناتك الشخصية — يُسمح لكل تدريسي باستيراد بياناته ومعلوماته فقط.',
      );
    } else {
      ws = pickPreferredMonthSheet(candidateSheets, baseSheet.month);
    }
  } else {
    ws = pickPreferredMonthSheet(candidateSheets, baseSheet.month);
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
    const normLabel = normalizeArabicSearch(label);

    if (normLabel.startsWith('الاسبوع')) {
      const idx = WEEK_ORDINALS.findIndex((ord) =>
        normLabel.includes(normalizeArabicSearch(ord)),
      );
      if (idx >= 0 && idx < 5) {
        currentWeekIdx = idx;
      }
      return;
    }

    if (currentWeekIdx < 0 || currentWeekIdx >= nextWeeks.length) return;
    const targetWeek = nextWeeks[currentWeekIdx];

    if (normLabel.startsWith('اوليه')) {
      DAY_KEYS.forEach((dk, i) => {
        targetWeek.undergrad[dk] = readNumericCell(row, 3 + i);
      });
      targetWeek.undergrad.projects = readNumericCell(row, 8);
    } else if (normLabel.startsWith('ماجستير')) {
      DAY_KEYS.forEach((dk, i) => {
        targetWeek.masters[dk] = readNumericCell(row, 3 + i);
      });
      targetWeek.masters.projects = readNumericCell(row, 8);
    } else if (normLabel.startsWith('دكتوراه')) {
      DAY_KEYS.forEach((dk, i) => {
        targetWeek.phd[dk] = readNumericCell(row, 3 + i);
      });
      targetWeek.phd.projects = readNumericCell(row, 8);
    } else if (normLabel.startsWith('الاشراف')) {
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

function appendDepartmentSummarySheet(
  wb: ExcelJS.Workbook,
  rows: Array<{
    professor: UserRecord;
    undergradHours: number;
    postgradHours: number;
    deductedHolidays: number;
    totalAmount: number;
    status: AuditStatus;
  }>,
  year: number,
  month: number,
  totalLabel: string,
): ExcelJS.Worksheet {
  const monthLabel = `${ARABIC_MONTHS[month] || month} ${year}`;
  const ws = wb.addWorksheet('كشف القسم المجمع', {
    views: [{ rightToLeft: true, showGridLines: true }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  ws.columns = [
    { width: 6 },
    { width: 28 },
    { width: 16 },
    { width: 18 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 20 },
    { width: 18 },
  ];

  ws.mergeCells('A1:I1');
  const title = ws.getCell('A1');
  title.value = `كشف مستحقات أجور المحاضرات الإضافية للقسم — ${monthLabel}`;
  title.font = makeFont(12, true);
  title.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 24;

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
  ws.getRow(2).height = 22;
  headers.forEach((h, i) => {
    const cell = ws.getCell(2, i + 1);
    cell.value = h;
    cell.font = makeFont(12, true);
    cell.fill = grayFill;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = mediumBox;
  });

  let r = 3;
  rows.forEach((item, idx) => {
    ws.getRow(r).height = 19;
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
      cell.font = makeFont(12, false);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = {
        top: thinSide,
        bottom: thinSide,
        left: c === 1 ? mediumSide : thinSide,
        right: c === 9 ? mediumSide : thinSide,
      };
    }
    r++;
  });

  const lastData = r - 1;
  ws.getRow(r).height = 21;
  ws.mergeCells(r, 1, r, 4);
  ws.getCell(r, 1).value = totalLabel;
  ws.getCell(r, 5).value = lastData >= 3 ? { formula: `SUM(E3:E${lastData})` } : 0;
  ws.getCell(r, 6).value = lastData >= 3 ? { formula: `SUM(F3:F${lastData})` } : 0;
  ws.getCell(r, 7).value = lastData >= 3 ? { formula: `SUM(G3:G${lastData})` } : 0;
  ws.getCell(r, 8).value = lastData >= 3 ? { formula: `SUM(H3:H${lastData})` } : 0;
  ws.getCell(r, 8).numFmt = '#,##0';
  ws.getCell(r, 9).value = `${rows.length} تدريسي`;
  for (let c = 1; c <= 9; c++) {
    const cell = ws.getCell(r, c);
    cell.fill = grayFill;
    cell.font = makeFont(12, true);
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = {
      top: mediumSide,
      bottom: mediumSide,
      left: c === 1 ? mediumSide : thinSide,
      right: c === 9 ? mediumSide : thinSide,
    };
  }

  return ws;
}

export async function exportDepartmentConsolidatedExcel(
  rows: DepartmentExportRow[],
  year: number,
  month: number,
  _settings: SystemSettings,
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  appendDepartmentSummarySheet(
    wb,
    rows,
    year,
    month,
    'المجموع الإجمالي للقسم',
  );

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
 * ينشئ مصنف Excel شاملاً لبيانات التدريسيين المحددين (ورقة ملخص مجمع + ورقة بالقالب الرسمي لكل تدريسي).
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

  const summaryRows = items.map((item) => {
    const calc = calculateMonth(item.sheet, {
      weeklyQuota: item.user.weeklyQuota,
      academicTitle: item.user.academicTitle,
      rates: settings.rates,
      holidays,
      autoDeductHolidays: item.profile?.autoDeductHolidays ?? true,
    });
    return {
      professor: item.user,
      undergradHours: calc.totalPayableUndergrad,
      postgradHours: calc.totalPayablePostgrad,
      deductedHolidays: calc.totalDeductedHolidayDays,
      totalAmount: calc.grandTotal,
      status: item.status,
    };
  });

  appendDepartmentSummarySheet(
    wb,
    summaryRows,
    year,
    month,
    'المجموع الإجمالي للتدريسيين المحددين',
  );

  for (const item of items) {
    appendProfessorSheetToWorkbook(
      wb,
      item.user.fullName,
      item.user,
      item.profile,
      item.sheet,
      holidays,
      settings,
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
