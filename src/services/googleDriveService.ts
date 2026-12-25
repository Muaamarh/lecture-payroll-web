import type {
  HolidayRecord,
  MonthlySheet,
  ProfessorProfile,
  SystemSettings,
  UserRecord,
} from '../shared/types';
import {
  buildProfessorMonthlyExcelBlob,
  importProfessorMonthlyExcelBuffer,
} from './excelExporter';

const DRIVE_STORAGE_KEY = 'lecture_payroll_drive_backups_v1';

export interface DriveBackupEntry {
  id: string;
  filename: string;
  createdAt: string;
  sizeBytes: number;
  source: 'cloud-drive' | 'local-archive';
  base64?: string;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function readLocalDriveArchive(): DriveBackupEntry[] {
  try {
    const raw = localStorage.getItem(DRIVE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DriveBackupEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLocalDriveArchive(entries: DriveBackupEntry[]): void {
  localStorage.setItem(DRIVE_STORAGE_KEY, JSON.stringify(entries.slice(0, 10)));
}

export async function listDriveBackups(
  driveAccessToken?: string | null,
): Promise<DriveBackupEntry[]> {
  if (driveAccessToken) {
    const q = encodeURIComponent(
      "mimeType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' and trashed=false",
    );
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime desc&pageSize=10&fields=files(id,name,createdTime,size)`,
      {
        headers: { Authorization: `Bearer ${driveAccessToken}` },
      },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        files?: Array<{ id: string; name: string; createdTime: string; size?: string }>;
      };
      return (data.files || []).map((f) => ({
        id: f.id,
        filename: f.name,
        createdAt: f.createdTime,
        sizeBytes: Number(f.size) || 0,
        source: 'cloud-drive',
      }));
    }
  }
  return readLocalDriveArchive();
}

/**
 * يرفع نسخة إكسل إلى Google Drive الفعلي عند توفر OAuth، وإلا يحفظها في الأرشيف المحلي مع توضيح الحالة بدقة.
 */
export async function backupExcelToGoogleDrive(
  user: UserRecord,
  profile: ProfessorProfile | undefined,
  sheet: MonthlySheet,
  holidays: HolidayRecord[],
  settings: SystemSettings,
  driveAccessToken?: string | null,
): Promise<{
  entry: DriveBackupEntry;
  mode: 'cloud-drive' | 'local-archive';
}> {
  const { blob, filename } = await buildProfessorMonthlyExcelBlob(
    user,
    profile,
    sheet,
    holidays,
    settings,
  );

  if (driveAccessToken) {
    const metadata = {
      name: filename,
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };
    const form = new FormData();
    form.append(
      'metadata',
      new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
    );
    form.append('file', blob);

    const res = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${driveAccessToken}` },
        body: form,
      },
    );
    if (!res.ok) {
      throw new Error('تعذر رفع النسخة الاحتياطية إلى حسابك في Google Drive.');
    }
    const created = (await res.json()) as {
      id: string;
      name: string;
      createdTime?: string;
      size?: string;
    };
    return {
      mode: 'cloud-drive',
      entry: {
        id: created.id,
        filename: created.name || filename,
        createdAt: created.createdTime || new Date().toISOString(),
        sizeBytes: Number(created.size) || blob.size,
        source: 'cloud-drive',
      },
    };
  }

  const buffer = await blob.arrayBuffer();
  const entry: DriveBackupEntry = {
    id: `drv-${Date.now()}`,
    filename,
    createdAt: new Date().toISOString(),
    sizeBytes: buffer.byteLength,
    source: 'local-archive',
    base64: arrayBufferToBase64(buffer),
  };
  const existing = readLocalDriveArchive();
  writeLocalDriveArchive([entry, ...existing]);
  return { entry, mode: 'local-archive' };
}

/**
 * يستورد نسخة Excel من Google Drive (سحابي عند توفر OAuth أو من الأرشيف المحلي).
 */
export async function restoreDriveBackupById(
  entryId: string | null,
  baseSheet: MonthlySheet,
  driveAccessToken?: string | null,
): Promise<{ sheet: MonthlySheet; filename: string }> {
  if (driveAccessToken) {
    const files = await listDriveBackups(driveAccessToken);
    const target = entryId ? files.find((f) => f.id === entryId) : files[0];
    if (!target) {
      throw new Error('لا توجد ملفات Excel محفوظة في Google Drive لهذا الحساب.');
    }
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(target.id)}?alt=media`,
      {
        headers: { Authorization: `Bearer ${driveAccessToken}` },
      },
    );
    if (!res.ok) {
      throw new Error('تعذر تنزيل الملف من Google Drive.');
    }
    const buffer = await res.arrayBuffer();
    const restored = await importProfessorMonthlyExcelBuffer(buffer, baseSheet);
    return { sheet: restored, filename: target.filename };
  }

  const entries = readLocalDriveArchive();
  const target = entryId ? entries.find((e) => e.id === entryId) : entries[0];
  if (!target || !target.base64) {
    throw new Error(
      'لا توجد نسخة احتياطية محفوظة بعد. اضغط «نسخ احتياطي إلى Drive» أولاً أو ارفع ملف إكسل من جهازك.',
    );
  }
  const buffer = base64ToArrayBuffer(target.base64);
  const restored = await importProfessorMonthlyExcelBuffer(buffer, baseSheet);
  return { sheet: restored, filename: target.filename };
}
