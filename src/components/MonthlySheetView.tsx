import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Printer,
  Send,
} from 'lucide-react';
import {
  calculateMonth,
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
  onSubmitForAudit: () => void;
  onExportExcel: () => void;
  onPrintPdf: () => void;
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
  onSubmitForAudit,
  onExportExcel,
  onPrintPdf,
}: MonthlySheetViewProps) {
  const [expandedPromoWeeks, setExpandedPromoWeeks] = useState<Record<number, boolean>>({});
  const autoDeduct = profile?.autoDeductHolidays ?? true;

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
      const el = document.getElementById(`sheet-week-${highlightWeek}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [highlightWeek, selectedMonth]);

  const updateWeek = (weekIdx: number, updater: (w: WeekSheet) => WeekSheet) => {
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
    <div className="space-y-5 animate-rise">
      {/* Official Print Header */}
      <div className="print-only text-center border-b-2 border-navy pb-3 mb-4">
        <p className="font-cairo font-bold text-base">
          {professor.university} — {professor.college} — {professor.department}
        </p>
        <h1 className="font-cairo font-extrabold text-xl mt-1">
          استمارة احتساب أجور المحاضرات الإضافية — {ARABIC_MONTHS[selectedMonth]} {sheet.year}
        </h1>
      </div>

      {/* Action Bar */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-cairo font-extrabold text-xl sm:text-2xl text-navy">
            استمارة احتساب أجور المحاضرات الإضافية
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            مطابقة حرفياً للنموذج الجامعي الرسمي مع الحساب اللحظي وخصم العطل التلقائي
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="اختيار الشهر"
            value={selectedMonth}
            onChange={(e) => onMonthChange(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-cairo font-semibold text-navy"
          >
            {Object.entries(ARABIC_MONTHS).map(([num, name]) => (
              <option key={num} value={num}>
                {name} {sheet.year}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald/30 bg-emerald-tint hover:bg-emerald-100 text-emerald-deep px-3.5 py-2 text-xs font-cairo font-bold transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير Excel</span>
          </button>

          <button
            type="button"
            onClick={onPrintPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2 text-xs font-cairo font-bold transition"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة / PDF</span>
          </button>
        </div>
      </div>

      {/* Professor Metadata Strip (mirrors IMG_0274 header) */}
      <section className="surface-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            اسم التدريسي
          </label>
          <input
            type="text"
            value={professor.fullName}
            onChange={(e) => onUpdateProfessorMeta({ fullName: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-cairo font-bold text-navy focus:bg-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            اللقب العلمي
          </label>
          <select
            value={professor.academicTitle}
            onChange={(e) =>
              onUpdateProfessorMeta({
                academicTitle: e.target.value as AcademicTitle,
              })
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-cairo font-bold text-navy focus:bg-white"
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
            min={0}
            max={24}
            value={professor.weeklyQuota}
            onChange={(e) =>
              onUpdateProfessorMeta({
                weeklyQuota: Math.max(0, Number(e.target.value) || 0),
              })
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-cairo font-bold text-navy tabular-nums focus:bg-white"
          />
        </div>

        <div className="rounded-xl bg-navy-tint border border-navy/15 px-3 py-2">
          <p className="text-[11px] text-slate-600">أجر الساعة (أولية / عليا)</p>
          <p className="text-sm font-cairo font-bold text-navy tabular-nums">
            {formatIQD(baseRate.undergrad)} / {formatIQD(baseRate.postgrad)} د.ع
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 bg-slate-50">
          <span className="text-xs font-cairo font-bold text-slate-700">
            خصم العطل تلقائياً
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={autoDeduct}
            onClick={() => onToggleAutoDeductHolidays(!autoDeduct)}
            className={`no-print relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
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
      </section>

      {/* Weeks 1 to 5 */}
      <div className="space-y-4">
        {sheet.weeks.map((week, idx) => {
          const wCalc = calc.weeks[idx];
          const isHighlighted = highlightWeek === week.weekIndex;
          const promoOpen =
            expandedPromoWeeks[week.weekIndex] ?? Boolean(week.promotionOverride?.enabled);

          return (
            <section
              key={week.weekIndex}
              id={`sheet-week-${week.weekIndex}`}
              className={`surface-card print-avoid-break overflow-hidden transition ${
                isHighlighted
                  ? 'ring-2 ring-danger border-danger shadow-elevated'
                  : ''
              }`}
            >
              {/* Week Header */}
              <div className="px-4 py-3 bg-navy-tint/80 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-cairo font-bold text-sm sm:text-base text-navy">
                    الأسبوع {WEEK_ORDINALS[idx] || week.weekIndex}
                  </h2>

                  <div className="flex items-center gap-1.5 text-xs text-slate-700">
                    <span>من</span>
                    <input
                      type="date"
                      value={week.startDate}
                      onChange={(e) =>
                        updateWeek(idx, (w) => ({ ...w, startDate: e.target.value }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                    />
                    <span>إلى</span>
                    <input
                      type="date"
                      value={week.endDate}
                      onChange={(e) =>
                        updateWeek(idx, (w) => ({ ...w, endDate: e.target.value }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                    />
                  </div>

                  {wCalc.promotionNote && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold rounded-full bg-amber-tint text-amber-deep border border-amber/30 px-2.5 py-0.5">
                      <Award className="w-3.5 h-3.5" />
                      <span>{wCalc.promotionNote}</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="no-print inline-flex items-center gap-1.5 text-[11px] font-cairo font-semibold rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-sky-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wCalc.isSpringOrSummerBreak}
                      onChange={(e) =>
                        updateWeek(idx, (w) => ({
                          ...w,
                          springOrSummerBreak: e.target.checked,
                        }))
                      }
                      className="rounded border-sky-300 text-navy"
                    />
                    <span>عطلة ربيعية / صيفية (النصاب = 0)</span>
                  </label>
                  <span className="text-xs font-cairo font-bold bg-white border border-slate-200 rounded-full px-3 py-1 text-navy tabular-nums">
                    إجمالي المستحق: {formatIQD(wCalc.totalAmount)} د.ع
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPromoWeeks((prev) => ({
                        ...prev,
                        [week.weekIndex]: !promoOpen,
                      }))
                    }
                    className="no-print inline-flex items-center gap-1 text-xs font-cairo font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-slate-700"
                  >
                    <Award className="w-3.5 h-3.5 text-amber-deep" />
                    <span>ترقية / سعر خاص</span>
                    {promoOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Mid-month Promotion Override Panel */}
              {promoOpen && (
                <div className="no-print px-4 py-3 bg-amber-tint/50 border-b border-amber/20 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                    <label className="flex items-center gap-2 text-xs font-cairo font-bold text-slate-800 pb-2 sm:col-span-2 lg:col-span-4">
                      <input
                        type="checkbox"
                        checked={Boolean(week.promotionOverride?.enabled)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          const defTitle = professor.academicTitle;
                          updateWeek(idx, (w) => ({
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
                        className="rounded border-slate-300 text-navy"
                      />
                      <span>تفعيل سعر/لقب خاص لهذا الأسبوع</span>
                    </label>

                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">
                        اللقب الفعلي
                      </label>
                      <select
                        disabled={!week.promotionOverride?.enabled}
                        value={week.promotionOverride?.academicTitle ?? professor.academicTitle}
                        onChange={(e) => {
                          const nextTitle = e.target.value as AcademicTitle;
                          updateWeek(idx, (w) => ({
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
                        disabled={!week.promotionOverride?.enabled}
                        value={week.promotionOverride?.undergradRate ?? baseRate.undergrad}
                        onChange={(e) =>
                          updateWeek(idx, (w) => ({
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
                        disabled={!week.promotionOverride?.enabled}
                        value={week.promotionOverride?.postgradRate ?? baseRate.postgrad}
                        onChange={(e) =>
                          updateWeek(idx, (w) => ({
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
                        disabled={!week.promotionOverride?.enabled}
                        value={week.promotionOverride?.weeklyQuota ?? professor.weeklyQuota}
                        onChange={(e) =>
                          updateWeek(idx, (w) => ({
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
                        disabled={!week.promotionOverride?.enabled}
                        placeholder="مثال: رئيس قسم / مقرر قسم / تدريسي"
                        value={week.promotionOverride?.position ?? professor.position}
                        onChange={(e) =>
                          updateWeek(idx, (w) => ({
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
                        disabled={!week.promotionOverride?.enabled}
                        placeholder="مثال: تغيير اللقب إلى أستاذ"
                        value={week.promotionOverride?.note ?? ''}
                        onChange={(e) =>
                          updateWeek(idx, (w) => ({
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

              {/* 8-Column Exact Matrix Table (horizontally scrollable on mobile) */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                      <th className="py-2.5 px-3 text-right font-cairo font-bold w-48">
                        نوع المحاضرة / النشاط
                      </th>
                      {DAY_KEYS.map((dk) => {
                        const dateStr = wCalc.dayDates[dk];
                        return (
                          <th key={dk} className="py-2 px-2 text-center font-cairo font-bold">
                            <div>{DAY_LABELS[dk]}</div>
                            <div className="text-[10px] font-normal text-slate-500 tabular-nums">
                              {formatDateArabicShort(dateStr).slice(0, -5)}
                            </div>
                          </th>
                        );
                      })}
                      <th className="py-2.5 px-2 text-center font-cairo font-bold w-24">
                        مشاريع
                      </th>
                      <th className="py-2.5 px-2 text-center font-cairo font-bold w-24 bg-slate-100">
                        المجموع
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {/* Row 1: Undergrad */}
                    <tr>
                      <td className="py-2.5 px-3 font-cairo font-semibold text-slate-800">
                        أولية / عملي + نظري
                      </td>
                      {DAY_KEYS.map((dk) => {
                        const hol = wCalc.dayHolidays[dk];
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
                              min={0}
                              step="0.5"
                              value={week.undergrad[dk]}
                              onChange={(e) =>
                                handleHourChange(idx, 'undergrad', dk, e.target.value)
                              }
                              className="w-16 text-center rounded-lg border border-slate-200 py-1.5 text-sm font-semibold tabular-nums focus:border-navy"
                            />
                          </td>
                        );
                      })}
                      <td className="p-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={week.undergrad.projects}
                          onChange={(e) =>
                            handleHourChange(idx, 'undergrad', 'projects', e.target.value)
                          }
                          className="w-16 text-center rounded-lg border border-slate-200 py-1.5 text-sm font-semibold tabular-nums focus:border-navy"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-center font-cairo font-extrabold text-navy bg-slate-50 tabular-nums">
                        {wCalc.undergradTotal}
                      </td>
                    </tr>

                    {/* Row 2: Masters */}
                    <tr>
                      <td className="py-2.5 px-3 font-cairo font-semibold text-slate-800">
                        <div className="flex items-center justify-between gap-2">
                          <span>ماجستير / نظري</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateWeek(idx, (w) => ({
                                ...w,
                                mastersMultiplierEnabled: !w.mastersMultiplierEnabled,
                              }))
                            }
                            className={`text-[10px] font-bold rounded-full px-2 py-0.5 border transition ${
                              week.mastersMultiplierEnabled
                                ? 'bg-navy text-white border-navy'
                                : 'bg-white text-slate-500 border-slate-300'
                            }`}
                            title="تفعيل أو إيقاف معامل ×2"
                          >
                            {week.mastersMultiplierEnabled ? '×2' : '×1'}
                          </button>
                        </div>
                      </td>
                      {DAY_KEYS.map((dk) => {
                        const hol = wCalc.dayHolidays[dk];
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
                              min={0}
                              step="0.5"
                              value={week.masters[dk]}
                              onChange={(e) =>
                                handleHourChange(idx, 'masters', dk, e.target.value)
                              }
                              className="w-16 text-center rounded-lg border border-slate-200 py-1.5 text-sm font-semibold tabular-nums focus:border-navy"
                            />
                          </td>
                        );
                      })}
                      <td className="p-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={week.masters.projects}
                          onChange={(e) =>
                            handleHourChange(idx, 'masters', 'projects', e.target.value)
                          }
                          className="w-16 text-center rounded-lg border border-slate-200 py-1.5 text-sm font-semibold tabular-nums focus:border-navy"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-center font-cairo font-extrabold text-navy bg-slate-50 tabular-nums">
                        {wCalc.mastersTotal}
                      </td>
                    </tr>

                    {/* Row 3: PhD */}
                    <tr>
                      <td className="py-2.5 px-3 font-cairo font-semibold text-slate-800">
                        <div className="flex items-center justify-between gap-2">
                          <span>دكتوراه / نظري</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateWeek(idx, (w) => ({
                                ...w,
                                phdMultiplierEnabled: !w.phdMultiplierEnabled,
                              }))
                            }
                            className={`text-[10px] font-bold rounded-full px-2 py-0.5 border transition ${
                              week.phdMultiplierEnabled
                                ? 'bg-navy text-white border-navy'
                                : 'bg-white text-slate-500 border-slate-300'
                            }`}
                            title="تفعيل أو إيقاف معامل ×2"
                          >
                            {week.phdMultiplierEnabled ? '×2' : '×1'}
                          </button>
                        </div>
                      </td>
                      {DAY_KEYS.map((dk) => {
                        const hol = wCalc.dayHolidays[dk];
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
                              min={0}
                              step="0.5"
                              value={week.phd[dk]}
                              onChange={(e) =>
                                handleHourChange(idx, 'phd', dk, e.target.value)
                              }
                              className="w-16 text-center rounded-lg border border-slate-200 py-1.5 text-sm font-semibold tabular-nums focus:border-navy"
                            />
                          </td>
                        );
                      })}
                      <td className="p-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={week.phd.projects}
                          onChange={(e) =>
                            handleHourChange(idx, 'phd', 'projects', e.target.value)
                          }
                          className="w-16 text-center rounded-lg border border-slate-200 py-1.5 text-sm font-semibold tabular-nums focus:border-navy"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-center font-cairo font-extrabold text-navy bg-slate-50 tabular-nums">
                        {wCalc.phdTotal}
                      </td>
                    </tr>

                    {/* Row 4: Supervision & Committees */}
                    <tr className="bg-slate-50/40">
                      <td className="py-2.5 px-3 font-cairo font-semibold text-slate-800">
                        الإشراف واللجان
                      </td>
                      <td colSpan={5} className="py-2 px-3">
                        <div className="flex flex-wrap items-center justify-center gap-4">
                          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                            <span>تربوي:</span>
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={week.supervision.educational}
                              onChange={(e) =>
                                handleSupervisionChange(idx, 'educational', e.target.value)
                              }
                              className="w-14 text-center rounded-lg border border-slate-200 bg-white py-1 text-xs font-semibold tabular-nums"
                            />
                          </label>
                          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                            <span>لجان:</span>
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={week.supervision.committees}
                              onChange={(e) =>
                                handleSupervisionChange(idx, 'committees', e.target.value)
                              }
                              className="w-14 text-center rounded-lg border border-slate-200 bg-white py-1 text-xs font-semibold tabular-nums"
                            />
                          </label>
                          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                            <span>أخرى:</span>
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={week.supervision.other}
                              onChange={(e) =>
                                handleSupervisionChange(idx, 'other', e.target.value)
                              }
                              className="w-14 text-center rounded-lg border border-slate-200 bg-white py-1 text-xs font-semibold tabular-nums"
                            />
                          </label>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-center text-[11px] text-slate-500">
                        تُضاف اللجان للأولية
                      </td>
                      <td className="py-2.5 px-2 text-center font-cairo font-extrabold text-navy bg-slate-50 tabular-nums">
                        {wCalc.supervisionTotal}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Week Live Formula Results */}
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-slate-700">
                    ساعات إضافية أولية = (المجموع{' '}
                    <strong className="tabular-nums">
                      {wCalc.undergradTotal + week.supervision.committees}
                    </strong>{' '}
                    - النصاب{' '}
                    <strong className="tabular-nums">{wCalc.effectiveQuota}</strong>) ={' '}
                    <strong className="text-navy tabular-nums">
                      {wCalc.payableUndergrad}
                    </strong>{' '}
                    ({formatIQD(wCalc.undergradAmount)} د.ع)
                  </span>
                  <span className="text-slate-700">
                    ساعات إضافية عليا:{' '}
                    <strong className="text-navy tabular-nums">
                      {wCalc.payablePostgrad}
                    </strong>{' '}
                    ({formatIQD(wCalc.postgradAmount)} د.ع)
                  </span>
                  {wCalc.isSpringOrSummerBreak && (
                    <span className="rounded-full bg-sky-50 border border-sky-200 text-sky-800 px-2.5 py-0.5 font-semibold">
                      عطلة ربيعية / صيفية (النصاب = 0)
                    </span>
                  )}
                  {wCalc.deficitDeductedFromPostgrad > 0 && (
                    <span className="rounded-full bg-amber-tint border border-amber/30 text-amber-deep px-2.5 py-0.5 font-semibold">
                      تم خصم عجز النصاب ({wCalc.deficitDeductedFromPostgrad} س) من العليا
                    </span>
                  )}
                </div>
                <span className="font-cairo font-bold text-slate-600 tabular-nums">
                  الأسعار المطبقة: {formatIQD(wCalc.effectiveUndergradRate)} /{' '}
                  {formatIQD(wCalc.effectivePostgradRate)} د.ع ({wCalc.effectiveTitle})
                </span>
              </div>
            </section>
          );
        })}
      </div>

      {/* Monthly Summary Table */}
      <section className="surface-card print-avoid-break overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-cairo font-bold text-base text-navy">
            خلاصة الأسابيع والمبلغ المستحق — {ARABIC_MONTHS[selectedMonth]} {sheet.year}
          </h2>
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
                <tr key={w.weekIndex}>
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

        <button
          type="button"
          onClick={onSubmitForAudit}
          className="no-print shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white px-5 py-3 text-sm font-cairo font-bold transition"
        >
          <Send className="w-4 h-4" />
          <span>اعتماد وإرسال للتدقيق المالي</span>
        </button>
      </section>

      {/* Official Attachments: 3 Notes, Weekly Schedule, Supervision Students, Signatures */}
      <section className="surface-card p-5 space-y-5 print-avoid-break">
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

        {/* Official Signature Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-200 text-sm font-cairo">
          <div className="space-y-3">
            <p className="font-bold text-navy">التدريسي: {professor.fullName}</p>
            <p className="text-slate-500">التوقيع: ........................................</p>
          </div>
          <div className="space-y-3">
            <p className="font-bold text-navy">
              رئيس القسم: {profile?.departmentHeadName || professor.fullName}
            </p>
            <p className="text-slate-500">التوقيع: ........................................</p>
          </div>
        </div>
      </section>
    </div>
  );
}
