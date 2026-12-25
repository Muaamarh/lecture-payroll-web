import { useState } from 'react';
import {
  CheckCheck,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MessageSquare,
  Printer,
  Send,
} from 'lucide-react';
import {
  calculateMonth,
  createEmptyMonthlySheet,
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
  type ChatMessage,
  type CorrectionNote,
  type HolidayRecord,
  type MonthlySheet,
  type ProfessorProfile,
  type SystemSettings,
  type UserRecord,
} from '../shared/types';
import {
  formatDateTimeArabic,
  formatTimeArabic,
  getAuditStatusMeta,
} from '../utils/format';

interface AccountantPortalProps {
  currentUser: UserRecord;
  professors: UserRecord[];
  profiles: ProfessorProfile[];
  sheets: MonthlySheet[];
  holidays: HolidayRecord[];
  settings: SystemSettings;
  auditStatuses: AuditStatusRecord[];
  correctionNotes: CorrectionNote[];
  messages: ChatMessage[];
  year: number;
  onSetAuditStatus: (professorId: string, month: number, status: AuditStatus, note: string) => void;
  onSendCorrectionNote: (professorId: string, month: number, weekIndex: number, content: string) => void;
  onSendMessage: (professorId: string, content: string) => void;
  onExportProfessorExcel: (prof: UserRecord, sheet: MonthlySheet) => void;
  onPrintPdf: () => void;
}

export function AccountantPortal({
  currentUser,
  professors,
  profiles,
  sheets,
  holidays,
  settings,
  auditStatuses,
  correctionNotes,
  messages,
  year,
  onSetAuditStatus,
  onSendCorrectionNote,
  onSendMessage,
  onExportProfessorExcel,
  onPrintPdf,
}: AccountantPortalProps) {
  const [selectedProfId, setSelectedProfId] = useState(professors[0]?.id ?? '');
  const [selectedMonth, setSelectedMonth] = useState(12);
  const [noteWeek, setNoteWeek] = useState(1);
  const [correctionText, setCorrectionText] = useState('');
  const [chatText, setChatText] = useState('');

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

  const profNotes = correctionNotes
    .filter((n) => n.professorId === professor.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const profMessages = messages
    .filter((m) => m.professorId === professor.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const handleSendNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = correctionText.trim();
    if (!trimmed) return;
    onSendCorrectionNote(professor.id, selectedMonth, noteWeek, trimmed);
    setCorrectionText('');
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    onSendMessage(professor.id, trimmed);
    setChatText('');
  };

  return (
    <div className="space-y-5 animate-rise">
      {/* Portal Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-cairo font-extrabold text-xl sm:text-2xl text-navy">
            بوابة الحسابات والتدقيق المالي
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            استعراض وتدقيق كشوفات التدريسيين وإرسال ملاحظات التصحيح الرسمية.
          </p>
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
      <section className="no-print surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              اختيار التدريسي
            </label>
            <select
              value={professor.id}
              onChange={(e) => setSelectedProfId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-cairo font-bold text-navy"
            >
              {professors.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} — {p.academicTitle}
                </option>
              ))}
            </select>
          </div>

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

          <div className="text-xs text-slate-600 pt-4">
            آخر مزامنة للتدريسي:{' '}
            <strong className="text-navy">
              {formatDateTimeArabic(professor.lastSyncedAt)}
            </strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onExportProfessorExcel(professor, sheet)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald/30 bg-emerald-tint hover:bg-emerald-100 text-emerald-deep px-3.5 py-2 text-xs font-cairo font-bold"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير Excel</span>
          </button>
          <button
            type="button"
            onClick={onPrintPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2 text-xs font-cairo font-bold"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة PDF</span>
          </button>
        </div>
      </section>

      {/* Main Two-Column Audit Grid (mirrors IMG_0277 layout) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Right: Completely Locked Audit Sheet */}
        <section className="xl:col-span-7 surface-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-navy text-white font-cairo font-bold text-lg flex items-center justify-center shrink-0">
                {professor.fullName.charAt(0)}
              </div>
              <div>
                <h2 className="font-cairo font-extrabold text-base text-navy">
                  {professor.fullName}
                </h2>
                <p className="text-xs text-slate-600">
                  {professor.academicTitle} • {professor.college} / {professor.department} • النصاب:{' '}
                  <span className="tabular-nums font-semibold">{professor.weeklyQuota} س</span>
                </p>
              </div>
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

          {/* Audit Status Buttons (allowed for ACCOUNTANT) */}
          <div className="no-print pt-2 border-t border-slate-200 space-y-2">
            <p className="text-xs font-cairo font-bold text-slate-700">
              تحديث حالة التدقيق المالي للشهر:
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { status: 'PENDING_REVIEW', label: 'قيد المراجعة' },
                  { status: 'CORRECTION_REQUIRED', label: 'مطلوب تعديل' },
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
                    className={`rounded-xl px-4 py-2 text-xs font-cairo font-bold border transition disabled:opacity-50 disabled:cursor-not-allowed ${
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
                disabled={lockState.locked}
                value={correctionText}
                onChange={(e) => setCorrectionText(e.target.value)}
                placeholder={
                  lockState.locked
                    ? 'تم قفل إرسال التعديلات من قبل رئيس القسم.'
                    : 'مثال: يرجى مراجعة عطلة يوم الخميس في الأسبوع الرابع وتأكيد ساعات التعويض.'
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm resize-none focus:border-navy disabled:bg-slate-100"
              />

              <button
                type="submit"
                disabled={lockState.locked}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy hover:bg-navy-deep text-white py-2.5 text-sm font-cairo font-bold transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                <span>إرسال للتعديل (تبليغ للتدريسي)</span>
              </button>
            </form>

            {/* Delivery Tracker for sent notes */}
            {profNotes.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2 max-h-48 overflow-y-auto">
                <p className="text-[11px] font-cairo font-bold text-slate-500">
                  تتبع حالة وصول التبليغات:
                </p>
                {profNotes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs space-y-1.5"
                  >
                    <p className="text-slate-800 leading-relaxed">{n.content}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-500">
                        {ARABIC_MONTHS[n.month]} • الأسبوع {WEEK_ORDINALS[n.weekIndex - 1]}
                      </span>
                      {n.status === 'RESOLVED' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-deep font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تم التصحيح</span>
                        </span>
                      ) : n.deliveredAt ? (
                        <span className="inline-flex items-center gap-1 text-navy font-semibold">
                          <CheckCheck className="w-3.5 h-3.5 text-emerald" />
                          <span>وصلت للتدريسي ({formatTimeArabic(n.deliveredAt)})</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-deep font-semibold">
                          <Clock className="w-3.5 h-3.5" />
                          <span>بانتظار مزامنة التدريسي</span>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Chat Thread */}
          <div className="surface-card flex flex-col h-[340px] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-navy" />
              <h2 className="font-cairo font-bold text-sm text-navy">
                المحادثة مع {professor.fullName}
              </h2>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-canvas/60">
              {profMessages.length === 0 ? (
                <p className="text-center text-xs text-slate-500 mt-8">
                  لا توجد رسائل بعد مع هذا التدريسي.
                </p>
              ) : (
                profMessages.map((msg) => {
                  const isMine = msg.senderId === currentUser.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed border ${
                          isMine
                            ? 'bg-navy-tint text-navy border-navy/20 rounded-tr-sm'
                            : 'bg-white text-slate-800 border-slate-200 rounded-tl-sm'
                        }`}
                      >
                        <p className="font-cairo font-bold text-[10px] mb-0.5 opacity-80">
                          {msg.senderName}
                        </p>
                        <p>{msg.content}</p>
                      </div>
                      <span className="text-[10px] text-slate-500 mt-0.5 px-1">
                        {formatTimeArabic(msg.createdAt)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleSendChat}
              className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-2"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="اكتب رسالة للمحادثة..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-navy"
              />
              <button
                type="submit"
                className="rounded-xl bg-navy hover:bg-navy-deep text-white px-3.5 py-1.5 text-xs font-cairo font-bold"
              >
                إرسال
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
