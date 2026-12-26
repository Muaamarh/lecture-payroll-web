import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Edit3,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  Save,
  Send,
  Unlock,
} from 'lucide-react';
import {
  calculateMonth,
  evaluateMonthlySheetLock,
  formatDateArabicShort,
  formatIQD,
  HOLIDAY_LABELS,
} from '../shared/calculator';
import {
  ACADEMIC_TITLES,
  ARABIC_MONTHS,
  DAY_KEYS,
  DAY_LABELS,
  TIME_SLOTS,
  WEEK_ORDINALS,
  type AcademicTitle,
  type AuditStatusRecord,
  type DayKey,
  type HolidayRecord,
  type MonthlySheet,
  type ProfessorProfile,
  type SystemSettings,
  type UserRecord,
  type WeekSheet,
} from '../shared/types';
import { getAuditStatusMeta, getHolidayBadgeStyle } from '../utils/format';

interface MonthlySheetViewProps {
  professor: UserRecord;
  profile: ProfessorProfile | undefined;
  sheet: MonthlySheet;
  holidays: HolidayRecord[];
  settings: SystemSettings;
  auditStatus: AuditStatusRecord | undefined;
  selectedMonth: number;
  highlightWeek?: number | null;
  onMonthChange: (month: number) => void;
  onUpdateSheet: (next: MonthlySheet) => void;
  onUpdateProfessorMeta: (patch: Partial<UserRecord>) => void;
  onToggleAutoDeductHolidays: (enabled: boolean) => void;
  onSaveAndLock: () => void;
  onUnlockForEdit: () => void;
  onSubmitForAudit: () => void;
  onWithdrawSubmission: () => void;
  onExportExcel: () => void;
}

export function MonthlySheetView({
  professor,
  profile,
  sheet,
  holidays,
  settings,
  auditStatus,
  selectedMonth,
  highlightWeek,
  onMonthChange,
  onUpdateSheet,
  onUpdateProfessorMeta,
  onToggleAutoDeductHolidays,
  onSaveAndLock,
  onUnlockForEdit,
  onSubmitForAudit,
  onWithdrawSubmission,
  onExportExcel,
}: MonthlySheetViewProps) {
  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(() =>
    highlightWeek && highlightWeek >= 1 && highlightWeek <= 5 ? highlightWeek : 1,
  );
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [showAttachments, setShowAttachments] = useState(false);
  const [expandedPromoWeeks, setExpandedPromoWeeks] = useState<Record<number, boolean>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const autoDeduct = profile?.autoDeductHolidays ?? true;

  useEffect(() => {
    if (!sheet.submittedAt) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sheet.submittedAt]);

  const lockEval = evaluateMonthlySheetLock(sheet, auditStatus, nowMs);
  const isLocked = lockEval.isInputLocked;
  const totalGraceSec = Math.ceil(lockEval.graceRemainingMs / 1000);
  const graceMins = String(Math.floor(totalGraceSec / 60)).padStart(2, '0');
  const graceSecs = String(totalGraceSec % 60).padStart(2, '0');

  useEffect(() => {
    if (isLocked) setShowProfileEdit(false);
  }, [isLocked]);

  const calc = calculateMonth(sheet, {
    weeklyQuota: professor.weeklyQuota,
    academicTitle: professor.academicTitle,
    rates: settings.rates,
    holidays,
    autoDeductHolidays: autoDeduct,
  });

  const baseRate = settings.rates[professor.academicTitle];
  const statusMeta = getAuditStatusMeta(auditStatus?.status ?? 'PENDING_REVIEW');

  useEffect(() => {
    if (highlightWeek && highlightWeek >= 1 && highlightWeek <= 5) {
      setSelectedWeekIndex(highlightWeek);
      const timer = setTimeout(() => {
        document
          .getElementById('active-week-card')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [highlightWeek, selectedMonth]);

  const activeIdx = Math.max(0, Math.min(sheet.weeks.length - 1, selectedWeekIndex - 1));
  const activeWeek = sheet.weeks[activeIdx];
  const activeCalc = calc.weeks[activeIdx];
  const isHighlighted = highlightWeek === activeWeek.weekIndex;
  const promoOpen =
    expandedPromoWeeks[activeWeek.weekIndex] ?? Boolean(activeWeek.promotionOverride?.enabled);

  const updateWeek = (weekIdx: number, updater: (w: WeekSheet) => WeekSheet) => {
    if (isLocked) return;
    const nextWeeks = sheet.weeks.map((w, i) => (i === weekIdx ? updater(w) : w));
    onUpdateSheet({ ...sheet, weeks: nextWeeks });
  };

  const handleHourChange = (
    weekIdx: number,
    row: 'undergrad' | 'masters' | 'phd',
    field: DayKey | 'projects',
    rawValue: string,
  ) => {
    const num = Math.max(0, Number(rawValue) || 0);
    updateWeek(weekIdx, (w) => ({
      ...w,
      [row]: {
        ...w[row],
        [field]: num,
      },
    }));
  };

  const handleSupervisionChange = (
    weekIdx: number,
    field: 'educational' | 'committees' | 'other',
    rawValue: string,
  ) => {
    const num = Math.max(0, Number(rawValue) || 0);
    updateWeek(weekIdx, (w) => ({
      ...w,
      supervision: {
        ...w.supervision,
        [field]: num,
      },
    }));
  };

  const ugStudents = (profile?.supervisionStudents || []).filter((s) => s.level === 'UNDERGRAD');
  const msStudents = (profile?.supervisionStudents || []).filter((s) => s.level === 'MASTERS');
  const phStudents = (profile?.supervisionStudents || []).filter((s) => s.level === 'PHD');
  const maxStudents = Math.max(1, ugStudents.length, msStudents.length, phStudents.length);

  return (
    <div className="space-y-4 sm:space-y-5 animate-rise">
      {/* Official Print Header */}
      <div className="print-only text-center border-b-2 border-navy pb-3 mb-4">
        <p className="font-cairo font-bold text-base">
          {professor.university} — {professor.college} — {professor.department}
        </p>
        <h1 className="font-cairo font-extrabold text-xl mt-1">
          استمارة احتساب أجور المحاضرات الإضافية
        </h1>
        <p className="font-cairo font-bold text-base mt-0.5">
          {ARABIC_MONTHS[selectedMonth]} {sheet.year}
        </p>
      </div>

      {/* Top Header & Dual Picker Row */}
      <div className="no-print space-y-3">
        <div className="flex items-center justify-between gap-2.5">
          <h1 className="font-cairo font-extrabold text-lg sm:text-2xl text-navy leading-snug">
            استمارة احتساب أجور المحاضرات الإضافية
          </h1>
          <button
            type="button"
            onClick={onExportExcel}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-emerald/30 bg-emerald-tint hover:bg-emerald-100 text-emerald-deep px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-cairo font-bold transition whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>تصدير Excel</span>
          </button>
        </div>

        {/* Side-by-side Pickers: Week on RIGHT, Month on LEFT (RTL) */}
        <div className="grid grid-cols-2 gap-2.5">
          <select
            aria-label="اختيار الأسبوع"
            value={selectedWeekIndex}
            onChange={(e) => setSelectedWeekIndex(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-cairo font-bold text-navy focus:border-navy shadow-sm"
          >
            {sheet.weeks.map((w, idx) => (
              <option key={w.weekIndex} value={w.weekIndex}>
                الأسبوع {WEEK_ORDINALS[idx] || w.weekIndex}
              </option>
            ))}
          </select>

          <select
            aria-label="اختيار الشهر"
            value={selectedMonth}
            onChange={(e) => onMonthChange(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-cairo font-bold text-navy focus:border-navy shadow-sm"
          >
            {Object.entries(ARABIC_MONTHS).map(([num, name]) => (
              <option key={num} value={num}>
                {name} {sheet.year}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Compact Professor Metadata Card */}
      <section className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <h2 className="font-cairo font-extrabold text-base sm:text-lg text-navy truncate">
              {professor.fullName}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs font-cairo">
              <span className="rounded-full bg-navy-tint text-navy border border-navy/10 px-2.5 py-0.5 font-bold">
                {professor.academicTitle}
              </span>
              <span className="rounded-full bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-0.5 tabular-nums">
                النصاب: {professor.weeklyQuota} س
              </span>
              <span className="rounded-full bg-emerald-tint text-emerald-deep border border-emerald/20 px-2.5 py-0.5 tabular-nums">
                الأجر: {formatIQD(baseRate.undergrad)} / {formatIQD(baseRate.postgrad)} د.ع
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={isLocked}
            onClick={() => setShowProfileEdit((v) => !v)}
            className="no-print shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-cairo font-bold text-navy transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>تعديل البيانات</span>
            {showProfileEdit ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Always-visible single-line holiday auto-deduct switch */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 bg-slate-50">
          <span className="text-xs sm:text-sm font-cairo font-bold text-slate-700">
            خصم العطل تلقائياً
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={autoDeduct}
            disabled={isLocked}
            onClick={() => onToggleAutoDeductHolidays(!autoDeduct)}
            className={`no-print relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 disabled:cursor-not-allowed ${
              autoDeduct ? 'bg-emerald' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                autoDeduct ? '-translate-x-6' : '-translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Expandable Edit Panel */}
        {showProfileEdit && (
          <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                اسم التدريسي
              </label>
              <input
                type="text"
                disabled={isLocked}
                value={professor.fullName}
                onChange={(e) => onUpdateProfessorMeta({ fullName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-cairo font-bold text-navy focus:border-navy disabled:opacity-60 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                اللقب العلمي
              </label>
              <select
                disabled={isLocked}
                value={professor.academicTitle}
                onChange={(e) =>
                  onUpdateProfessorMeta({
                    academicTitle: e.target.value as AcademicTitle,
                  })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-cairo font-bold text-navy focus:border-navy disabled:opacity-60 disabled:bg-slate-100"
              >
                {ACADEMIC_TITLES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                النصاب الأسبوعي (ساعة)
              </label>
              <input
                type="number"
                disabled={isLocked}
                min={0}
                max={24}
                value={professor.weeklyQuota}
                onChange={(e) =>
                  onUpdateProfessorMeta({
                    weeklyQuota: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-cairo font-bold text-navy tabular-nums focus:border-navy disabled:opacity-60 disabled:bg-slate-100"
              />
            </div>
          </div>
        )}
      </section>

      {/* Save / Edit / Grace-Window Lock Action Bar */}
      <div className="no-print space-y-2.5">
        {lockEval.isCorrectionRequested && (
          <div className="rounded-xl bg-danger-tint border border-danger/30 px-4 py-3 text-xs sm:text-sm font-cairo font-bold text-danger-deep flex items-center gap-2">
            <Unlock className="w-4 h-4 shrink-0" />
            <span>
              طلب المدقق أو رئيس القسم تعديلاً على هذه الاستمارة — تم فتح القفل للتعديل وإعادة الاعتماد.
            </span>
          </div>
        )}

        {lockEval.canSaveLock && (
          <div className="surface-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-cairo font-bold text-slate-700 inline-flex items-center gap-2">
              <Unlock className="w-4 h-4 text-emerald shrink-0" />
              <span>الاستمارة مفتوحة للتعديل</span>
            </span>
            <button
              type="button"
              onClick={onSaveAndLock}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy hover:bg-navy-deep text-white px-5 py-2 text-xs sm:text-sm font-cairo font-bold transition"
            >
              <Save className="w-4 h-4" />
              <span>حفظ</span>
            </button>
          </div>
        )}

        {lockEval.canUnlockEdit && (
          <div className="surface-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-navy-tint/40 border-navy/15">
            <span className="text-xs sm:text-sm font-cairo font-bold text-navy inline-flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>تم الحفظ وقفل التعديل</span>
            </span>
            <button
              type="button"
              onClick={onUnlockForEdit}
              className="inline-flex items-center gap-1.5 rounded-xl border border-navy/30 bg-white hover:bg-navy-tint text-navy px-5 py-2 text-xs sm:text-sm font-cairo font-bold transition"
            >
              <Unlock className="w-4 h-4" />
              <span>تعديل</span>
            </button>
          </div>
        )}

        {lockEval.canWithdrawSubmission && (
          <div className="rounded-xl bg-amber-tint border border-amber/40 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-cairo font-bold text-amber-deep inline-flex flex-wrap items-center gap-2">
                <Clock className="w-4 h-4 shrink-0" />
                <span>تم الاعتماد — مهلة سحب الاعتماد:</span>
                <span
                  dir="ltr"
                  className="inline-block rounded-lg bg-white border border-amber/40 px-2 py-0.5 tabular-nums font-extrabold text-amber-deep"
                >
                  {graceMins}:{graceSecs}
                </span>
              </p>
              <p className="text-[11px] sm:text-xs text-slate-700">
                لن تصل الاستمارة إلى المدقق المالي إلا بعد انتهاء مهلة الـ 30 دقيقة.
              </p>
            </div>
            <button
              type="button"
              onClick={onWithdrawSubmission}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 text-xs sm:text-sm font-cairo font-bold transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>سحب الاعتماد والتعديل</span>
            </button>
          </div>
        )}

        {lockEval.mode === 'SUBMITTED_LOCKED' && (
          <div className="rounded-xl bg-navy-tint border border-navy/20 px-4 py-3 text-xs sm:text-sm font-cairo font-bold text-navy flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              تم الاعتماد والإرسال للمدقق المالي — الاستمارة مقفلة ولا يمكن تعديلها إلا في حال فتح التعديل من المدقق أو رئيس القسم.
            </span>
          </div>
        )}

        {lockEval.mode === 'APPROVED_LOCKED' && (
          <div className="rounded-xl bg-emerald-tint border border-emerald/30 px-4 py-3 text-xs sm:text-sm font-cairo font-bold text-emerald-deep flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>تم التدقيق والاعتماد النهائي لهذا الشهر — الاستمارة مقفلة.</span>
          </div>
        )}
      </div>

      {/* Single Active Week Card */}
      <div id="active-week-card" className="scroll-mt-20">
        <section
          id={`sheet-week-${activeWeek.weekIndex}`}
          className={`surface-card print-avoid-break overflow-hidden transition ${
            isHighlighted ? 'ring-2 ring-danger border-danger shadow-elevated' : ''
          }`}
        >
          {/* Clean Week Header */}
          <div className="p-4 bg-navy-tint/80 border-b border-slate-200 space-y-3">
            {/* Row 1: Week Title + Total Badge */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-cairo font-extrabold text-base sm:text-lg text-navy">
                  الأسبوع {WEEK_ORDINALS[activeIdx] || activeWeek.weekIndex}
                </h2>
                {activeCalc.promotionNote && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold rounded-full bg-amber-tint text-amber-deep border border-amber/30 px-2.5 py-0.5">
                    <Award className="w-3.5 h-3.5" />
                    <span>{activeCalc.promotionNote}</span>
                  </span>
                )}
              </div>
              <span className="text-xs sm:text-sm font-cairo font-extrabold bg-emerald-tint border border-emerald/30 rounded-full px-3 py-1 text-emerald-deep tabular-nums">
                المستحق: {formatIQD(activeCalc.totalAmount)} د.ع
              </span>
            </div>

            {/* Row 2: Date Range */}
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-700">
              <label className="inline-flex items-center gap-1.5">
                <span className="font-cairo font-bold">من</span>
                <input
                  type="date"
                  disabled={isLocked}
                  value={activeWeek.startDate}
                  onChange={(e) =>
                    updateWeek(activeIdx, (w) => ({ ...w, startDate: e.target.value }))
                  }
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:text-sm tabular-nums focus:border-navy disabled:opacity-60 disabled:bg-slate-100"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span className="font-cairo font-bold">إلى</span>
                <input
                  type="date"
                  disabled={isLocked}
                  value={activeWeek.endDate}
                  onChange={(e) =>
                    updateWeek(activeIdx, (w) => ({ ...w, endDate: e.target.value }))
                  }
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:text-sm tabular-nums focus:border-navy disabled:opacity-60 disabled:bg-slate-100"
                />
              </label>
            </div>

            {/* Row 3: Spring/Summer Break & Promotion Override Toggle */}
            <div className="no-print flex flex-wrap items-center gap-2 pt-1">
              <label className={`inline-flex items-center gap-2 text-xs font-cairo font-bold rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sky-800 ${isLocked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  disabled={isLocked}
                  checked={activeCalc.isSpringOrSummerBreak}
                  onChange={(e) =>
                    updateWeek(activeIdx, (w) => ({
                      ...w,
                      springOrSummerBreak: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-sky-300 text-navy disabled:opacity-60"
                />
                <span>عطلة ربيعية / صيفية (النصاب = 0)</span>
              </label>

              <button
                type="button"
                onClick={() =>
                  setExpandedPromoWeeks((prev) => ({
                    ...prev,
                    [activeWeek.weekIndex]: !promoOpen,
                  }))
                }
                className="inline-flex items-center gap-1.5 text-xs font-cairo font-bold rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-slate-700 transition"
              >
                <Award className="w-4 h-4 text-amber-deep" />
                <span>ترقية / سعر خاص</span>
                {promoOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Mid-month Promotion Override Panel */}
          {promoOpen && (
            <div className="no-print px-4 py-3.5 bg-amber-tint/50 border-b border-amber/20 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                <label className="flex items-center gap-2 text-xs font-cairo font-bold text-slate-800 pb-1 sm:col-span-2 lg:col-span-4 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={Boolean(activeWeek.promotionOverride?.enabled)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      const defTitle = professor.academicTitle;
                      updateWeek(activeIdx, (w) => ({
                        ...w,
                        promotionOverride: {
                          enabled: checked,
                          academicTitle: w.promotionOverride?.academicTitle ?? defTitle,
                          undergradRate:
                            w.promotionOverride?.undergradRate ?? settings.rates[defTitle].undergrad,
                          postgradRate:
                            w.promotionOverride?.postgradRate ?? settings.rates[defTitle].postgrad,
                          weeklyQuota: w.promotionOverride?.weeklyQuota ?? professor.weeklyQuota,
                          position: w.promotionOverride?.position ?? professor.position,
                          note: w.promotionOverride?.note ?? '',
                        },
                      }));
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-navy"
                  />
                  <span>تفعيل سعر/لقب خاص لهذا الأسبوع</span>
                </label>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    اللقب الفعلي
                  </label>
                  <select
                    disabled={isLocked || !activeWeek.promotionOverride?.enabled}
                    value={activeWeek.promotionOverride?.academicTitle ?? professor.academicTitle}
                    onChange={(e) => {
                      const nextTitle = e.target.value as AcademicTitle;
                      updateWeek(activeIdx, (w) => ({
                        ...w,
                        promotionOverride: {
                          enabled: true,
                          academicTitle: nextTitle,
                          undergradRate: settings.rates[nextTitle].undergrad,
                          postgradRate: settings.rates[nextTitle].postgrad,
                          weeklyQuota: w.promotionOverride?.weeklyQuota ?? professor.weeklyQuota,
                          position: w.promotionOverride?.position ?? professor.position,
                          note: w.promotionOverride?.note ?? `تغيير اللقب إلى ${nextTitle}`,
                        },
                      }));
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:opacity-50"
                  >
                    {ACADEMIC_TITLES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    أجر الأولية (د.ع)
                  </label>
                  <input
                    type="number"
                    disabled={isLocked || !activeWeek.promotionOverride?.enabled}
                    value={activeWeek.promotionOverride?.undergradRate ?? baseRate.undergrad}
                    onChange={(e) =>
                      updateWeek(activeIdx, (w) => ({
                        ...w,
                        promotionOverride: {
                          ...w.promotionOverride,
                          enabled: true,
                          undergradRate: Math.max(0, Number(e.target.value) || 0),
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    أجر العليا (د.ع)
                  </label>
                  <input
                    type="number"
                    disabled={isLocked || !activeWeek.promotionOverride?.enabled}
                    value={activeWeek.promotionOverride?.postgradRate ?? baseRate.postgrad}
                    onChange={(e) =>
                      updateWeek(activeIdx, (w) => ({
                        ...w,
                        promotionOverride: {
                          ...w.promotionOverride,
                          enabled: true,
                          postgradRate: Math.max(0, Number(e.target.value) || 0),
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    نصاب التدريسي (ساعة)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    disabled={isLocked || !activeWeek.promotionOverride?.enabled}
                    value={activeWeek.promotionOverride?.weeklyQuota ?? professor.weeklyQuota}
                    onChange={(e) =>
                      updateWeek(activeIdx, (w) => ({
                        ...w,
                        promotionOverride: {
                          ...w.promotionOverride,
                          enabled: true,
                          weeklyQuota: Math.max(0, Number(e.target.value) || 0),
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    المنصب
                  </label>
                  <input
                    type="text"
                    disabled={isLocked || !activeWeek.promotionOverride?.enabled}
                    placeholder="مثال: رئيس قسم / مقرر قسم / تدريسي"
                    value={activeWeek.promotionOverride?.position ?? professor.position}
                    onChange={(e) =>
                      updateWeek(activeIdx, (w) => ({
                        ...w,
                        promotionOverride: {
                          ...w.promotionOverride,
                          enabled: true,
                          position: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:opacity-50"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] text-slate-600 mb-1">
                    ملاحظة الترقية
                  </label>
                  <input
                    type="text"
                    disabled={isLocked || !activeWeek.promotionOverride?.enabled}
                    placeholder="مثال: تغيير اللقب إلى أستاذ"
                    value={activeWeek.promotionOverride?.note ?? ''}
                    onChange={(e) =>
                      updateWeek(activeIdx, (w) => ({
                        ...w,
                        promotionOverride: {
                          ...w.promotionOverride,
                          enabled: true,
                          note: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:opacity-50"
                  />
                </div>
              </div>

              <p className="rounded-lg bg-white/80 border border-amber/30 px-3 py-2 text-[11px] text-amber-deep leading-relaxed font-medium">
                ملاحظة: نصاب رئيس القسم 4 ساعات، ومقرر القسم 6 ساعات، وإذا كان عمر التدريسي أكبر من 50 سنة ينقص من النصاب ساعتان.
              </p>
            </div>
          )}

          {/* 8-Column Matrix Table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <th className="bg-slate-50 border-l border-slate-200 py-3 px-3 text-right font-cairo font-bold w-48">
                    نوع المحاضرة / النشاط
                  </th>
                  {DAY_KEYS.map((dk) => {
                    const dateStr = activeCalc.dayDates[dk];
                    return (
                      <th key={dk} className="py-2.5 px-2 text-center font-cairo font-bold">
                        <div>{DAY_LABELS[dk]}</div>
                        <div className="text-[11px] font-normal text-slate-500 tabular-nums">
                          {formatDateArabicShort(dateStr).slice(0, -5)}
                        </div>
                      </th>
                    );
                  })}
                  <th className="py-3 px-2 text-center font-cairo font-bold w-24">
                    مشاريع
                  </th>
                  <th className="py-3 px-2 text-center font-cairo font-bold w-24 bg-slate-100">
                    المجموع
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {/* Row 1: Undergrad */}
                <tr>
                  <td className="bg-white border-l border-slate-200 py-3 px-3 font-cairo font-bold text-slate-800">
                    أولية / عملي + نظري
                  </td>
                  {DAY_KEYS.map((dk) => {
                    const hol = activeCalc.dayHolidays[dk];
                    if (autoDeduct && hol) {
                      return (
                        <td key={dk} className="p-1.5 text-center">
                          <span
                            title={hol.title}
                            className={`inline-block rounded-full border px-2 py-1 text-[10px] font-bold whitespace-nowrap ${getHolidayBadgeStyle(hol.type)}`}
                          >
                            {HOLIDAY_LABELS[hol.type]}
                          </span>
                        </td>
                      );
                    }
                    return (
                      <td key={dk} className="p-1.5 text-center">
                        <input
                          type="number"
                          inputMode="decimal"
                          disabled={isLocked}
                          min={0}
                          step="0.5"
                          value={activeWeek.undergrad[dk]}
                          onChange={(e) =>
                            handleHourChange(activeIdx, 'undergrad', dk, e.target.value)
                          }
                          className="w-16 h-10 text-center rounded-xl border border-slate-300 text-base tabular-nums focus:border-navy bg-white disabled:opacity-60 disabled:bg-slate-100 disabled:cursor-not-allowed"
                        />
                      </td>
                    );
                  })}
                  <td className="p-1.5 text-center">
                    <input
                      type="number"
                      inputMode="decimal"
                      disabled={isLocked}
                      min={0}
                      step="0.5"
                      value={activeWeek.undergrad.projects}
                      onChange={(e) =>
                        handleHourChange(activeIdx, 'undergrad', 'projects', e.target.value)
                      }
                      className="w-16 h-10 text-center rounded-xl border border-slate-300 text-base tabular-nums focus:border-navy bg-white disabled:opacity-60 disabled:bg-slate-100 disabled:cursor-not-allowed"
                    />
                  </td>
                  <td className="py-3 px-2 text-center font-cairo font-extrabold text-base text-navy bg-slate-50 tabular-nums">
                    {activeCalc.undergradTotal}
                  </td>
                </tr>

                {/* Row 2: Masters */}
                <tr>
                  <td className="bg-white border-l border-slate-200 py-3 px-3 font-cairo font-bold text-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span>ماجستير / نظري</span>
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() =>
                          updateWeek(activeIdx, (w) => ({
                            ...w,
                            mastersMultiplierEnabled: !w.mastersMultiplierEnabled,
                          }))
                        }
                        className={`text-[11px] font-bold rounded-full px-2 py-0.5 border transition disabled:opacity-60 disabled:cursor-not-allowed ${
                          activeWeek.mastersMultiplierEnabled
                            ? 'bg-navy text-white border-navy'
                            : 'bg-white text-slate-500 border-slate-300'
                        }`}
                        title="تفعيل أو إيقاف معامل ×2"
                      >
                        {activeWeek.mastersMultiplierEnabled ? '×2' : '×1'}
                      </button>
                    </div>
                  </td>
                  {DAY_KEYS.map((dk) => {
                    const hol = activeCalc.dayHolidays[dk];
                    if (autoDeduct && hol) {
                      return (
                        <td key={dk} className="p-1.5 text-center">
                          <span
                            title={hol.title}
                            className={`inline-block rounded-full border px-2 py-1 text-[10px] font-bold whitespace-nowrap ${getHolidayBadgeStyle(hol.type)}`}
                          >
                            {HOLIDAY_LABELS[hol.type]}
                          </span>
                        </td>
                      );
                    }
                    return (
                      <td key={dk} className="p-1.5 text-center">
                        <input
                          type="number"
                          inputMode="decimal"
                          disabled={isLocked}
                          min={0}
                          step="0.5"
                          value={activeWeek.masters[dk]}
                          onChange={(e) =>
                            handleHourChange(activeIdx, 'masters', dk, e.target.value)
                          }
                          className="w-16 h-10 text-center rounded-xl border border-slate-300 text-base tabular-nums focus:border-navy bg-white disabled:opacity-60 disabled:bg-slate-100 disabled:cursor-not-allowed"
                        />
                      </td>
                    );
                  })}
                  <td className="p-1.5 text-center">
                    <input
                      type="number"
                      inputMode="decimal"
                      disabled={isLocked}
                      min={0}
                      step="0.5"
                      value={activeWeek.masters.projects}
                      onChange={(e) =>
                        handleHourChange(activeIdx, 'masters', 'projects', e.target.value)
                      }
                      className="w-16 h-10 text-center rounded-xl border border-slate-300 text-base tabular-nums focus:border-navy bg-white disabled:opacity-60 disabled:bg-slate-100 disabled:cursor-not-allowed"
                    />
                  </td>
                  <td className="py-3 px-2 text-center font-cairo font-extrabold text-base text-navy bg-slate-50 tabular-nums">
                    {activeCalc.mastersTotal}
                  </td>
                </tr>

                {/* Row 3: PhD */}
                <tr>
                  <td className="bg-white border-l border-slate-200 py-3 px-3 font-cairo font-bold text-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span>دكتوراه / نظري</span>
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() =>
                          updateWeek(activeIdx, (w) => ({
                            ...w,
                            phdMultiplierEnabled: !w.phdMultiplierEnabled,
                          }))
                        }
                        className={`text-[11px] font-bold rounded-full px-2 py-0.5 border transition disabled:opacity-60 disabled:cursor-not-allowed ${
                          activeWeek.phdMultiplierEnabled
                            ? 'bg-navy text-white border-navy'
                            : 'bg-white text-slate-500 border-slate-300'
                        }`}
                        title="تفعيل أو إيقاف معامل ×2"
                      >
                        {activeWeek.phdMultiplierEnabled ? '×2' : '×1'}
                      </button>
                    </div>
                  </td>
                  {DAY_KEYS.map((dk) => {
                    const hol = activeCalc.dayHolidays[dk];
                    if (autoDeduct && hol) {
                      return (
                        <td key={dk} className="p-1.5 text-center">
                          <span
                            title={hol.title}
                            className={`inline-block rounded-full border px-2 py-1 text-[10px] font-bold whitespace-nowrap ${getHolidayBadgeStyle(hol.type)}`}
                          >
                            {HOLIDAY_LABELS[hol.type]}
                          </span>
                        </td>
                      );
                    }
                    return (
                      <td key={dk} className="p-1.5 text-center">
                        <input
                          type="number"
                          inputMode="decimal"
                          disabled={isLocked}
                          min={0}
                          step="0.5"
                          value={activeWeek.phd[dk]}
                          onChange={(e) =>
                            handleHourChange(activeIdx, 'phd', dk, e.target.value)
                          }
                          className="w-16 h-10 text-center rounded-xl border border-slate-300 text-base tabular-nums focus:border-navy bg-white disabled:opacity-60 disabled:bg-slate-100 disabled:cursor-not-allowed"
                        />
                      </td>
                    );
                  })}
                  <td className="p-1.5 text-center">
                    <input
                      type="number"
                      inputMode="decimal"
                      disabled={isLocked}
                      min={0}
                      step="0.5"
                      value={activeWeek.phd.projects}
                      onChange={(e) =>
                        handleHourChange(activeIdx, 'phd', 'projects', e.target.value)
                      }
                      className="w-16 h-10 text-center rounded-xl border border-slate-300 text-base tabular-nums focus:border-navy bg-white disabled:opacity-60 disabled:bg-slate-100 disabled:cursor-not-allowed"
                    />
                  </td>
                  <td className="py-3 px-2 text-center font-cairo font-extrabold text-base text-navy bg-slate-50 tabular-nums">
                    {activeCalc.phdTotal}
                  </td>
                </tr>

                {/* Row 4: Supervision & Committees */}
                <tr className="bg-slate-50/60">
                  <td className="bg-slate-50 border-l border-slate-200 py-3 px-3 font-cairo font-bold text-slate-800">
                    الإشراف واللجان
                  </td>
                  <td colSpan={5} className="py-2.5 px-3">
                    <div className="flex flex-wrap items-center justify-center gap-4">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <span>تربوي:</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          disabled={isLocked}
                          min={0}
                          step="0.5"
                          value={activeWeek.supervision.educational}
                          onChange={(e) =>
                            handleSupervisionChange(activeIdx, 'educational', e.target.value)
                          }
                          className="w-16 h-10 text-center rounded-xl border border-slate-300 bg-white text-base tabular-nums focus:border-navy disabled:opacity-60 disabled:bg-slate-100 disabled:cursor-not-allowed"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <span>لجان:</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          disabled={isLocked}
                          min={0}
                          step="0.5"
                          value={activeWeek.supervision.committees}
                          onChange={(e) =>
                            handleSupervisionChange(activeIdx, 'committees', e.target.value)
                          }
                          className="w-16 h-10 text-center rounded-xl border border-slate-300 bg-white text-base tabular-nums focus:border-navy disabled:opacity-60 disabled:bg-slate-100 disabled:cursor-not-allowed"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <span>أخرى:</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          disabled={isLocked}
                          min={0}
                          step="0.5"
                          value={activeWeek.supervision.other}
                          onChange={(e) =>
                            handleSupervisionChange(activeIdx, 'other', e.target.value)
                          }
                          className="w-16 h-10 text-center rounded-xl border border-slate-300 bg-white text-base tabular-nums focus:border-navy disabled:opacity-60 disabled:bg-slate-100 disabled:cursor-not-allowed"
                        />
                      </label>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center text-[11px] text-slate-500">
                    تُضاف اللجان للأولية
                  </td>
                  <td className="py-3 px-2 text-center font-cairo font-extrabold text-base text-navy bg-slate-100 tabular-nums">
                    {activeCalc.supervisionTotal}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Simplified Week Calculation Footer (3 Mini Boxes) */}
          <div className="p-3.5 bg-slate-50 border-t border-slate-200 space-y-2.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-white border border-slate-200 p-3">
                <p className="text-slate-500 font-cairo">إضافية أولية</p>
                <p className="text-sm font-cairo font-extrabold text-navy mt-0.5 tabular-nums">
                  {activeCalc.payableUndergrad} ساعة • {formatIQD(activeCalc.undergradAmount)} د.ع
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  (المجموع {activeCalc.undergradTotal + activeWeek.supervision.committees} − النصاب{' '}
                  {activeCalc.effectiveQuota})
                </p>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-3">
                <p className="text-slate-500 font-cairo">إضافية عليا</p>
                <p className="text-sm font-cairo font-extrabold text-navy mt-0.5 tabular-nums">
                  {activeCalc.payablePostgrad} ساعة • {formatIQD(activeCalc.postgradAmount)} د.ع
                </p>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-3">
                <p className="text-slate-500 font-cairo">
                  السعر المطبق ({activeCalc.effectiveTitle})
                </p>
                <p className="text-sm font-cairo font-extrabold text-navy mt-0.5 tabular-nums">
                  {formatIQD(activeCalc.effectiveUndergradRate)} /{' '}
                  {formatIQD(activeCalc.effectivePostgradRate)} د.ع
                </p>
              </div>
            </div>

            {(activeCalc.isSpringOrSummerBreak || activeCalc.deficitDeductedFromPostgrad > 0) && (
              <div className="flex flex-wrap items-center gap-2">
                {activeCalc.isSpringOrSummerBreak && (
                  <span className="rounded-full bg-sky-50 border border-sky-200 text-sky-800 px-2.5 py-1 font-semibold">
                    عطلة ربيعية / صيفية (النصاب = 0)
                  </span>
                )}
                {activeCalc.deficitDeductedFromPostgrad > 0 && (
                  <span className="rounded-full bg-amber-tint border border-amber/30 text-amber-deep px-2.5 py-1 font-semibold">
                    تم خصم عجز النصاب ({activeCalc.deficitDeductedFromPostgrad} س) من العليا
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Simple Prev / Next Week Footer Bar */}
          <div className="no-print px-4 py-3 bg-white border-t border-slate-200 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={selectedWeekIndex <= 1}
              onClick={() => setSelectedWeekIndex((prev) => Math.max(1, prev - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-2 text-xs sm:text-sm font-cairo font-bold text-navy transition"
            >
              <ChevronRight className="w-4 h-4" />
              <span>الأسبوع السابق</span>
            </button>

            <span className="text-xs sm:text-sm font-cairo font-bold text-slate-600 tabular-nums">
              الأسبوع {selectedWeekIndex} من {sheet.weeks.length}
            </span>

            <button
              type="button"
              disabled={selectedWeekIndex >= sheet.weeks.length}
              onClick={() => setSelectedWeekIndex((prev) => Math.min(sheet.weeks.length, prev + 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-2 text-xs sm:text-sm font-cairo font-bold text-navy transition"
            >
              <span>الأسبوع التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </section>
      </div>

      {/* Interactive Monthly Summary Table */}
      <section className="surface-card print-avoid-break overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-cairo font-bold text-base text-navy">
              خلاصة الأسابيع والمبلغ المستحق
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              {ARABIC_MONTHS[selectedMonth]} {sheet.year}
            </p>
          </div>
          <span
            className={`text-xs font-cairo font-bold rounded-full border px-3 py-1 ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
          >
            {statusMeta.label}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="bg-navy-tint/60 text-navy border-b border-slate-200 text-xs">
                <th className="py-2.5 px-4 text-right font-bold">الأسبوع</th>
                <th className="py-2.5 px-3 text-center font-bold">ساعات إضافية أولية</th>
                <th className="py-2.5 px-3 text-center font-bold">مبلغ أولية</th>
                <th className="py-2.5 px-3 text-center font-bold">ساعات إضافية عليا</th>
                <th className="py-2.5 px-3 text-center font-bold">مبلغ عليا</th>
                <th className="py-2.5 px-4 text-left font-bold">المبلغ الكلي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {calc.weeks.map((w, idx) => (
                <tr
                  key={w.weekIndex}
                  onClick={() => {
                    setSelectedWeekIndex(w.weekIndex);
                    document
                      .getElementById('active-week-card')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`cursor-pointer hover:bg-navy-tint/30 transition ${
                    w.weekIndex === selectedWeekIndex ? 'bg-navy-tint/50' : ''
                  }`}
                >
                  <td className="py-2.5 px-4 font-cairo font-semibold text-slate-800">
                    الأسبوع {WEEK_ORDINALS[idx] || w.weekIndex}
                    {w.promotionNote && (
                      <span className="mr-2 text-[11px] text-amber-deep font-normal">
                        ({w.promotionNote})
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums">
                    {w.payableUndergrad} ساعة
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums text-slate-700">
                    {formatIQD(w.undergradAmount)} د.ع
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums">
                    {w.payablePostgrad} ساعة
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums text-slate-700">
                    {formatIQD(w.postgradAmount)} د.ع
                  </td>
                  <td className="py-2.5 px-4 text-left tabular-nums font-cairo font-bold text-navy">
                    {formatIQD(w.totalAmount)} د.ع
                  </td>
                </tr>
              ))}
              <tr className="bg-emerald-tint/70 font-cairo font-extrabold text-emerald-deep">
                <td className="py-3 px-4">المجموع الكلي للشهر</td>
                <td className="py-3 px-3 text-center tabular-nums">
                  {calc.totalPayableUndergrad} ساعة
                </td>
                <td className="py-3 px-3 text-center tabular-nums">
                  {formatIQD(calc.totalUndergradAmount)} د.ع
                </td>
                <td className="py-3 px-3 text-center tabular-nums">
                  {calc.totalPayablePostgrad} ساعة
                </td>
                <td className="py-3 px-3 text-center tabular-nums">
                  {formatIQD(calc.totalPostgradAmount)} د.ع
                </td>
                <td className="py-3 px-4 text-left tabular-nums">
                  {formatIQD(calc.grandTotal)} د.ع
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Emerald Bottom Grand Total Bar + Submit Button */}
      <section className="rounded-card bg-emerald text-white p-5 print-avoid-break flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-card">
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-cairo font-bold text-base text-white/95">
              المبلغ الكلي المستحق للشهر:
            </span>
            <span className="font-cairo font-extrabold text-2xl sm:text-3xl tabular-nums">
              {formatIQD(calc.grandTotal)} د.ع
            </span>
          </div>
          <p className="text-xs sm:text-sm text-white/95 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{calc.tafqeet}</span>
          </p>
        </div>

        {lockEval.canSubmitForAudit ? (
          <button
            type="button"
            onClick={onSubmitForAudit}
            className="no-print shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white px-5 py-3 text-sm font-cairo font-bold transition"
          >
            <Send className="w-4 h-4" />
            <span>اعتماد وإرسال للتدقيق المالي</span>
          </button>
        ) : lockEval.canWithdrawSubmission ? (
          <button
            type="button"
            onClick={onWithdrawSubmission}
            className="no-print shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white px-5 py-3 text-sm font-cairo font-bold transition tabular-nums"
          >
            <RotateCcw className="w-4 h-4" />
            <span>سحب الاعتماد ({graceMins}:{graceSecs})</span>
          </button>
        ) : (
          <span className="no-print shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 border border-white/25 text-white px-5 py-3 text-sm font-cairo font-bold">
            <Lock className="w-4 h-4" />
            <span>
              {lockEval.mode === 'APPROVED_LOCKED'
                ? 'تم التدقيق والاعتماد'
                : 'تم الإرسال للتدقيق المالي'}
            </span>
          </span>
        )}
      </section>

      {/* Collapsible Official Attachments */}
      <section className="surface-card print-avoid-break overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAttachments((v) => !v)}
          className="no-print w-full px-5 py-3.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between gap-3 transition"
        >
          <span className="font-cairo font-bold text-sm sm:text-base text-navy text-right">
            المرفقات الرسمية (الجدول الأسبوعي وطلبة الإشراف)
          </span>
          <span className="shrink-0 inline-flex items-center gap-1 text-xs font-cairo font-bold text-slate-600">
            <span>{showAttachments ? 'إخفاء' : 'عرض'}</span>
            {showAttachments ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </span>
        </button>

        {showAttachments && (
          <div className="p-5 space-y-5 border-t border-slate-200">
            <div>
              <h3 className="font-cairo font-bold text-sm text-navy mb-2">
                يرجى من كل تدريسي التأكد من:
              </h3>
              <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm text-slate-700">
                <li>تدوين اسم الموضوع والمرحلة الدراسية بدقة في جدول الدروس الأسبوعي.</li>
                <li>التمييز بين المحاضرات النظرية والعملية ومعامل الدراسات العليا (×2).</li>
                <li>مطابقة الساعات المدونة مع جدول الدروس الأسبوعي المعتمد واستبعاد العطل والامتحانات.</li>
              </ol>
            </div>

            <div>
              <h3 className="font-cairo font-bold text-sm text-navy mb-2">
                جدول الدروس الأسبوعي المعتمد
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-xs border border-slate-200">
                  <thead>
                    <tr className="bg-navy-tint text-navy">
                      <th className="py-2 px-2 border border-slate-200">اليوم / الوقت</th>
                      {TIME_SLOTS.map((slot) => (
                        <th key={slot} className="py-2 px-1.5 border border-slate-200">
                          {slot}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DAY_KEYS.map((dk, dayIdx) => (
                      <tr key={dk}>
                        <td className="py-2 px-2 border border-slate-200 font-cairo font-bold bg-slate-50 text-center">
                          {DAY_LABELS[dk]}
                        </td>
                        {TIME_SLOTS.map((slot) => {
                          const entry = profile?.schedule.find(
                            (s) => s.dayIndex === dayIdx && s.timeSlot === slot,
                          );
                          return (
                            <td
                              key={slot}
                              className="py-2 px-1.5 border border-slate-200 text-center text-slate-700"
                            >
                              {entry ? `${entry.subject} (${entry.hours} س)` : ''}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="font-cairo font-bold text-sm text-navy mb-2">
                أسماء طلبة الإشراف في الدراسات الأولية والعليا
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px] text-xs border border-slate-200">
                  <thead>
                    <tr className="bg-navy-tint text-navy">
                      <th className="py-2 px-2 border border-slate-200 w-10">ت</th>
                      <th className="py-2 px-3 border border-slate-200">مشاريع التخرج</th>
                      <th className="py-2 px-3 border border-slate-200">ماجستير</th>
                      <th className="py-2 px-3 border border-slate-200">دكتوراه</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: maxStudents }).map((_, i) => (
                      <tr key={i}>
                        <td className="py-2 px-2 border border-slate-200 text-center tabular-nums">
                          {i + 1}
                        </td>
                        <td className="py-2 px-3 border border-slate-200 text-center">
                          {ugStudents[i]?.name || ''}
                        </td>
                        <td className="py-2 px-3 border border-slate-200 text-center">
                          {msStudents[i]?.name || ''}
                        </td>
                        <td className="py-2 px-3 border border-slate-200 text-center">
                          {phStudents[i]?.name || ''}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50 font-cairo font-bold">
                      <td className="py-2 px-2 border border-slate-200 text-center">المجموع</td>
                      <td className="py-2 px-3 border border-slate-200 text-center tabular-nums">
                        {ugStudents.length}
                      </td>
                      <td className="py-2 px-3 border border-slate-200 text-center tabular-nums">
                        {msStudents.length}
                      </td>
                      <td className="py-2 px-3 border border-slate-200 text-center tabular-nums">
                        {phStudents.length}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
