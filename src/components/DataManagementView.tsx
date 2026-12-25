import { useEffect, useRef, useState } from 'react';
import {
  CloudUpload,
  FileSpreadsheet,
  FolderDown,
  Printer,
  Upload,
} from 'lucide-react';
import { ARABIC_MONTHS, type UserRecord } from '../shared/types';
import {
  listDriveBackups,
  type DriveBackupEntry,
} from '../services/googleDriveService';
import { getGoogleDriveAccessToken } from '../services/firebase';
import { formatDateTimeArabic } from '../utils/format';

interface DataManagementViewProps {
  currentUser: UserRecord;
  professors: UserRecord[];
  selectedMonth: number;
  year: number;
  onMonthChange: (month: number) => void;
  onImportExcelFile: (file: File, month: number, professorId: string) => void;
  onExportExcel: (month: number, professorId: string) => void;
  onBackupToDrive: (month: number, professorId: string) => Promise<void>;
  onRestoreFromDrive: (month: number, professorId: string, entryId?: string) => Promise<void>;
  onPrintPdf: () => void;
}

export function DataManagementView({
  currentUser,
  professors,
  selectedMonth,
  year,
  onMonthChange,
  onImportExcelFile,
  onExportExcel,
  onBackupToDrive,
  onRestoreFromDrive,
  onPrintPdf,
}: DataManagementViewProps) {
  const isAdmin = currentUser.role === 'ADMIN';
  const [targetProfId, setTargetProfId] = useState(
    isAdmin ? professors[0]?.id ?? currentUser.id : currentUser.id,
  );
  const [dragging, setDragging] = useState(false);
  const [driveEntries, setDriveEntries] = useState<DriveBackupEntry[]>([]);
  const [busyDrive, setBusyDrive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveProfId = isAdmin ? targetProfId : currentUser.id;
  const driveToken = getGoogleDriveAccessToken();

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

  const handleDriveRestore = async (entryId?: string) => {
    setBusyDrive(true);
    try {
      await onRestoreFromDrive(selectedMonth, effectiveProfId, entryId);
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
        <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
          استيراد وتصدير استمارات المحاضرات بصيغة Excel (.xlsx) وإدارة النسخ الاحتياطي عبر Google Drive.
        </p>
      </div>

      {/* Scope Selectors */}
      <section className="surface-card p-4 flex flex-wrap items-end gap-4">
        {isAdmin && (
          <div className="min-w-[220px] flex-1 sm:flex-initial">
            <label className="block text-[11px] text-slate-500 mb-1">
              التدريسي المستهدف
            </label>
            <select
              value={effectiveProfId}
              onChange={(e) => setTargetProfId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-cairo font-bold text-navy"
            >
              {professors.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
          </div>
        )}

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
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-cairo font-bold text-base text-navy">
                النسخ الاحتياطي عبر Google Drive
              </h2>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                  driveToken
                    ? 'bg-emerald-tint text-emerald-deep border-emerald/25'
                    : 'bg-amber-tint text-amber-deep border-amber/30'
                }`}
              >
                {driveToken ? 'متصل بحساب Drive' : 'حفظ بأرشيف المتصفح (بانتظار OAuth)'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busyDrive}
                onClick={() => void handleDriveBackup()}
                className="flex items-center justify-center gap-2 rounded-xl bg-navy hover:bg-navy-deep text-white py-2.5 px-3 text-xs font-cairo font-bold transition disabled:opacity-60"
              >
                <CloudUpload className="w-4 h-4 shrink-0" />
                <span>نسخ احتياطي إلى Drive</span>
              </button>
              <button
                type="button"
                disabled={busyDrive || driveEntries.length === 0}
                onClick={() => void handleDriveRestore()}
                className="flex items-center justify-center gap-2 rounded-xl border border-navy/25 bg-navy-tint hover:bg-blue-100 text-navy py-2.5 px-3 text-xs font-cairo font-bold transition disabled:opacity-50"
              >
                <FolderDown className="w-4 h-4 shrink-0" />
                <span>استيراد أحدث نسخة</span>
              </button>
            </div>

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
                    <button
                      type="button"
                      disabled={busyDrive}
                      onClick={() => void handleDriveRestore(entry.id)}
                      className="shrink-0 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 px-2.5 py-1 text-[11px] font-cairo font-bold text-navy"
                    >
                      استيراد
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="surface-card p-5 space-y-3">
            <h2 className="font-cairo font-bold text-base text-navy">
              التصدير والطباعة الرسمية
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onExportExcel(selectedMonth, effectiveProfId)}
                className="flex items-center justify-center gap-2 rounded-xl border border-emerald/30 bg-emerald-tint hover:bg-emerald-100 text-emerald-deep py-2.5 px-4 text-xs font-cairo font-bold transition"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>تصدير إكسل رسمي (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={onPrintPdf}
                className="flex items-center justify-center gap-2 rounded-xl border border-danger/25 bg-danger-tint hover:bg-red-100 text-danger-deep py-2.5 px-4 text-xs font-cairo font-bold transition"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة / تصدير PDF (A4)</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
