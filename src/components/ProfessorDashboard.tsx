import { useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarOff,
  Clock,
  CloudUpload,
  FileSpreadsheet,
  FolderDown,
  GraduationCap,
  Printer,
  Upload,
  Wallet,
} from 'lucide-react';
import { calculateMonth, formatIQD } from '../shared/calculator';
import {
  ARABIC_MONTHS,
  WEEK_ORDINALS,
  type AuditStatusRecord,
  type CorrectionNote,
  type HolidayRecord,
  type MonthlySheet,
  type ProfessorProfile,
  type SystemSettings,
  type UserRecord,
} from '../shared/types';
import { formatDateTimeArabic, getAuditStatusMeta } from '../utils/format';

interface ProfessorDashboardProps {
  professor: UserRecord;
  profile: ProfessorProfile | undefined;
  sheet: MonthlySheet;
  holidays: HolidayRecord[];
  settings: SystemSettings;
  auditStatus: AuditStatusRecord | undefined;
  openNotes: CorrectionNote[];
  selectedMonth: number;
  onMonthChange: (month: number) => void;
  onJumpToCorrection: (month: number, weekIndex: number) => void;
  onExportExcel: () => void;
  onImportExcelFile: (file: File) => void;
  onBackupToDrive: () => void;
  onRestoreFromDrive: () => void;
  onPrintPdf: () => void;
  onGoToSheet: () => void;
}

export function ProfessorDashboard({
  professor,
  profile,
  sheet,
  holidays,
  settings,
  auditStatus,
  openNotes,
  selectedMonth,
  onMonthChange,
  onJumpToCorrection,
  onExportExcel,
  onImportExcelFile,
  onBackupToDrive,
  onRestoreFromDrive,
  onPrintPdf,
  onGoToSheet,
}: ProfessorDashboardProps) {
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const calc = calculateMonth(sheet, {
    weeklyQuota: professor.weeklyQuota,
    academicTitle: professor.academicTitle,
    rates: settings.rates,
    holidays,
    autoDeductHolidays: profile?.autoDeductHolidays ?? true,
  });

  const statusMeta = getAuditStatusMeta(auditStatus?.status ?? 'PENDING_REVIEW');
  const maxBar = Math.max(
    1,
    ...calc.weeks.map((w) => Math.max(w.undergradAmount, w.postgradAmount)),
  );

  const monthTitle = `${ARABIC_MONTHS[selectedMonth]} ${sheet.year}`;

  // Summarize actual teaching subjects from schedule
  const scheduleRows = profile?.schedule ?? [];
  const undergradRate = settings.rates[professor.academicTitle].undergrad;
  const postgradRate = settings.rates[professor.academicTitle].postgrad;

  return (
    <div className="space-y-5 animate-rise">
      {/* Prominent Correction Note Alert */}
      {openNotes.length > 0 && (
        <section
          role="alert"
          className="rounded-card bg-danger-tint border border-danger/30 px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-danger/10 text-danger-deep flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-cairo font-bold text-sm text-danger-deep">
                تبليغ تعديل رسمي ({openNotes.length}) — {ARABIC_MONTHS[openNotes[0].month]}{' '}
                / الأسبوع {WEEK_ORDINALS[openNotes[0].weekIndex - 1] || openNotes[0].weekIndex}
              </h2>
              <p className="text-sm text-slate-800 mt-0.5 leading-relaxed">
                {openNotes[0].content}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onJumpToCorrection(openNotes[0].month, openNotes[0].weekIndex)
            }
            className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-danger hover:bg-danger-deep text-white px-4 py-2 text-xs font-cairo font-bold transition"
          >
            <span>الانتقال المباشر للتعديل</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* Professor Identity Bar (mirrors IMG_0273 top card) */}
      <section className="surface-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-navy text-white font-cairo font-extrabold text-xl flex items-center justify-center shrink-0">
            {professor.fullName.charAt(0)}
          </div>
          <div className="min-w-0">
            <h1 className="font-cairo font-extrabold text-lg sm:text-xl text-navy truncate">
              {professor.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              {professor.academicTitle} / {professor.position} — النصاب الأسبوعي:{' '}
              <span className="font-semibold text-navy tabular-nums">
                {professor.weeklyQuota} ساعات
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-navy-tint text-navy">
                {professor.department}
              </span>
              <span className="text-[11px] text-slate-500">
                آخر مزامنة: {formatDateTimeArabic(professor.lastSyncedAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="اختيار الشهر"
            value={selectedMonth}
            onChange={(e) => onMonthChange(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-cairo font-semibold text-navy focus:border-navy"
          >
            {Object.entries(ARABIC_MONTHS).map(([num, name]) => (
              <option key={num} value={num}>
                {name} {sheet.year}
              </option>
            ))}
          </select>

          <span
            className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-cairo font-bold ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
          >
            حالة الشهر: {statusMeta.label}
          </span>
        </div>
      </section>

      {/* 4 KPI Cards (3 white + 1 emerald net payable with Tafqeet) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="surface-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-cairo font-bold text-slate-700">
              الساعات الأولية الإضافية
            </span>
            <span className="w-9 h-9 rounded-xl bg-navy-tint text-navy flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-3xl font-cairo font-extrabold text-navy tabular-nums">
              {calc.totalPayableUndergrad}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              ساعة بكالوريوس ({formatIQD(undergradRate)} د.ع / ساعة)
            </p>
          </div>
        </div>

        <div className="surface-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-cairo font-bold text-slate-700">
              الساعات العليا الإضافية
            </span>
            <span className="w-9 h-9 rounded-xl bg-navy-tint text-navy flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-3xl font-cairo font-extrabold text-navy tabular-nums">
              {calc.totalPayablePostgrad}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              ساعة ماجستير ودكتوراه ({formatIQD(postgradRate)} د.ع / ساعة)
            </p>
          </div>
        </div>

        <div className="surface-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-cairo font-bold text-slate-700">
              أيام العطل المخصومة
            </span>
            <span className="w-9 h-9 rounded-xl bg-amber-tint text-amber-deep flex items-center justify-center">
              <CalendarOff className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-3xl font-cairo font-extrabold text-slate-900 tabular-nums">
              {calc.totalDeductedHolidayDays}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              أيام مستثناة تلقائياً من المستحقات
            </p>
          </div>
        </div>

        <div className="rounded-card bg-emerald text-white p-5 flex flex-col justify-between gap-2 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-cairo font-bold text-white/95">
              المبلغ الكلي المستحق
            </span>
            <span className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-3xl font-cairo font-extrabold text-white tabular-nums">
              {formatIQD(calc.grandTotal)}{' '}
              <span className="text-base font-bold">د.ع</span>
            </p>
            <p className="text-[11px] text-white/90 mt-1.5 leading-snug">
              {calc.tafqeet}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Grid: Chart + Exports & Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Weekly Earnings Chart */}
        <section className="xl:col-span-8 surface-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-cairo font-bold text-base text-navy">
              مخطط المستحقات الأسبوعية — {monthTitle}
            </h2>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-navy inline-block" />
                <span>أجور أولية</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-emerald inline-block" />
                <span>أجور عليا</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2 sm:gap-4 items-end h-60 sm:h-64 pt-8 pb-2 border-b border-slate-200 px-1 sm:px-3">
            {calc.weeks.map((w, idx) => {
              const ugPct = Math.round((w.undergradAmount / maxBar) * 100);
              const pgPct = Math.round((w.postgradAmount / maxBar) * 100);
              return (
                <div
                  key={w.weekIndex}
                  className="flex flex-col items-center justify-end h-full gap-2"
                >
                  <div className="w-full h-full flex items-end justify-center gap-1.5 sm:gap-2.5">
                    {/* Undergrad bar */}
                    <div className="flex flex-col items-center justify-end h-full flex-1 max-w-[36px]">
                      {w.undergradAmount > 0 && (
                        <span className="text-[10px] font-semibold text-navy tabular-nums mb-1 hidden sm:block">
                          {formatIQD(w.undergradAmount)}
                        </span>
                      )}
                      <div
                        className="w-full rounded-t-md bg-navy transition-all duration-300"
                        style={{
                          height:
                            w.undergradAmount > 0
                              ? `${Math.max(8, ugPct)}%`
                              : '3px',
                          opacity: w.undergradAmount > 0 ? 1 : 0.18,
                        }}
                        title={`الأسبوع ${WEEK_ORDINALS[idx]} أولية: ${formatIQD(w.undergradAmount)} د.ع`}
                      />
                    </div>
                    {/* Postgrad bar */}
                    <div className="flex flex-col items-center justify-end h-full flex-1 max-w-[36px]">
                      {w.postgradAmount > 0 && (
                        <span className="text-[10px] font-semibold text-emerald-deep tabular-nums mb-1 hidden sm:block">
                          {formatIQD(w.postgradAmount)}
                        </span>
                      )}
                      <div
                        className="w-full rounded-t-md bg-emerald transition-all duration-300"
                        style={{
                          height:
                            w.postgradAmount > 0
                              ? `${Math.max(8, pgPct)}%`
                              : '3px',
                          opacity: w.postgradAmount > 0 ? 1 : 0.18,
                        }}
                        title={`الأسبوع ${WEEK_ORDINALS[idx]} عليا: ${formatIQD(w.postgradAmount)} د.ع`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-5 gap-2 sm:gap-4 pt-2.5 px-1 sm:px-3 text-center">
            {calc.weeks.map((w, idx) => (
              <div key={w.weekIndex}>
                <p className="text-xs font-cairo font-bold text-slate-700">
                  الأسبوع {idx + 1}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {formatIQD(w.totalAmount)} د.ع
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Left Side: Quick Exports + Hours Summary */}
        <div className="xl:col-span-4 space-y-5">
          <section className="surface-card p-5 space-y-2.5">
            <h2 className="font-cairo font-bold text-base text-navy">
              إجراءات التصدير والاستيراد
            </h2>
            <button
              type="button"
              onClick={onExportExcel}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-emerald/30 bg-emerald-tint hover:bg-emerald-100 text-emerald-deep py-2.5 px-4 text-sm font-cairo font-bold transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>تصدير إكسل رسمي (.xlsx)</span>
            </button>
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportExcelFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => excelInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 py-2.5 px-4 text-sm font-cairo font-semibold transition"
            >
              <Upload className="w-4 h-4 text-navy" />
              <span>استيراد ملف إكسل (.xlsx)</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onBackupToDrive}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-navy/20 bg-navy-tint hover:bg-blue-100 text-navy py-2 px-2.5 text-xs font-cairo font-bold transition"
              >
                <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                <span>نسخ لـ Drive</span>
              </button>
              <button
                type="button"
                onClick={onRestoreFromDrive}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 py-2 px-2.5 text-xs font-cairo font-bold transition"
              >
                <FolderDown className="w-3.5 h-3.5 shrink-0" />
                <span>استيراد من Drive</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onPrintPdf}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-danger/25 bg-danger-tint hover:bg-red-100 text-danger-deep py-2.5 px-4 text-sm font-cairo font-bold transition"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة / تصدير PDF (A4)</span>
            </button>
            <button
              type="button"
              onClick={onGoToSheet}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-navy hover:bg-navy-deep text-white py-2.5 px-4 text-sm font-cairo font-bold transition"
            >
              <span>فتح استمارة {ARABIC_MONTHS[selectedMonth]}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </section>

          <section className="surface-card p-5">
            <h2 className="font-cairo font-bold text-base text-navy mb-3">
              تفاصيل ساعات التدريس ({monthTitle})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 text-right font-semibold">الفئة</th>
                    <th className="py-2 text-center font-semibold">الساعات</th>
                    <th className="py-2 text-left font-semibold">المستحق</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 text-slate-800">دراسات أولية إضافية</td>
                    <td className="py-2.5 text-center tabular-nums font-semibold">
                      {calc.totalPayableUndergrad} ساعة
                    </td>
                    <td className="py-2.5 text-left tabular-nums font-semibold text-navy">
                      {formatIQD(calc.totalUndergradAmount)} د.ع
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-slate-800">دراسات عليا (×2)</td>
                    <td className="py-2.5 text-center tabular-nums font-semibold">
                      {calc.totalPayablePostgrad} ساعة
                    </td>
                    <td className="py-2.5 text-left tabular-nums font-semibold text-navy">
                      {formatIQD(calc.totalPostgradAmount)} د.ع
                    </td>
                  </tr>
                  <tr className="bg-emerald-tint/60">
                    <td className="py-2.5 px-2 font-cairo font-bold text-emerald-deep">
                      المجموع
                    </td>
                    <td className="py-2.5 text-center tabular-nums font-bold text-emerald-deep">
                      {calc.totalPayableUndergrad + calc.totalPayablePostgrad} ساعة
                    </td>
                    <td className="py-2.5 px-2 text-left tabular-nums font-extrabold text-emerald-deep">
                      {formatIQD(calc.grandTotal)} د.ع
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            {scheduleRows.length > 0 && (
              <p className="text-[11px] text-slate-500 mt-3">
                المواد المسجلة في الجدول الأسبوعي:{' '}
                {scheduleRows.map((s) => s.subject).join(' • ')}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
