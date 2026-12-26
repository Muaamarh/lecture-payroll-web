import { useState } from 'react';
import {
  CalendarDays,
  Check,
  FileSpreadsheet,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import {
  calculateMonth,
  createEmptyMonthlySheet,
  formatIQD,
  formatSheetId,
  HOLIDAY_LABELS,
  isFinancialAuditLocked,
} from '../shared/calculator';
import {
  ACADEMIC_TITLES,
  ARABIC_MONTHS,
  WEEK_ORDINALS,
  type AcademicTitle,
  type AuditStatusRecord,
  type CorrectionNote,
  type HolidayRecord,
  type HolidayType,
  type MonthlySheet,
  type ProfessorProfile,
  type SystemSettings,
  type UserRecord,
  type UserRole,
} from '../shared/types';
import {
  createId,
  formatDateTimeArabic,
  getAuditStatusMeta,
  getHolidayBadgeStyle,
  getRoleLabel,
  matchesSmartSearch,
} from '../utils/format';
import { KHAMAEL_ID } from '../shared/demo-seed';
import type { DepartmentExportRow } from '../services/excelExporter';
import { CorrectionNotesLog } from './CorrectionNotesLog';

type AdminTab = 'payroll' | 'settings' | 'comms' | 'users';

interface AdminPortalProps {
  currentUser: UserRecord;
  users: UserRecord[];
  profiles: ProfessorProfile[];
  sheets: MonthlySheet[];
  holidays: HolidayRecord[];
  settings: SystemSettings;
  auditStatuses: AuditStatusRecord[];
  correctionNotes: CorrectionNote[];
  year: number;
  searchQuery: string;
  onSaveUser: (user: UserRecord) => void;
  onSaveHoliday: (holiday: HolidayRecord) => void;
  onDeleteHoliday: (id: string) => void;
  onSaveSettings: (settings: SystemSettings) => void;
  onSendCorrectionNote: (professorId: string, month: number, weekIndex: number, content: string) => void;
  onSendBroadcastNote: (professorIds: string[], month: number, weekIndex: number, content: string) => void;
  onUnlockProfessorSheet: (professorId: string, month: number) => void;
  onUpdateCorrectionNote: (note: CorrectionNote, newContent: string) => void;
  onDeleteCorrectionNote: (note: CorrectionNote) => void;
  onExportDepartmentExcel: (rows: DepartmentExportRow[], month: number) => void;
}

export function AdminPortal({
  currentUser,
  users,
  profiles,
  sheets,
  holidays,
  settings,
  auditStatuses,
  correctionNotes,
  year,
  searchQuery,
  onSaveUser,
  onSaveHoliday,
  onDeleteHoliday,
  onSaveSettings,
  onSendCorrectionNote,
  onSendBroadcastNote,
  onUnlockProfessorSheet,
  onUpdateCorrectionNote,
  onDeleteCorrectionNote,
  onExportDepartmentExcel,
}: AdminPortalProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('payroll');
  const [selectedMonth, setSelectedMonth] = useState(12);

  // Edit user modal state (edit-only, email hidden)
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [uName, setUName] = useState('');
  const [uRole, setURole] = useState<UserRole>('PROFESSOR');
  const [uTitle, setUTitle] = useState<AcademicTitle>('أستاذ مساعد');
  const [uPosition, setUPosition] = useState('تدريسي');
  const [uQuota, setUQuota] = useState(8);

  // Users smart search & pagination state
  const [userSearch, setUserSearch] = useState('');
  const [userSuggestionsOpen, setUserSuggestionsOpen] = useState(false);
  const [usersVisibleLimit, setUsersVisibleLimit] = useState(25);

  // Holiday form state
  const [hTitle, setHTitle] = useState('');
  const [hDate, setHDate] = useState('2026-12-31');
  const [hEndDate, setHEndDate] = useState('2026-12-31');
  const [hType, setHType] = useState<HolidayType>('OFFICIAL');
  const [timerDays, setTimerDays] = useState(
    settings.auditLock?.autoLockAfterDays ?? 30,
  );
  const lockState = isFinancialAuditLocked(settings);

  // Faculty list (includes teaching admins such as Head of Department)
  const professors = users
    .filter((u) => u.role === 'PROFESSOR' || u.role === 'ADMIN')
    .sort((a, b) => {
      if (a.id === KHAMAEL_ID) return -1;
      if (b.id === KHAMAEL_ID) return 1;
      return a.fullName.localeCompare(b.fullName, 'ar');
    });

  // Comms state (smart search autocomplete + broadcast "إرسال للجميع")
  const broadcastTargets = professors.filter(
    (p) => p.id !== currentUser.id && p.active,
  );
  const selectableCommsProfessors = professors.filter((p) => p.id !== currentUser.id);
  const commsPool = selectableCommsProfessors.length > 0 ? selectableCommsProfessors : professors;

  const [commsRecipientMode, setCommsRecipientMode] = useState<'single' | 'all'>('single');
  const [commsProfId, setCommsProfId] = useState(commsPool[0]?.id ?? '');
  const [commsSearch, setCommsSearch] = useState('');
  const [commsSuggestionsOpen, setCommsSuggestionsOpen] = useState(false);
  const [commsWeek, setCommsWeek] = useState(1);
  const [commsNote, setCommsNote] = useState('');

  const commsSearchMatches = commsPool.filter((p) =>
    matchesSmartSearch(`${p.fullName} ${p.academicTitle} ${p.position}`, commsSearch),
  );
  const visibleCommsSuggestions = commsSearchMatches.slice(0, 8);
  const selectedCommsProf =
    commsPool.find((p) => p.id === commsProfId) ?? commsPool[0];

  // Sorted & filtered users for Users Management tab
  const sortedUsers = [...users].sort((a, b) => {
    if (a.id === 'prof-khamael') return -1;
    if (b.id === 'prof-khamael') return 1;
    return a.fullName.localeCompare(b.fullName, 'ar');
  });
  const filteredUsers = sortedUsers.filter((u) =>
    matchesSmartSearch(
      `${u.fullName} ${u.academicTitle} ${u.position} ${getRoleLabel(u.role)}`,
      userSearch,
    ),
  );
  const userSearchSuggestions = filteredUsers.slice(0, 6);
  const displayedUsers = userSearch.trim()
    ? filteredUsers.slice(0, 50)
    : filteredUsers.slice(0, usersVisibleLimit);

  // Consolidated department payroll rows
  const payrollRows: DepartmentExportRow[] = professors
    .filter((p) => {
      if (!searchQuery.trim()) return true;
      return matchesSmartSearch(
        `${p.fullName} ${p.academicTitle} ${p.department}`,
        searchQuery,
      );
    })
    .map((prof) => {
      const profile = profiles.find((pr) => pr.userId === prof.id);
      const sheetId = formatSheetId(prof.id, year, selectedMonth);
      const sheet =
        sheets.find((s) => s.id === sheetId) ??
        createEmptyMonthlySheet(prof.id, year, selectedMonth);
      const calc = calculateMonth(sheet, {
        weeklyQuota: prof.weeklyQuota,
        academicTitle: prof.academicTitle,
        rates: settings.rates,
        holidays,
        autoDeductHolidays: profile?.autoDeductHolidays ?? true,
      });
      const audit = auditStatuses.find((a) => a.id === sheetId);
      return {
        professor: prof,
        undergradHours: calc.totalPayableUndergrad,
        postgradHours: calc.totalPayablePostgrad,
        deductedHolidays: calc.totalDeductedHolidayDays,
        totalAmount: calc.grandTotal,
        lastSyncedAt: prof.lastSyncedAt,
        status: audit?.status ?? 'PENDING_REVIEW',
      };
    });

  const totals = payrollRows.reduce(
    (acc, r) => ({
      ug: acc.ug + r.undergradHours,
      pg: acc.pg + r.postgradHours,
      hol: acc.hol + r.deductedHolidays,
      amount: acc.amount + r.totalAmount,
    }),
    { ug: 0, pg: 0, hol: 0, amount: 0 },
  );

  const openEditUserModal = (user: UserRecord) => {
    setEditingUser(user);
    setUName(user.fullName);
    setURole(user.role);
    setUTitle(user.academicTitle);
    setUPosition(user.position);
    setUQuota(user.weeklyQuota);
    setUserModalOpen(true);
  };

  const handleSubmitUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !uName.trim()) return;
    const now = new Date().toISOString();
    const record: UserRecord = {
      ...editingUser,
      fullName: uName.trim(),
      role: editingUser.id === currentUser.id ? editingUser.role : uRole,
      academicTitle: uTitle,
      position: uPosition.trim(),
      weeklyQuota: Math.max(0, Number(uQuota) || 0),
      updatedAt: now,
    };
    onSaveUser(record);
    setUserModalOpen(false);
  };

  const handleInlineRoleChange = (user: UserRecord, nextRole: UserRole) => {
    if (user.id === currentUser.id) return;
    let nextPosition = user.position;
    if (nextRole === 'ADMIN' && (user.position === 'تدريسي' || user.position === 'مدقق مالي')) {
      nextPosition = 'رئيس قسم';
    } else if (nextRole === 'ACCOUNTANT' && (user.position === 'تدريسي' || user.position === 'رئيس قسم')) {
      nextPosition = 'مدقق مالي';
    } else if (nextRole === 'PROFESSOR' && (user.position === 'مدقق مالي' || user.position === 'رئيس قسم')) {
      nextPosition = 'تدريسي';
    }
    onSaveUser({
      ...user,
      role: nextRole,
      position: nextPosition,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hTitle.trim() || !hDate) return;
    onSaveHoliday({
      id: createId('hol'),
      title: hTitle.trim(),
      date: hDate,
      endDate: hEndDate && hEndDate >= hDate ? hEndDate : hDate,
      type: hType,
      updatedAt: new Date().toISOString(),
    });
    setHTitle('');
  };

  const handleRateChange = (
    title: AcademicTitle,
    field: 'undergrad' | 'postgrad',
    value: string,
  ) => {
    const num = Math.max(0, Number(value) || 0);
    onSaveSettings({
      ...settings,
      rates: {
        ...settings.rates,
        [title]: {
          ...settings.rates[title],
          [field]: num,
        },
      },
    });
  };

  const handleSendComms = () => {
    const trimmed = commsNote.trim();
    if (!trimmed) return;
    if (commsRecipientMode === 'all') {
      if (broadcastTargets.length === 0) return;
      onSendBroadcastNote(
        broadcastTargets.map((p) => p.id),
        selectedMonth,
        commsWeek,
        trimmed,
      );
    } else if (selectedCommsProf) {
      onSendCorrectionNote(selectedCommsProf.id, selectedMonth, commsWeek, trimmed);
    }
    setCommsNote('');
  };

  return (
    <div className="space-y-5 animate-rise">
      <div>
        <h1 className="font-cairo font-extrabold text-xl sm:text-2xl text-navy">
          رئاسة القسم وتجميع المستحقات
        </h1>
      </div>

      {/* 4 Tabs Navigation — exact RTL order requested */}
      <div className="no-print flex items-center gap-2 overflow-x-auto whitespace-nowrap border-b border-slate-200 pb-3">
        {(
          [
            { id: 'payroll', label: 'كشف مستحقات القسم', icon: FileSpreadsheet },
            { id: 'settings', label: 'العطل وجدول الأجور', icon: CalendarDays },
            { id: 'comms', label: 'التبليغات والمراسلات', icon: MessageSquare },
            { id: 'users', label: 'إدارة المستخدمين', icon: Users },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-cairo font-bold transition ${
                active
                  ? 'bg-navy text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Department Consolidated Payroll */}
      {activeTab === 'payroll' && (
        <div className="space-y-5">
          <section className="surface-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="font-cairo font-bold text-base text-navy">
                    كشف مستحقات التدريسيين
                  </h2>
                  <span className="inline-flex items-center justify-center whitespace-nowrap text-[11px] font-bold bg-white border border-slate-200 px-3 py-0.5 rounded-full text-navy tabular-nums">
                    {payrollRows.length} تدريسيين
                  </span>
                </div>

                <select
                  aria-label="اختيار الشهر"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="no-print rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-cairo font-bold text-navy"
                >
                  {Object.entries(ARABIC_MONTHS).map(([num, label]) => (
                    <option key={num} value={num}>
                      {label} {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-navy-tint/60 border-b border-slate-200 text-navy text-xs">
                    <th className="py-3 px-4 text-right font-cairo font-bold">اسم التدريسي</th>
                    <th className="py-3 px-2 text-center font-cairo font-bold">اللقب العلمي</th>
                    <th className="py-3 px-2 text-center font-cairo font-bold">المنصب</th>
                    <th className="py-3 px-2 text-center font-cairo font-bold">الأولية</th>
                    <th className="py-3 px-2 text-center font-cairo font-bold">العليا</th>
                    <th className="py-3 px-2 text-center font-cairo font-bold">أيام العطل</th>
                    <th className="py-3 px-2 text-center font-cairo font-bold">صافي المستحق</th>
                    <th className="py-3 px-2 text-center font-cairo font-bold">آخر مزامنة</th>
                    <th className="py-3 px-3 text-center font-cairo font-bold">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {payrollRows.map((row) => {
                    const st = getAuditStatusMeta(row.status);
                    return (
                      <tr key={row.professor.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-cairo font-bold text-slate-900">
                          {row.professor.fullName}
                        </td>
                        <td className="py-3 px-2 text-center text-slate-700">
                          {row.professor.academicTitle}
                        </td>
                        <td className="py-3 px-2 text-center text-slate-600">
                          {row.professor.position}
                        </td>
                        <td className="py-3 px-2 text-center tabular-nums">
                          {row.undergradHours} س
                        </td>
                        <td className="py-3 px-2 text-center tabular-nums">
                          {row.postgradHours} س
                        </td>
                        <td className="py-3 px-2 text-center tabular-nums text-slate-600">
                          {row.deductedHolidays} يوم
                        </td>
                        <td className="py-3 px-2 text-center tabular-nums font-cairo font-extrabold text-navy">
                          {formatIQD(row.totalAmount)} د.ع
                        </td>
                        <td className="py-3 px-2 text-center text-[11px] text-slate-500">
                          {formatDateTimeArabic(row.lastSyncedAt)}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                            >
                              {st.label}
                            </span>
                            {row.professor.id !== currentUser.id &&
                              row.status !== 'CORRECTION_REQUIRED' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUnlockProfessorSheet(row.professor.id, selectedMonth)
                                  }
                                  className="inline-flex items-center gap-1 text-[10px] font-cairo font-bold text-navy hover:underline whitespace-nowrap"
                                >
                                  <Unlock className="w-3 h-3" />
                                  <span>فتح التعديل</span>
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-cairo font-bold text-navy tabular-nums">
                المجموع الإجمالي: {payrollRows.length} تدريسيين | {totals.ug} ساعة أولية |{' '}
                {totals.pg} ساعة عليا | {totals.hol} أيام عطل | صافي المبلغ المستحق:{' '}
                <span className="text-emerald-deep">
                  {formatIQD(totals.amount)} د.ع
                </span>
              </p>

              <div className="no-print flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onExportDepartmentExcel(payrollRows, selectedMonth)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald hover:bg-emerald-deep text-white px-4 py-2 text-xs font-cairo font-bold"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>تصدير كشف القسم (Excel)</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Holidays & Rates */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Rate Table */}
          <section className="xl:col-span-5 surface-card p-5 space-y-4">
            <div>
              <h2 className="font-cairo font-bold text-base text-navy">
                جدول الأجور الرسمية حسب اللقب العلمي
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                أي تعديل يُطبَّق فوراً على جميع الحسابات والاستمارات غير المقفلة بترقية خاصة.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                العام الدراسي المعتمد
              </label>
              <input
                type="text"
                value={settings.academicYear}
                onChange={(e) =>
                  onSaveSettings({ ...settings, academicYear: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-cairo font-bold text-navy tabular-nums"
              />
            </div>

            <div className="space-y-3">
              {ACADEMIC_TITLES.map((title) => (
                <div
                  key={title}
                  className="rounded-xl bg-slate-50 border border-slate-200 p-3 grid grid-cols-12 gap-2 items-center"
                >
                  <span className="col-span-4 font-cairo font-bold text-xs text-navy">
                    {title}
                  </span>
                  <div className="col-span-4">
                    <label className="block text-[10px] text-slate-500 mb-0.5">
                      أولية (د.ع)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={settings.rates[title].undergrad}
                      onChange={(e) =>
                        handleRateChange(title, 'undergrad', e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div className="col-span-4">
                    <label className="block text-[10px] text-slate-500 mb-0.5">
                      عليا (د.ع)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={settings.rates[title].postgrad}
                      onChange={(e) =>
                        handleRateChange(title, 'postgrad', e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Financial Audit Lock & Auto-Lock Monthly Timer */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-cairo font-bold text-sm text-navy">
                  قفل بوابة التدقيق المالي (الحسابات)
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                    lockState.locked
                      ? 'bg-danger-tint text-danger-deep border-danger/25'
                      : 'bg-emerald-tint text-emerald-deep border-emerald/25'
                  }`}
                >
                  {lockState.locked ? 'مقفلة حالياً' : 'مفتوحة للتدقيق'}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onSaveSettings({
                    ...settings,
                    auditLock: {
                      manualLocked: !lockState.locked,
                      autoLockAfterDays: settings.auditLock?.autoLockAfterDays ?? null,
                      autoLockStartedAt: !lockState.locked
                        ? null
                        : settings.auditLock?.autoLockStartedAt ?? null,
                      updatedBy: currentUser.fullName,
                      updatedAt: new Date().toISOString(),
                    },
                  })
                }
                className={`w-full rounded-xl py-2.5 px-4 text-xs font-cairo font-bold transition ${
                  lockState.locked
                    ? 'bg-emerald hover:bg-emerald-deep text-white'
                    : 'bg-danger hover:bg-danger-deep text-white'
                }`}
              >
                {lockState.locked
                  ? 'فتح بوابة الحسابات الآن'
                  : 'قفل بوابة الحسابات يدوياً الآن'}
              </button>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <label className="block text-xs font-cairo font-bold text-slate-700">
                  مؤقت القفل التلقائي (افتراضياً: 30 يوماً / شهر واحد)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={timerDays}
                    onChange={(e) => setTimerDays(Math.max(1, Number(e.target.value) || 30))}
                    className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums"
                  />
                  <span className="text-xs text-slate-600">يوم</span>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveSettings({
                        ...settings,
                        auditLock: {
                          manualLocked: false,
                          autoLockAfterDays: timerDays,
                          autoLockStartedAt: new Date().toISOString(),
                          updatedBy: currentUser.fullName,
                          updatedAt: new Date().toISOString(),
                        },
                      })
                    }
                    className="flex-1 rounded-lg bg-navy hover:bg-navy-deep text-white py-1.5 px-3 text-xs font-cairo font-bold"
                  >
                    تفعيل المؤقت
                  </button>
                  {settings.auditLock?.autoLockAfterDays && (
                    <button
                      type="button"
                      onClick={() =>
                        onSaveSettings({
                          ...settings,
                          auditLock: {
                            manualLocked: false,
                            autoLockAfterDays: null,
                            autoLockStartedAt: null,
                            updatedBy: currentUser.fullName,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white hover:bg-slate-100 py-1.5 px-2.5 text-xs text-slate-700"
                    >
                      إيقاف
                    </button>
                  )}
                </div>
                {lockState.remainingDays !== null && !lockState.locked && (
                  <p className="text-[11px] text-amber-deep font-medium">
                    المؤقت نشط: ستُقفل البوابة تلقائياً بعد {lockState.remainingDays} يوم.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Unified Holidays Management */}
          <section className="xl:col-span-7 surface-card p-5 space-y-4">
            <h2 className="font-cairo font-bold text-base text-navy">
              تقويم العطل الرسمية العراقية والأعياد والامتحانات الموحد
            </h2>

            <form
              onSubmit={handleAddHoliday}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
            >
              <div className="sm:col-span-4">
                <label className="block text-[11px] text-slate-600 mb-1">
                  اسم العطلة / المناسبة
                </label>
                <input
                  type="text"
                  required
                  value={hTitle}
                  onChange={(e) => setHTitle(e.target.value)}
                  placeholder="مثال: عطلة طارئة"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-slate-600 mb-1">من</label>
                <input
                  type="date"
                  value={hDate}
                  onChange={(e) => setHDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2 py-2 text-xs tabular-nums"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-slate-600 mb-1">إلى</label>
                <input
                  type="date"
                  value={hEndDate}
                  onChange={(e) => setHEndDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2 py-2 text-xs tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <select
                  aria-label="نوع العطلة"
                  value={hType}
                  onChange={(e) => setHType(e.target.value as HolidayType)}
                  className="w-full rounded-xl border border-slate-300 px-2 py-2 text-xs bg-white"
                >
                  {Object.entries(HOLIDAY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="sm:col-span-12 rounded-xl bg-navy hover:bg-navy-deep text-white py-2 text-xs font-cairo font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة عطلة وتعميمها على جميع التدريسيين</span>
              </button>
            </form>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {[...holidays]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-cairo font-bold text-slate-800">
                        {h.title}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getHolidayBadgeStyle(h.type)}`}
                      >
                        {HOLIDAY_LABELS[h.type]}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-slate-500 tabular-nums">
                        {h.date === h.endDate ? h.date : `${h.date} ← ${h.endDate}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteHoliday(h.id)}
                        className="text-slate-400 hover:text-danger p-1"
                        aria-label={`حذف ${h.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: Central Communications (Smart Search + Broadcast "إرسال للجميع") */}
      {activeTab === 'comms' && (
        <div className="space-y-4">
          {/* Recipient Selection Card */}
          <section className="surface-card p-4 space-y-3">
            <h2 className="font-cairo font-bold text-sm text-navy">
              اختيار المستلم
            </h2>

            {/* 2-button mode toggle */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCommsRecipientMode('single')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-cairo font-bold transition ${
                  commsRecipientMode === 'single'
                    ? 'bg-navy text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Search className="w-4 h-4 shrink-0" />
                <span>تدريسي محدد</span>
              </button>

              <button
                type="button"
                onClick={() => setCommsRecipientMode('all')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-cairo font-bold transition ${
                  commsRecipientMode === 'all'
                    ? 'bg-emerald text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>إرسال للجميع ({broadcastTargets.length})</span>
              </button>
            </div>

            {commsRecipientMode === 'all' ? (
              <div className="rounded-xl bg-emerald-tint border border-emerald/25 px-3.5 py-2.5 text-xs sm:text-sm font-cairo font-bold text-emerald-deep">
                سيتم إرسال التبليغ إلى جميع التدريسيين في القسم ({broadcastTargets.length} تدريسي) دفعة واحدة.
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* Smart Search Autocomplete */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={commsSearch}
                    onFocus={() => setCommsSuggestionsOpen(true)}
                    onChange={(e) => {
                      setCommsSearch(e.target.value);
                      setCommsSuggestionsOpen(true);
                    }}
                    placeholder="ابحث باسم التدريسي (اكتب أي حرف للاقتراحات)..."
                    className="w-full rounded-xl border border-slate-300 bg-white pr-9 pl-9 py-2.5 text-xs sm:text-sm font-cairo font-bold text-navy placeholder:text-slate-400 focus:border-navy transition"
                  />
                  {commsSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setCommsSearch('');
                        setCommsSuggestionsOpen(false);
                      }}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
                      aria-label="مسح البحث"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {commsSuggestionsOpen && commsSearch.trim().length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden divide-y divide-slate-100">
                    {visibleCommsSuggestions.length === 0 ? (
                      <p className="px-3.5 py-3 text-xs text-slate-500 text-center">
                        لا يوجد تدريسي يطابق «{commsSearch}»
                      </p>
                    ) : (
                      <>
                        {visibleCommsSuggestions.map((p) => {
                          const openCount = correctionNotes.filter(
                            (n) => n.professorId === p.id && n.status === 'OPEN',
                          ).length;
                          const isSelected = selectedCommsProf?.id === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setCommsProfId(p.id);
                                setCommsSearch('');
                                setCommsSuggestionsOpen(false);
                              }}
                              className={`w-full text-right px-3.5 py-2.5 flex items-center justify-between gap-2 transition ${
                                isSelected
                                  ? 'bg-navy-tint text-navy'
                                  : 'hover:bg-slate-50 text-slate-800'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isSelected && <Check className="w-4 h-4 text-navy shrink-0" />}
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm font-cairo font-bold truncate">
                                    {p.fullName}
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">
                                    {p.academicTitle}
                                  </p>
                                </div>
                              </div>
                              {openCount > 0 && (
                                <span className="shrink-0 bg-danger text-white text-[10px] font-bold rounded-full px-2 py-0.5 tabular-nums">
                                  {openCount}
                                </span>
                              )}
                            </button>
                          );
                        })}
                        {commsSearchMatches.length > 8 && (
                          <div className="px-3.5 py-2 bg-slate-50 text-[11px] text-slate-500 text-center">
                            عرض 8 من أصل {commsSearchMatches.length} — اكتب حرفاً إضافياً لتضييق البحث
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {selectedCommsProf && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-navy-tint border border-navy/15 px-3.5 py-2 text-xs">
                    <span className="text-slate-600">المستلم المحدد:</span>
                    <span className="font-cairo font-bold text-navy">
                      {selectedCommsProf.fullName}
                    </span>
                    <span className="rounded-full bg-white border border-navy/15 px-2 py-0.5 text-[11px] text-navy">
                      {selectedCommsProf.academicTitle}
                    </span>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Send Notification Card */}
          <section className="surface-card p-4 space-y-3">
            <h3 className="font-cairo font-bold text-sm text-navy">
              {commsRecipientMode === 'all'
                ? `إرسال تبليغ رسمي إلى جميع التدريسيين (${broadcastTargets.length})`
                : `إرسال تبليغ تعديل رسمي إلى ${selectedCommsProf?.fullName ?? ''}`}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                aria-label="الشهر"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="sm:col-span-3 rounded-xl border border-slate-300 px-2.5 py-2 text-xs bg-white"
              >
                {Object.entries(ARABIC_MONTHS).map(([n, lbl]) => (
                  <option key={n} value={n}>
                    {lbl}
                  </option>
                ))}
              </select>
              <select
                aria-label="الأسبوع"
                value={commsWeek}
                onChange={(e) => setCommsWeek(Number(e.target.value))}
                className="sm:col-span-3 rounded-xl border border-slate-300 px-2.5 py-2 text-xs bg-white"
              >
                {[1, 2, 3, 4, 5].map((w) => (
                  <option key={w} value={w}>
                    الأسبوع {WEEK_ORDINALS[w - 1]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={commsNote}
                onChange={(e) => setCommsNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSendComms();
                  }
                }}
                placeholder="نص ملاحظة التعديل..."
                className="sm:col-span-4 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleSendComms}
                className={`sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl text-white px-3 py-2 text-xs font-cairo font-bold transition ${
                  commsRecipientMode === 'all'
                    ? 'bg-emerald hover:bg-emerald-deep'
                    : 'bg-navy hover:bg-navy-deep'
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{commsRecipientMode === 'all' ? 'إرسال للجميع' : 'إرسال'}</span>
              </button>
            </div>
          </section>

          <CorrectionNotesLog
            notes={correctionNotes}
            professors={professors}
            onUpdateNote={onUpdateCorrectionNote}
            onDeleteNote={onDeleteCorrectionNote}
          />
        </div>
      )}

      {/* TAB 4: Users Management (Smart Search, Email-free, Exact 5 Columns) */}
      {activeTab === 'users' && (
        <section className="surface-card overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-cairo font-bold text-base text-navy">
                  إدارة المستخدمين
                </h2>
                <span className="inline-flex items-center justify-center whitespace-nowrap text-[11px] font-bold bg-white border border-slate-200 px-3 py-0.5 rounded-full text-navy tabular-nums">
                  {filteredUsers.length} مستخدم
                </span>
              </div>
            </div>

            {/* Smart Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onFocus={() => setUserSuggestionsOpen(true)}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setUserSuggestionsOpen(true);
                }}
                placeholder="ابحث باسم التدريسي أو اللقب العلمي أو الدور للتعديل..."
                className="w-full rounded-xl border border-slate-300 bg-white pr-9 pl-9 py-2.5 text-xs sm:text-sm font-cairo font-bold text-navy placeholder:text-slate-400 focus:border-navy transition"
              />
              {userSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setUserSearch('');
                    setUserSuggestionsOpen(false);
                  }}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
                  aria-label="مسح البحث"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Live Autocomplete Suggestions */}
            {userSuggestionsOpen && userSearch.trim().length > 0 && userSearchSuggestions.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden divide-y divide-slate-100">
                {userSearchSuggestions.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setUserSearch(u.fullName);
                      setUserSuggestionsOpen(false);
                    }}
                    className="w-full text-right px-3.5 py-2 flex items-center justify-between gap-2 hover:bg-slate-50 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-cairo font-bold text-navy truncate">
                        {u.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {u.academicTitle} • {getRoleLabel(u.role)}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] font-cairo font-bold text-navy/80">
                      اختيار
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Exact 5 Columns: الاسم | اللقب العلمي | الدور | النصاب | الحالة */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-xs sm:text-sm">
              <thead>
                <tr className="bg-navy-tint/60 border-b border-slate-200 text-navy text-xs">
                  <th className="py-2.5 px-4 text-right font-cairo font-bold">الاسم</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">اللقب العلمي</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">الدور</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">النصاب</th>
                  <th className="py-2.5 px-3 text-center font-cairo font-bold">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {displayedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                      لا يوجد مستخدم يطابق «{userSearch}»
                    </td>
                  </tr>
                ) : (
                  displayedUsers.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-cairo font-bold text-slate-900 truncate">
                                {u.fullName}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {u.position}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openEditUserModal(u)}
                              aria-label={`تعديل بيانات ${u.fullName}`}
                              title="تعديل البيانات"
                              className="shrink-0 p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-navy-tint text-navy transition"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>

                        <td className="py-3 px-2 text-center">
                          <select
                            aria-label={`اللقب العلمي لـ ${u.fullName}`}
                            value={u.academicTitle}
                            onChange={(e) =>
                              onSaveUser({
                                ...u,
                                academicTitle: e.target.value as AcademicTitle,
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-cairo font-bold text-navy focus:border-navy"
                          >
                            {ACADEMIC_TITLES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3 px-2 text-center">
                          <select
                            aria-label={`دور ${u.fullName}`}
                            disabled={isSelf}
                            value={u.role}
                            onChange={(e) =>
                              handleInlineRoleChange(u, e.target.value as UserRole)
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-cairo font-bold text-navy focus:border-navy disabled:opacity-60 disabled:bg-slate-100"
                          >
                            <option value="PROFESSOR">تدريسي</option>
                            <option value="ACCOUNTANT">مدقق مالي</option>
                            <option value="ADMIN">رئيس القسم / أدمن</option>
                          </select>
                        </td>

                        <td className="py-3 px-2 text-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={24}
                            aria-label={`النصاب الأسبوعي لـ ${u.fullName}`}
                            value={u.weeklyQuota}
                            onChange={(e) =>
                              onSaveUser({
                                ...u,
                                weeklyQuota: Math.max(0, Number(e.target.value) || 0),
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            className="w-16 text-center rounded-lg border border-slate-300 bg-white py-1 text-xs tabular-nums focus:border-navy"
                          />
                        </td>

                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              onSaveUser({
                                ...u,
                                active: !u.active,
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            className={`rounded-full px-3 py-1 text-[11px] font-bold border transition disabled:opacity-60 disabled:cursor-not-allowed ${
                              u.active
                                ? 'bg-emerald-tint text-emerald-deep border-emerald/25 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-500 border-slate-300 hover:bg-slate-200'
                            }`}
                          >
                            {u.active ? 'مفعّل' : 'معطّل'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {!userSearch.trim() && filteredUsers.length > usersVisibleLimit && (
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-center">
              <button
                type="button"
                onClick={() => setUsersVisibleLimit((prev) => prev + 25)}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 py-2 text-xs font-cairo font-bold text-navy transition"
              >
                عرض المزيد ({filteredUsers.length - usersVisibleLimit} متبقي)
              </button>
            </div>
          )}
        </section>
      )}

      {/* Edit User Modal (Edit-only, NO email field) */}
      {userModalOpen && editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md surface-elevated p-5 space-y-4 animate-rise">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-cairo font-bold text-base text-navy">
                تعديل بيانات المستخدم
              </h3>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitUser} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={uName}
                  onChange={(e) => setUName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    الدور والصلاحية
                  </label>
                  <select
                    disabled={editingUser.id === currentUser.id}
                    value={uRole}
                    onChange={(e) => setURole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white disabled:opacity-60 disabled:bg-slate-100"
                  >
                    <option value="PROFESSOR">تدريسي</option>
                    <option value="ACCOUNTANT">مدقق مالي</option>
                    <option value="ADMIN">رئيس القسم / أدمن</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    اللقب العلمي
                  </label>
                  <select
                    value={uTitle}
                    onChange={(e) => setUTitle(e.target.value as AcademicTitle)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {ACADEMIC_TITLES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    المنصب
                  </label>
                  <input
                    type="text"
                    value={uPosition}
                    onChange={(e) => setUPosition(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    النصاب الأسبوعي
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={uQuota}
                    onChange={(e) => setUQuota(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-cairo font-semibold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-navy text-white px-5 py-2 text-xs font-cairo font-bold"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
