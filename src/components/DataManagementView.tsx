import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CloudUpload,
  FileSpreadsheet,
  Search,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { ARABIC_MONTHS, type UserRecord } from '../shared/types';
import {
  listDriveBackups,
  type DriveBackupEntry,
} from '../services/googleDriveService';
import { getGoogleDriveAccessToken } from '../services/firebase';
import { formatDateTimeArabic, matchesSmartSearch } from '../utils/format';

interface DataManagementViewProps {
  currentUser: UserRecord;
  professors?: UserRecord[];
  selectedMonth: number;
  year: number;
  onMonthChange: (month: number) => void;
  onImportExcelFile: (file: File, month: number, professorId: string) => void;
  onExportExcel: (month: number, professorId: string) => void;
  onBackupToDrive: (month: number, professorId: string) => Promise<void>;
  onExportSelectedProfessorsExcel?: (professorIds: string[], month: number) => void;
}

export function DataManagementView({
  currentUser,
  professors = [],
  selectedMonth,
  year,
  onMonthChange,
  onImportExcelFile,
  onExportExcel,
  onBackupToDrive,
  onExportSelectedProfessorsExcel,
}: DataManagementViewProps) {
  const [dragging, setDragging] = useState(false);
  const [driveEntries, setDriveEntries] = useState<DriveBackupEntry[]>([]);
  const [busyDrive, setBusyDrive] = useState(false);
  const [exportScope, setExportScope] = useState<'all' | 'selected'>('all');
  const [profSearch, setProfSearch] = useState('');
  const [selectedProfIds, setSelectedProfIds] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveProfId = currentUser.id;
  const driveToken = getGoogleDriveAccessToken();

  const matchingProfs = professors.filter((p) =>
    matchesSmartSearch(`${p.fullName} ${p.academicTitle} ${p.position}`, profSearch),
  );
  const visibleProfs = matchingProfs.slice(0, 30);

  const toggleProfSelection = (id: string) => {
    setSelectedProfIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const targetMultiExportIds =
    exportScope === 'all' ? professors.map((p) => p.id) : selectedProfIds;

  const refreshDriveList = async () => {
    const items = await listDriveBackups(driveToken);
    setDriveEntries(items);
  };

  useEffect(() => {
    void refreshDriveList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driveToken]);

  const handleDriveBackup = async () => {
    setBusyDrive(true);
    try {
      await onBackupToDrive(selectedMonth, effectiveProfId);
      await refreshDriveList();
    } finally {
      setBusyDrive(false);
    }
  };

  return (
    <div className="space-y-5 animate-rise">
      <div>
        <h1 className="font-cairo font-extrabold text-xl sm:text-2xl text-navy">
          البيانات والاستيراد والتصدير
        </h1>
      </div>

      {/* Scope Selectors */}
      <section className="surface-card p-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">
            الشهر المطلوب
          </label>
          <select
            value={selectedMonth}
            onChange={(e) => onMonthChange(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-cairo font-bold text-navy"
          >
            {Object.entries(ARABIC_MONTHS).map(([num, label]) => (
              <option key={num} value={num}>
                {label} {year}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Excel Upload / Import Dropzone */}
        <section className="lg:col-span-6 surface-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl bg-navy-tint text-navy flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-cairo font-bold text-base text-navy">
                رفع واستيراد ملف إكسل (.xlsx)
              </h2>
              <p className="text-xs text-slate-500">
                يمكن لكل تدريسي رفع استمارته بصيغة Excel ليتم تعبئة الأسابيع والساعات تلقائياً.
              </p>
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) onImportExcelFile(f, selectedMonth, effectiveProfId);
            }}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${
              dragging
                ? 'border-navy bg-navy-tint'
                : 'border-slate-300 bg-slate-50/70'
            }`}
          >
            <FileSpreadsheet className="w-10 h-10 text-emerald mx-auto mb-3" />
            <p className="font-cairo font-bold text-sm text-navy">
              اسحب وأفلت ملف الإكسل (.xlsx) هنا
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              أو اضغط الزر أدناه لاختيار الملف من جهازك
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportExcelFile(f, selectedMonth, effectiveProfId);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-navy hover:bg-navy-deep text-white px-5 py-2.5 text-sm font-cairo font-bold transition"
            >
              <Upload className="w-4 h-4" />
              <span>اختيار ملف إكسل (.xlsx)</span>
            </button>
          </div>
        </section>

        {/* Google Drive Backup + Direct Export */}
        <section className="lg:col-span-6 space-y-4">
          <div className="surface-card p-5 space-y-3">
            <h2 className="font-cairo font-bold text-base text-navy">
              النسخ الاحتياطي عبر Google Drive
            </h2>

            <button
              type="button"
              disabled={busyDrive}
              onClick={() => void handleDriveBackup()}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-navy hover:bg-navy-deep text-white py-2.5 px-3 text-xs font-cairo font-bold transition disabled:opacity-60"
            >
              <CloudUpload className="w-4 h-4 shrink-0" />
              <span>نسخ احتياطي إلى Drive</span>
            </button>

            {/* Visible Saved Backups List */}
            <div className="pt-2 border-t border-slate-200 space-y-2 max-h-48 overflow-y-auto">
              {driveEntries.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-3">
                  لا توجد نسخ احتياطية محفوظة بعد.
                </p>
              ) : (
                driveEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-cairo font-bold text-slate-800 truncate">
                        {entry.filename}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDateTimeArabic(entry.createdAt)} •{' '}
                        {Math.max(1, Math.round(entry.sizeBytes / 1024))} KB
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="surface-card p-5 space-y-3">
            <h2 className="font-cairo font-bold text-base text-navy">
              التصدير الرسمي (بياناتي فقط)
            </h2>
            <button
              type="button"
              onClick={() => onExportExcel(selectedMonth, effectiveProfId)}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-emerald/30 bg-emerald-tint hover:bg-emerald-100 text-emerald-deep py-2.5 px-4 text-xs font-cairo font-bold transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>تصدير استمارتي بصيغة Excel</span>
            </button>
          </div>
        </section>
      </div>

      {/* Admin / Head of Department Only: Multi-Professor Excel Export */}
      {currentUser.role === 'ADMIN' &&
        professors.length > 0 &&
        onExportSelectedProfessorsExcel && (
          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-emerald-tint text-emerald-deep flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-cairo font-bold text-base text-navy">
                  تصدير ملف Excel لبيانات التدريسيين (رئيس القسم)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  تصدير ملف Excel شامل يحتوي على كشف القسم المجمع بالإضافة إلى استمارة كل تدريسي في ورقة مستقلة.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExportScope('all')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-cairo font-bold transition ${
                  exportScope === 'all'
                    ? 'bg-navy text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>جميع التدريسيين ({professors.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setExportScope('selected')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-cairo font-bold transition ${
                  exportScope === 'selected'
                    ? 'bg-navy text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>تحديد تدريسيين ({selectedProfIds.length})</span>
              </button>
            </div>

            {exportScope === 'selected' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={profSearch}
                      onChange={(e) => setProfSearch(e.target.value)}
                      placeholder="ابحث باسم التدريسي أو اللقب العلمي..."
                      className="w-full rounded-xl border border-slate-300 bg-white pr-9 pl-9 py-2 text-xs sm:text-sm font-cairo font-bold text-navy focus:border-navy"
                    />
                    {profSearch && (
                      <button
                        type="button"
                        onClick={() => setProfSearch('')}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
                        aria-label="مسح البحث"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedProfIds(matchingProfs.map((p) => p.id))}
                    className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-cairo font-bold text-navy"
                  >
                    تحديد الكل
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedProfIds([])}
                    className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-cairo font-bold text-slate-600"
                  >
                    إلغاء التحديد
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto bg-white">
                  {visibleProfs.length === 0 ? (
                    <p className="py-5 text-center text-xs text-slate-500">
                      لا يوجد تدريسي يطابق «{profSearch}»
                    </p>
                  ) : (
                    visibleProfs.map((prof) => {
                      const checked = selectedProfIds.includes(prof.id);
                      return (
                        <label
                          key={prof.id}
                          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer transition ${
                            checked ? 'bg-navy-tint/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleProfSelection(prof.id)}
                              className="h-4 w-4 rounded border-slate-300 text-navy shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-cairo font-bold text-slate-900 truncate">
                                {prof.fullName}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {prof.academicTitle} • {prof.position}
                              </p>
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                  {matchingProfs.length > 30 && (
                    <p className="px-3.5 py-2 text-center text-[11px] text-slate-500 bg-slate-50">
                      عرض 30 من أصل {matchingProfs.length} — استخدم البحث لتضييق القائمة
                    </p>
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={targetMultiExportIds.length === 0}
              onClick={() =>
                onExportSelectedProfessorsExcel(targetMultiExportIds, selectedMonth)
              }
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald hover:bg-emerald-deep disabled:opacity-50 disabled:cursor-not-allowed text-white py-3 px-4 text-sm font-cairo font-bold transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>
                {exportScope === 'all'
                  ? `تصدير بيانات جميع التدريسيين (${professors.length}) لشهر ${ARABIC_MONTHS[selectedMonth]}`
                  : `تصدير بيانات المحددين (${selectedProfIds.length}) لشهر ${ARABIC_MONTHS[selectedMonth]}`}
              </span>
            </button>
          </section>
        )}
    </div>
  );
}
