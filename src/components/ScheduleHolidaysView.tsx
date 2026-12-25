import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { findHolidayForDate, HOLIDAY_LABELS } from '../shared/calculator';
import {
  ARABIC_MONTHS,
  DAY_KEYS,
  DAY_LABELS,
  TIME_SLOTS,
  type HolidayRecord,
  type LectureType,
  type ProfessorProfile,
  type ScheduleSlot,
  type StudyLevel,
  type SupervisionStudent,
} from '../shared/types';
import {
  createId,
  getHolidayBadgeStyle,
  getStudyLevelLabel,
} from '../utils/format';

interface ScheduleHolidaysViewProps {
  profile: ProfessorProfile;
  holidays: HolidayRecord[];
  year: number;
  selectedMonth: number;
  onMonthChange: (month: number) => void;
  onUpdateProfile: (next: ProfessorProfile) => void;
  onAutoFillMonth: (month: number) => void;
}

const SLOT_PILL_STYLES: Record<StudyLevel, string> = {
  UNDERGRAD: 'bg-sky-50 text-sky-900 border-sky-200',
  MASTERS: 'bg-emerald-tint text-emerald-deep border-emerald/25',
  PHD: 'bg-indigo-50 text-indigo-900 border-indigo-200',
};

export function ScheduleHolidaysView({
  profile,
  holidays,
  year,
  selectedMonth,
  onMonthChange,
  onUpdateProfile,
  onAutoFillMonth,
}: ScheduleHolidaysViewProps) {
  const [editingCell, setEditingCell] = useState<{
    dayIndex: number;
    timeSlot: string;
    existing?: ScheduleSlot;
  } | null>(null);

  const [subject, setSubject] = useState('');
  const [stage, setStage] = useState('المرحلة الرابعة');
  const [studyLevel, setStudyLevel] = useState<StudyLevel>('UNDERGRAD');
  const [lectureType, setLectureType] = useState<LectureType>('THEORY');
  const [hours, setHours] = useState(2);

  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentLevel, setNewStudentLevel] = useState<StudyLevel>('UNDERGRAD');
  const [newStudentTitle, setNewStudentTitle] = useState('');

  const [targetFillMonth, setTargetFillMonth] = useState(selectedMonth);

  const openCellEditor = (dayIndex: number, timeSlot: string) => {
    const existing = profile.schedule.find(
      (s) => s.dayIndex === dayIndex && s.timeSlot === timeSlot,
    );
    setSubject(existing?.subject ?? '');
    setStage(existing?.stage ?? 'المرحلة الرابعة');
    setStudyLevel(existing?.studyLevel ?? 'UNDERGRAD');
    setLectureType(existing?.lectureType ?? 'THEORY');
    setHours(existing?.hours ?? 2);
    setEditingCell({ dayIndex, timeSlot, existing });
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell || !subject.trim()) return;

    const nextSlot: ScheduleSlot = {
      id: editingCell.existing?.id ?? createId('sch'),
      dayIndex: editingCell.dayIndex,
      timeSlot: editingCell.timeSlot,
      subject: subject.trim(),
      stage: stage.trim(),
      studyLevel,
      lectureType,
      hours: Math.max(0.5, Number(hours) || 1),
    };

    const filtered = profile.schedule.filter(
      (s) =>
        !(
          s.dayIndex === editingCell.dayIndex &&
          s.timeSlot === editingCell.timeSlot
        ),
    );
    onUpdateProfile({
      ...profile,
      schedule: [...filtered, nextSlot],
    });
    setEditingCell(null);
  };

  const handleDeleteSlot = () => {
    if (!editingCell?.existing) return;
    onUpdateProfile({
      ...profile,
      schedule: profile.schedule.filter((s) => s.id !== editingCell.existing!.id),
    });
    setEditingCell(null);
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim()) return;
    const student: SupervisionStudent = {
      id: createId('sup'),
      name: newStudentName.trim(),
      level: newStudentLevel,
      researchTitle: newStudentTitle.trim() || undefined,
    };
    onUpdateProfile({
      ...profile,
      supervisionStudents: [...profile.supervisionStudents, student],
    });
    setNewStudentName('');
    setNewStudentTitle('');
  };

  const handleRemoveStudent = (id: string) => {
    onUpdateProfile({
      ...profile,
      supervisionStudents: profile.supervisionStudents.filter((s) => s.id !== id),
    });
  };

  // Build interactive month calendar matrix
  const daysInMonth = new Date(Date.UTC(year, selectedMonth, 0)).getUTCDate();
  const firstDayDow = new Date(Date.UTC(year, selectedMonth - 1, 1)).getUTCDay(); // 0=Sun
  const calendarCells: Array<{ day: number | null; iso: string | null; holiday: HolidayRecord | null }> = [];
  for (let i = 0; i < firstDayDow; i++) {
    calendarCells.push({ day: null, iso: null, holiday: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(selectedMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarCells.push({ day: d, iso, holiday: findHolidayForDate(iso, holidays) });
  }

  const ugStudents = profile.supervisionStudents.filter((s) => s.level === 'UNDERGRAD');
  const msStudents = profile.supervisionStudents.filter((s) => s.level === 'MASTERS');
  const phStudents = profile.supervisionStudents.filter((s) => s.level === 'PHD');

  const monthHolidays = holidays.filter((h) => {
    const mStr = `${year}-${String(selectedMonth).padStart(2, '0')}`;
    return h.date.startsWith(mStr) || h.endDate.startsWith(mStr);
  });

  return (
    <div className="space-y-5 animate-rise">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-cairo font-extrabold text-xl sm:text-2xl text-navy">
            جدول الدروس الأسبوعي وطلبة الإشراف وتقويم العطل
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            انقر على أي خلية في الجدول لإضافة أو تعديل المحاضرة، ثم املأ أسابيع الشهر بضغطة واحدة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="الشهر المطلوب تعبئته"
            value={targetFillMonth}
            onChange={(e) => setTargetFillMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-cairo font-semibold text-navy"
          >
            {Object.entries(ARABIC_MONTHS).map(([n, label]) => (
              <option key={n} value={n}>
                {label} {year}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onAutoFillMonth(targetFillMonth)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy hover:bg-navy-deep text-white px-4 py-2 text-xs font-cairo font-bold transition"
          >
            <Sparkles className="w-4 h-4" />
            <span>تعبئة أسابيع الشهر تلقائياً</span>
          </button>
        </div>
      </div>

      {/* Weekly Timetable Card (mirrors IMG_0275) */}
      <section className="surface-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-cairo font-bold text-base text-navy">
            جدول الدروس الأسبوعي
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
              أولية
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald" />
              ماجستير
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-400" />
              دكتوراه
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-xs">
            <thead>
              <tr className="bg-navy-tint/60 text-navy">
                <th className="py-3 px-3 border-b border-l border-slate-200 w-24 font-cairo font-bold">
                  اليوم / الوقت
                </th>
                {TIME_SLOTS.map((slot) => (
                  <th
                    key={slot}
                    className="py-3 px-2 border-b border-l border-slate-200 font-cairo font-bold tabular-nums"
                  >
                    {slot}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAY_KEYS.map((dk, dayIdx) => (
                <tr key={dk}>
                  <td className="py-3 px-3 border-b border-l border-slate-200 bg-slate-50 font-cairo font-bold text-navy text-center">
                    {DAY_LABELS[dk]}
                  </td>
                  {TIME_SLOTS.map((slot) => {
                    const entry = profile.schedule.find(
                      (s) => s.dayIndex === dayIdx && s.timeSlot === slot,
                    );
                    return (
                      <td
                        key={slot}
                        onClick={() => openCellEditor(dayIdx, slot)}
                        className="p-1.5 border-b border-l border-slate-200 align-middle text-center cursor-pointer hover:bg-navy-tint/40 transition h-16"
                      >
                        {entry ? (
                          <div
                            className={`rounded-lg border px-2 py-1.5 text-[11px] leading-snug ${SLOT_PILL_STYLES[entry.studyLevel]}`}
                          >
                            <p className="font-cairo font-bold">{entry.subject}</p>
                            <p className="opacity-80 text-[10px]">
                              {entry.lectureType === 'THEORY' ? 'نظري' : 'عملي'} •{' '}
                              {entry.hours} س
                            </p>
                          </div>
                        ) : (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-slate-300 hover:text-navy">
                            <Plus className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Supervision Students + Holidays Calendar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Supervision Students */}
        <section className="xl:col-span-7 surface-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-cairo font-bold text-base text-navy">
                أسماء طلبة الإشراف
              </h2>
              <p className="text-xs text-slate-500">
                الإجمالي: {profile.supervisionStudents.length} طالب ({ugStudents.length} مشاريع تخرج |{' '}
                {msStudents.length} ماجستير | {phStudents.length} دكتوراه)
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddStudent}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
          >
            <input
              type="text"
              placeholder="اسم الطالب..."
              value={newStudentName}
              onChange={(e) => setNewStudentName(e.target.value)}
              className="sm:col-span-4 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={newStudentLevel}
              onChange={(e) => setNewStudentLevel(e.target.value as StudyLevel)}
              className="sm:col-span-3 rounded-xl border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="UNDERGRAD">مشاريع التخرج</option>
              <option value="MASTERS">ماجستير</option>
              <option value="PHD">دكتوراه</option>
            </select>
            <input
              type="text"
              placeholder="عنوان البحث (اختياري)"
              value={newStudentTitle}
              onChange={(e) => setNewStudentTitle(e.target.value)}
              className="sm:col-span-3 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="sm:col-span-2 rounded-xl bg-navy hover:bg-navy-deep text-white py-2 px-3 text-xs font-cairo font-bold inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                { title: 'مشاريع التخرج', list: ugStudents },
                { title: 'ماجستير', list: msStudents },
                { title: 'دكتوراه', list: phStudents },
              ] as const
            ).map((col) => (
              <div
                key={col.title}
                className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-cairo font-bold text-xs text-navy">
                    {col.title}
                  </h3>
                  <span className="text-[11px] font-bold bg-white border border-slate-200 px-2 py-0.5 rounded-full tabular-nums text-navy">
                    {col.list.length}
                  </span>
                </div>
                {col.list.length === 0 ? (
                  <p className="text-[11px] text-slate-400 py-3 text-center">
                    لا يوجد طلاب مسجلون
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {col.list.map((st) => (
                      <li
                        key={st.id}
                        className="rounded-lg bg-white border border-slate-200 px-2.5 py-2 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-cairo font-bold text-slate-800 truncate">
                            {st.name}
                          </p>
                          {st.researchTitle && (
                            <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-2">
                              {st.researchTitle}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveStudent(st.id)}
                          className="text-slate-400 hover:text-danger p-0.5 shrink-0"
                          aria-label={`حذف ${st.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Holidays Calendar */}
        <section className="xl:col-span-5 surface-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-cairo font-bold text-base text-navy">
              تقويم العطل الرسمية والامتحانات
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onMonthChange(selectedMonth > 1 ? selectedMonth - 1 : 12)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                aria-label="الشهر السابق"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-xs font-cairo font-bold text-navy px-2 min-w-[100px] text-center">
                {ARABIC_MONTHS[selectedMonth]} {year}
              </span>
              <button
                type="button"
                onClick={() => onMonthChange(selectedMonth < 12 ? selectedMonth + 1 : 1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                aria-label="الشهر التالي"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-cairo font-bold text-slate-500">
            {['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {calendarCells.map((cell, i) => {
              if (!cell.day) return <div key={`empty-${i}`} className="h-9" />;
              const h = cell.holiday;
              return (
                <div
                  key={cell.iso}
                  title={h ? `${h.title} (${HOLIDAY_LABELS[h.type]})` : cell.iso ?? ''}
                  className={`h-9 rounded-lg flex items-center justify-center font-semibold tabular-nums border ${
                    h
                      ? getHolidayBadgeStyle(h.type)
                      : 'border-transparent text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cell.day}
                </div>
              );
            })}
          </div>

          {monthHolidays.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-200">
              {monthHolidays.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between text-xs gap-2"
                >
                  <span className="text-slate-700 font-medium">{h.title}</span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${getHolidayBadgeStyle(h.type)}`}
                  >
                    {h.date === h.endDate ? h.date : `${h.date} ← ${h.endDate}`}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-cairo font-bold text-navy">
                خصم تلقائي من ساعات المحاضرات
              </p>
              <p className="text-[11px] text-slate-500">
                تصفير الساعات تلقائياً عند تزامنها مع عطلة رسمية
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.autoDeductHolidays}
              onClick={() =>
                onUpdateProfile({
                  ...profile,
                  autoDeductHolidays: !profile.autoDeductHolidays,
                })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                profile.autoDeductHolidays ? 'bg-emerald' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                  profile.autoDeductHolidays ? '-translate-x-6' : '-translate-x-1'
                }`}
              />
            </button>
          </div>
        </section>
      </div>

      {/* Add / Edit Timetable Slot Modal */}
      {editingCell && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md surface-elevated p-5 space-y-4 animate-rise">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-cairo font-bold text-base text-navy">
                {DAY_LABELS[DAY_KEYS[editingCell.dayIndex]]} — {editingCell.timeSlot}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSlot} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  اسم المادة / الموضوع
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="مثال: تعلم الآلة نظري"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    المرحلة الدراسية
                  </label>
                  <input
                    type="text"
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    عدد الساعات
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    step="0.5"
                    value={hours}
                    onChange={(e) => setHours(Number(e.target.value) || 1)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    نوع الدراسة
                  </label>
                  <select
                    value={studyLevel}
                    onChange={(e) => setStudyLevel(e.target.value as StudyLevel)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="UNDERGRAD">{getStudyLevelLabel('UNDERGRAD')}</option>
                    <option value="MASTERS">{getStudyLevelLabel('MASTERS')}</option>
                    <option value="PHD">{getStudyLevelLabel('PHD')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    نوع المحاضرة
                  </label>
                  <select
                    value={lectureType}
                    onChange={(e) => setLectureType(e.target.value as LectureType)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="THEORY">نظري</option>
                    <option value="PRACTICAL">عملي</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                {editingCell.existing ? (
                  <button
                    type="button"
                    onClick={handleDeleteSlot}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-danger-tint text-danger-deep border border-danger/25 px-3.5 py-2 text-xs font-cairo font-bold"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>حذف</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCell(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-cairo font-semibold text-slate-700"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-navy hover:bg-navy-deep text-white px-5 py-2 text-xs font-cairo font-bold"
                  >
                    حفظ بالجدول
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
