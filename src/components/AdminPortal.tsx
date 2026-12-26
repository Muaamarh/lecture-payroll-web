import { useState } from 'react';
import {
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MessageSquare,
  Plus,
  Printer,
  Send,
  Trash2,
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
  type ChatMessage,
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
  formatTimeArabic,
  getAuditStatusMeta,
  getHolidayBadgeStyle,
  getRoleLabel,
} from '../utils/format';
import type { DepartmentExportRow } from '../services/excelExporter';

type AdminTab = 'payroll' | 'users' | 'settings' | 'comms';

interface AdminPortalProps {
  currentUser: UserRecord;
  users: UserRecord[];
  profiles: ProfessorProfile[];
  sheets: MonthlySheet[];
  holidays: HolidayRecord[];
  settings: SystemSettings;
  auditStatuses: AuditStatusRecord[];
  correctionNotes: CorrectionNote[];
  messages: ChatMessage[];
  year: number;
  searchQuery: string;
  onSaveUser: (user: UserRecord) => void;
  onSaveHoliday: (holiday: HolidayRecord) => void;
  onDeleteHoliday: (id: string) => void;
  onSaveSettings: (settings: SystemSettings) => void;
  onSendCorrectionNote: (professorId: string, month: number, weekIndex: number, content: string) => void;
  onSendMessage: (professorId: string, content: string) => void;
  onExportDepartmentExcel: (rows: DepartmentExportRow[], month: number) => void;
  onPrintPdf: () => void;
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
  messages,
  year,
  searchQuery,
  onSaveUser,
  onSaveHoliday,
  onDeleteHoliday,
  onSaveSettings,
  onSendCorrectionNote,
  onSendMessage,
  onExportDepartmentExcel,
  onPrintPdf,
}: AdminPortalProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('payroll');
  const [selectedMonth, setSelectedMonth] = useState(12);

  // User modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uRole, setURole] = useState<UserRole>('PROFESSOR');
  const [uTitle, setUTitle] = useState<AcademicTitle>('أستاذ مساعد');
  const [uPosition, setUPosition] = useState('تدريسي');
  const [uQuota, setUQuota] = useState(8);

  // Holiday form state
  const [hTitle, setHTitle] = useState('');
  const [hDate, setHDate] = useState('2026-12-31');
  const [hEndDate, setHEndDate] = useState('2026-12-31');
  const [hType, setHType] = useState<HolidayType>('OFFICIAL');
  const [timerDays, setTimerDays] = useState(
    settings.auditLock?.autoLockAfterDays ?? 30,
  );
  const lockState = isFinancialAuditLocked(settings);

  // Comms state
  const professors = users
    .filter((u) => u.role === 'PROFESSOR')
    .sort((a, b) => {
      if (a.id === 'prof-khamael') return -1;
      if (b.id === 'prof-khamael') return 1;
      return a.fullName.localeCompare(b.fullName, 'ar');
    });
  const [commsProfId, setCommsProfId] = useState(professors[0]?.id ?? '');
  const [commsWeek, setCommsWeek] = useState(1);
  const [commsNote, setCommsNote] = useState('');
  const [commsChat, setCommsChat] = useState('');

  // Consolidated department payroll rows
  const payrollRows: DepartmentExportRow[] = professors
    .filter((p) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.academicTitle.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q)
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

  const openNewUserModal = () => {
    setEditingUser(null);
    setUName('');
    setUEmail('');
    setURole('PROFESSOR');
    setUTitle('أستاذ مساعد');
    setUPosition('تدريسي');
    setUQuota(8);
    setUserModalOpen(true);
  };

  const openEditUserModal = (user: UserRecord) => {
    setEditingUser(user);
    setUName(user.fullName);
    setUEmail(user.email);
    setURole(user.role);
    setUTitle(user.academicTitle);
    setUPosition(user.position);
    setUQuota(user.weeklyQuota);
    setUserModalOpen(true);
  };

  const handleSubmitUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uName.trim() || !uEmail.trim()) return;
    const now = new Date().toISOString();
    const record: UserRecord = editingUser
      ? {
          ...editingUser,
          fullName: uName.trim(),
          email: uEmail.trim().toLowerCase(),
          role: uRole,
          academicTitle: uTitle,
          position: uPosition.trim(),
          weeklyQuota: Math.max(0, Number(uQuota) || 0),
          updatedAt: now,
        }
      : {
          id: createId(uRole === 'PROFESSOR' ? 'prof' : 'usr'),
          firebaseUid: null,
          email: uEmail.trim().toLowerCase(),
          fullName: uName.trim(),
          role: uRole,
          academicTitle: uTitle,
          position: uPosition.trim(),
          department: currentUser.department || 'قسم علوم الحاسوب',
          college: currentUser.college || 'كلية العلوم',
          university: currentUser.university || 'جامعة النهرين',
          weeklyQuota: Math.max(0, Number(uQuota) || 0),
          active: true,
          lastSyncedAt: null,
          updatedAt: now,
        };
    onSaveUser(record);
    setUserModalOpen(false);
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

  const selectedCommsProf =
    professors.find((p) => p.id === commsProfId) ?? professors[0];
  const profNotes = correctionNotes.filter(
    (n) => n.professorId === selectedCommsProf?.id,
  );
  const profMessages = messages
    .filter((m) => m.professorId === selectedCommsProf?.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return (
    <div className="space-y-5 animate-rise">
      <div>
        <h1 className="font-cairo font-extrabold text-xl sm:text-2xl text-navy">
          رئاسة القسم وتجميع المستحقات
        </h1>
      </div>

      {/* 4 Tabs Navigation — single swipeable row on mobile, full row on desktop */}
      <div className="no-print flex items-center gap-2 overflow-x-auto whitespace-nowrap border-b border-slate-200 pb-3">
        {(
          [
            { id: 'payroll', label: 'كشف مستحقات القسم', icon: FileSpreadsheet },
            { id: 'users', label: 'إدارة المستخدمين والأدوار', icon: Users },
            { id: 'settings', label: 'العطل وجدول الأجور', icon: CalendarDays },
            { id: 'comms', label: 'التبليغات والمراسلات', icon: MessageSquare },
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

      {/* TAB 1: Department Consolidated Payroll (mirrors IMG_0276) */}
      {activeTab === 'payroll' && (
        <div className="space-y-5">
          {/* Consolidated Table */}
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
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                          >
                            {st.label}
                          </span>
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
                <button
                  type="button"
                  onClick={onPrintPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-danger hover:bg-danger-deep text-white px-4 py-2 text-xs font-cairo font-bold"
                >
                  <Printer className="w-4 h-4" />
                  <span>تصدير تقرير موحد (PDF)</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Users & Roles Management */}
      {activeTab === 'users' && (
        <section className="surface-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-cairo font-bold text-base text-navy">
              حسابات المستخدمين والأدوار ({users.length})
            </h2>
            <button
              type="button"
              onClick={openNewUserModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy hover:bg-navy-deep text-white px-4 py-2 text-xs font-cairo font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة مستخدم</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-xs sm:text-sm">
              <thead>
                <tr className="bg-navy-tint/60 border-b border-slate-200 text-navy text-xs">
                  <th className="py-2.5 px-4 text-right font-cairo font-bold">الاسم</th>
                  <th className="py-2.5 px-3 text-right font-cairo font-bold">البريد الإلكتروني</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">الدور</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">اللقب العلمي</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">النصاب</th>
                  <th className="py-2.5 px-2 text-center font-cairo font-bold">الحالة</th>
                  <th className="py-2.5 px-3 text-center font-cairo font-bold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-cairo font-bold text-slate-900">
                      {u.fullName}
                    </td>
                    <td className="py-3 px-3 text-slate-600 text-xs" dir="ltr">
                      {u.email}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <span className="rounded-full bg-navy-tint text-navy px-2.5 py-0.5 text-[11px] font-bold">
                        {getRoleLabel(u.role)}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-center text-slate-700">
                      {u.academicTitle}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums">
                      {u.weeklyQuota} س
                    </td>
                    <td className="py-3 px-2 text-center">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                          u.active
                            ? 'bg-emerald-tint text-emerald-deep border-emerald/25'
                            : 'bg-slate-100 text-slate-500 border-slate-300'
                        }`}
                      >
                        {u.active ? 'مفعّل' : 'معطّل'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditUserModal(u)}
                          className="text-xs font-cairo font-bold text-navy hover:underline"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => onSaveUser({ ...u, active: !u.active })}
                          className="text-xs font-cairo font-bold text-slate-600 hover:text-danger"
                        >
                          {u.active ? 'تعطيل' : 'تفعيل'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: Holidays & Rates */}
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

      {/* TAB 4: Central Communications */}
      {activeTab === 'comms' && selectedCommsProf && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <aside className="lg:col-span-4 surface-card p-3 space-y-1.5">
            <h2 className="font-cairo font-bold text-sm text-navy px-2 py-1">
              اختر التدريسي
            </h2>
            {professors.map((p) => {
              const openCount = correctionNotes.filter(
                (n) => n.professorId === p.id && n.status === 'OPEN',
              ).length;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setCommsProfId(p.id)}
                  className={`w-full text-right rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 transition ${
                    p.id === selectedCommsProf.id
                      ? 'bg-navy text-white'
                      : 'hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-cairo font-bold truncate">
                      {p.fullName}
                    </p>
                    <p
                      className={`text-[10px] truncate ${
                        p.id === selectedCommsProf.id ? 'text-white/75' : 'text-slate-500'
                      }`}
                    >
                      آخر مزامنة: {formatDateTimeArabic(p.lastSyncedAt)}
                    </p>
                  </div>
                  {openCount > 0 && (
                    <span className="shrink-0 bg-danger text-white text-[10px] font-bold rounded-full px-2 py-0.5 tabular-nums">
                      {openCount}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          <section className="lg:col-span-8 space-y-4">
            <div className="surface-card p-4 space-y-3">
              <h3 className="font-cairo font-bold text-sm text-navy">
                إرسال تبليغ تعديل رسمي إلى {selectedCommsProf.fullName}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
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
                  placeholder="نص ملاحظة التعديل..."
                  className="sm:col-span-4 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!commsNote.trim()) return;
                    onSendCorrectionNote(
                      selectedCommsProf.id,
                      selectedMonth,
                      commsWeek,
                      commsNote.trim(),
                    );
                    setCommsNote('');
                  }}
                  className="sm:col-span-2 rounded-xl bg-navy text-white px-3 py-2 text-xs font-cairo font-bold"
                >
                  إرسال
                </button>
              </div>

              {profNotes.map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="text-slate-800">{n.content}</span>
                  {n.status === 'RESOLVED' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-deep font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تم التصحيح</span>
                    </span>
                  ) : n.deliveredAt ? (
                    <span className="inline-flex items-center gap-1 text-navy font-semibold">
                      <CheckCheck className="w-3.5 h-3.5 text-emerald" />
                      <span>وصلت ({formatTimeArabic(n.deliveredAt)})</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-deep font-semibold">
                      <Clock className="w-3.5 h-3.5" />
                      <span>بانتظار المزامنة</span>
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div className="surface-card flex flex-col h-[320px] overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-canvas/60">
                {profMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.senderId === currentUser.id ? 'items-start' : 'items-end'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs border ${
                        msg.senderId === currentUser.id
                          ? 'bg-navy text-white border-navy'
                          : 'bg-white text-slate-800 border-slate-200'
                      }`}
                    >
                      <p className="font-cairo font-bold text-[10px] opacity-80">
                        {msg.senderName}
                      </p>
                      <p>{msg.content}</p>
                    </div>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!commsChat.trim()) return;
                  onSendMessage(selectedCommsProf.id, commsChat.trim());
                  setCommsChat('');
                }}
                className="p-2.5 border-t border-slate-200 bg-white flex gap-2"
              >
                <input
                  type="text"
                  value={commsChat}
                  onChange={(e) => setCommsChat(e.target.value)}
                  placeholder="رد مباشر..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-navy text-white px-4 py-1.5 text-xs font-cairo font-bold inline-flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>إرسال</span>
                </button>
              </form>
            </div>
          </section>
        </div>
      )}

      {/* Add / Edit User Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md surface-elevated p-5 space-y-4 animate-rise">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-cairo font-bold text-base text-navy">
                {editingUser ? 'تعديل بيانات المستخدم' : 'إضافة مستخدم جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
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

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  البريد الإلكتروني (Google)
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={uEmail}
                  onChange={(e) => setUEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    الدور
                  </label>
                  <select
                    value={uRole}
                    onChange={(e) => setURole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="PROFESSOR">تدريسي</option>
                    <option value="ACCOUNTANT">المدقق المالي</option>
                    <option value="ADMIN">رئيس القسم (أدمن)</option>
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
                  حفظ المستخدم
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
