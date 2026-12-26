import { useEffect, useState } from 'react';
import {
  Clock,
  FileSpreadsheet,
  Send,
} from 'lucide-react';
import {
  calculateMonth,
  createEmptyMonthlySheet,
  evaluateMonthlySheetLock,
  formatDateArabicShort,
  formatIQD,
  formatSheetId,
  isFinancialAuditLocked,
} from '../shared/calculator';
import {
  ARABIC_MONTHS,
  WEEK_ORDINALS,
  type AuditStatus,
  type AuditStatusRecord,
  type CorrectionNote,
  type HolidayRecord,
  type MonthlySheet,
  type ProfessorProfile,
  type SystemSettings,
  type UserRecord,
} from '../shared/types';
import { getAuditStatusMeta } from '../utils/format';
import { CorrectionNotesLog } from './CorrectionNotesLog';

interface AccountantPortalProps {
  professors: UserRecord[];
  profiles: ProfessorProfile[];
  sheets: MonthlySheet[];
  holidays: HolidayRecord[];
  settings: SystemSettings;
  auditStatuses: AuditStatusRecord[];
  correctionNotes: CorrectionNote[];
  year: number;
  onSetAuditStatus: (professorId: string, month: number, status: AuditStatus, note: string) => void;
  onSendCorrectionNote: (professorId: string, month: number, weekIndex: number, content: string) => void;
  onUpdateCorrectionNote: (note: CorrectionNote, newContent: string) => void;
  onDeleteCorrectionNote: (note: CorrectionNote) => void;
  onExportProfessorExcel: (prof: UserRecord, sheet: MonthlySheet) => void;
}

export function AccountantPortal({
  professors,
  profiles,
  sheets,
  holidays,
  settings,
  auditStatuses,
  correctionNotes,
  year,
  onSetAuditStatus,
  onSendCorrectionNote,
  onUpdateCorrectionNote,
  onDeleteCorrectionNote,
  onExportProfessorExcel,
}: AccountantPortalProps) {
  const [selectedProfId, setSelectedProfId] = useState(professors[0]?.id ?? '');
  const [selectedMonth, setSelectedMonth] = useState(12);
  const [noteWeek, setNoteWeek] = useState(1);
  const [correctionText, setCorrectionText] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const professor =
    professors.find((p) => p.id === selectedProfId) ?? professors[0];

  if (!professor) {
    return (
      <div className="surface-card p-10 text-center text-sm text-slate-500">
        لا يوجد تدريسيون مسجلون لعرض كشوفاتهم.
      </div>
    );
  }

  const profile = profiles.find((p) => p.userId === professor.id);
  const sheetId = formatSheetId(professor.id, year, selectedMonth);
  const sheet =
    sheets.find((s) => s.id === sheetId) ??
    createEmptyMonthlySheet(professor.id, year, selectedMonth);

  const calc = calculateMonth(sheet, {
    weeklyQuota: professor.weeklyQuota,
    academicTitle: professor.academicTitle,
    rates: settings.rates,
    holidays,
    autoDeductHolidays: profile?.autoDeductHolidays ?? true,
  });

  const auditRecord = auditStatuses.find((a) => a.id === sheetId);
  const currentStatus = auditRecord?.status ?? 'PENDING_REVIEW';
  const statusMeta = getAuditStatusMeta(currentStatus);
  const lockState = isFinancialAuditLocked(settings);
  const sheetLock = evaluateMonthlySheetLock(sheet, auditRecord, nowMs);

  const handleSendNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = correctionText.trim();
    if (!trimmed) return;
    onSendCorrectionNote(professor.id, selectedMonth, noteWeek, trimmed);
    setCorrectionText('');
  };

  return (
    <div className="space-y-5 animate-rise">
      {/* Portal Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-cairo font-extrabold text-xl sm:text-2xl text-navy">
            بوابة الحسابات والتدقيق المالي
          </h1>
        </div>

        {lockState.locked ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-danger-tint border border-danger/30 px-4 py-2 text-xs font-cairo font-bold text-danger-deep shrink-0">
            <span>
              {lockState.reason === 'timer'
                ? 'البوابة مقفلة تلقائياً لانتهاء المهلة الشهرية'
                : 'البوابة مقفلة حالياً من قبل رئيس القسم'}
            </span>
          </span>
        ) : lockState.remainingDays !== null ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-tint border border-amber/30 px-4 py-2 text-xs font-cairo font-bold text-amber-deep shrink-0">
            <Clock className="w-4 h-4" />
            <span>متبقي {lockState.remainingDays} يوم قبل الإقفال التلقائي</span>
          </span>
        ) : null}
      </div>

      {/* Filters Bar */}
      <section className="no-print surface-card p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3 w-full">
          <div className="min-w-[200px] flex-1 sm:flex-initial">
            <label className="block text-[11px] text-slate-500 mb-1">
              اختيار التدريسي
            </label>
            <select
              value={professor.id}
              onChange={(e) => setSelectedProfId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-cairo font-bold text-navy"
            >
              {professors.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} — {p.academicTitle}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                الشهر
              </label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-cairo font-bold text-navy"
              >
                {Object.entries(ARABIC_MONTHS).map(([num, label]) => (
                  <option key={num} value={num}>
                    {label} {year}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={!sheetLock.visibleToAccountant}
              onClick={() => onExportProfessorExcel(professor, sheet)}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-emerald/30 bg-emerald-tint hover:bg-emerald-100 text-emerald-deep px-3.5 py-2.5 text-xs font-cairo font-bold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>تصدير Excel</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Two-Column Audit Grid (mirrors IMG_0277 layout) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Right: Completely Locked Audit Sheet */}
        {!sheetLock.visibleToAccountant ? (
          <section className="xl:col-span-7 surface-card p-8 text-center flex flex-col items-center justify-center gap-3 min-h-[280px]">
            <div className="w-12 h-12 rounded-2xl bg-navy-tint text-navy flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
            <h2 className="font-cairo font-extrabold text-base text-navy">
              لم تصل استمارة هذا الشهر للتدقيق بعد
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md leading-relaxed">
              لم يكتمل اعتماد وإرسال استمارة {professor.fullName} لشهر{' '}
              {ARABIC_MONTHS[selectedMonth]} {year} بعد، وستظهر هنا تلقائياً فور
              انتهاء مهلة المراجعة ووصولها.
            </p>
          </section>
        ) : (
        <section className="xl:col-span-7 surface-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-cairo font-extrabold text-base text-navy">
                {professor.fullName}
              </h2>
              <p className="text-xs text-slate-600">
                {professor.academicTitle} • {professor.college} / {professor.department} • النصاب:{' '}
                <span className="tabular-nums font-semibold">{professor.weeklyQuota} س</span>
              </p>
            </div>

            <div className="rounded-xl bg-emerald-tint border border-emerald/25 px-4 py-2.5 text-center sm:text-left shrink-0">
              <p className="text-[11px] font-cairo font-bold text-emerald-deep">
                إجمالي المستحقات:
              </p>
              <p className="text-2xl font-cairo font-extrabold text-emerald-deep tabular-nums">
                {formatIQD(calc.grandTotal)} د.ع
              </p>
            </div>
          </div>

          {/* Read-Only Locked Table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs">
                  <th className="py-2.5 px-3 text-right font-cairo font-bold">الأسبوع</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">الفترة</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">أولية</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">عليا</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">عطل مخصومة</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">الأجور المستحقة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {calc.weeks.map((w, idx) => (
                  <tr key={w.weekIndex} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-cairo font-bold text-slate-800">
                      الأسبوع {WEEK_ORDINALS[idx] || w.weekIndex}
                      {w.promotionNote && (
                        <div className="text-[10px] font-normal text-amber-deep">
                          {w.promotionNote}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-2 text-center text-[11px] text-slate-600 tabular-nums">
                      {formatDateArabicShort(sheet.weeks[idx].startDate)} -{' '}
                      {formatDateArabicShort(sheet.weeks[idx].endDate)}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums font-semibold">
                      {w.payableUndergrad} ساعة
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums font-semibold">
                      {w.payablePostgrad} ساعة
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-slate-600">
                      {w.deductedHolidayDays} يوم
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums font-cairo font-bold text-navy">
                      {formatIQD(w.totalAmount)} د.ع
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Net Total + Tafqeet */}
          <div className="rounded-xl bg-emerald-tint border border-emerald/25 px-4 py-3 text-xs sm:text-sm font-cairo font-bold text-emerald-deep flex flex-wrap items-center justify-between gap-2">
            <span>
              المجموع الكلي المستحق: {formatIQD(calc.grandTotal)} د.ع ({calc.tafqeet})
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-white border border-emerald/30">
              {statusMeta.label}
            </span>
          </div>

          {/* Audit Status Buttons — single horizontal swipeable row */}
          <div className="no-print pt-2 border-t border-slate-200 space-y-2">
            <p className="text-xs font-cairo font-bold text-slate-700">
              تحديث حالة التدقيق المالي للشهر:
            </p>
            <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1">
              {(
                [
                  { status: 'PENDING_REVIEW', label: 'قيد المراجعة' },
                  { status: 'CORRECTION_REQUIRED', label: 'مطلوب تعديل (فتح للتدريسي)' },
                  { status: 'APPROVED', label: 'تم التدقيق والاعتماد' },
                ] as const
              ).map((item) => {
                const active = currentStatus === item.status;
                return (
                  <button
                    key={item.status}
                    type="button"
                    disabled={lockState.locked}
                    onClick={() =>
                      onSetAuditStatus(professor.id, selectedMonth, item.status, item.label)
                    }
                    className={`shrink-0 rounded-xl px-4 py-2 text-xs font-cairo font-bold border transition disabled:opacity-50 disabled:cursor-not-allowed ${
                      active
                        ? item.status === 'APPROVED'
                          ? 'bg-emerald text-white border-emerald'
                          : item.status === 'CORRECTION_REQUIRED'
                            ? 'bg-danger text-white border-danger'
                            : 'bg-amber text-slate-900 border-amber'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {/* Left: Chat & Official Correction Note Composer */}
        <section className="no-print xl:col-span-5 space-y-4">
          {/* Official Correction Note Composer */}
          <div className="surface-card p-5 space-y-3">
            <h2 className="font-cairo font-bold text-sm text-navy">
              إرسال ملاحظة تعديل رسمية للتدريسي
            </h2>

            <form onSubmit={handleSendNote} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700">
                  الشهر: {ARABIC_MONTHS[selectedMonth]}
                </div>
                <select
                  aria-label="الأسبوع المطلوب تعديله"
                  value={noteWeek}
                  onChange={(e) => setNoteWeek(Number(e.target.value))}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-cairo font-bold text-navy"
                >
                  {[1, 2, 3, 4, 5].map((w) => (
                    <option key={w} value={w}>
                      الأسبوع {WEEK_ORDINALS[w - 1]}
                    </option>
                  ))}
                </select>
              </div>

              <textarea
                rows={3}
                disabled={lockState.locked || !sheetLock.visibleToAccountant}
                value={correctionText}
                onChange={(e) => setCorrectionText(e.target.value)}
                placeholder={
                  lockState.locked
                    ? 'تم قفل إرسال التعديلات من قبل رئيس القسم.'
                    : !sheetLock.visibleToAccountant
                      ? 'بانتظار وصول الاستمارة من التدريسي.'
                      : 'مثال: يرجى مراجعة عطلة يوم الخميس في الأسبوع الرابع وتأكيد ساعات التعويض.'
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm resize-none focus:border-navy disabled:bg-slate-100"
              />

              <button
                type="submit"
                disabled={lockState.locked || !sheetLock.visibleToAccountant}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy hover:bg-navy-deep text-white py-2.5 text-sm font-cairo font-bold transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                <span>إرسال للتعديل (تبليغ للتدريسي)</span>
              </button>
            </form>
          </div>

          {/* Expandable Correction Notes Log (with 15-min edit/delete) */}
          <CorrectionNotesLog
            notes={correctionNotes}
            professors={professors}
            disabled={lockState.locked}
            onUpdateNote={onUpdateCorrectionNote}
            onDeleteNote={onDeleteCorrectionNote}
          />
        </section>
      </div>
    </div>
  );
}
