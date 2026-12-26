import Dexie, { type Table } from 'dexie';
import {
  SEED_AUDIT_STATUSES,
  SEED_CORRECTION_NOTES,
  SEED_HOLIDAYS,
  SEED_MESSAGES,
  SEED_MONTHLY_SHEETS,
  SEED_PROFILES,
  SEED_SETTINGS,
  SEED_USERS,
} from '../shared/demo-seed';
import { formatSheetId } from '../shared/calculator';
import type {
  AuditStatusRecord,
  AuthCacheRecord,
  ChatMessage,
  CorrectionNote,
  HolidayRecord,
  LocalBackupFile,
  MonthlySheet,
  ProfessorProfile,
  SyncEntityType,
  SyncQueueItem,
  SystemSettings,
  UserRecord,
} from '../shared/types';

export class LecturePayrollDB extends Dexie {
  users!: Table<UserRecord, string>;
  profiles!: Table<ProfessorProfile, string>;
  monthlySheets!: Table<MonthlySheet, string>;
  holidays!: Table<HolidayRecord, string>;
  settings!: Table<SystemSettings, string>;
  correctionNotes!: Table<CorrectionNote, string>;
  messages!: Table<ChatMessage, string>;
  auditStatuses!: Table<AuditStatusRecord, string>;
  syncQueue!: Table<SyncQueueItem, number>;
  authCache!: Table<AuthCacheRecord, string>;

  constructor(name = 'LecturePayrollDB') {
    super(name);
    this.version(1).stores({
      users: 'id, email, role, active, updatedAt',
      profiles: 'userId, updatedAt',
      monthlySheets: 'id, professorId, [professorId+year+month], year, month, updatedAt',
      holidays: 'id, date, endDate, type, updatedAt',
      settings: 'id, updatedAt',
      correctionNotes: 'id, professorId, year, month, status, deliveredAt, updatedAt',
      messages: 'id, professorId, senderId, createdAt',
      auditStatuses: 'id, professorId, year, month, status, updatedAt',
      syncQueue: '++id, entityType, entityId, updatedAt',
      authCache: 'id',
    });
  }
}

export const db = new LecturePayrollDB();

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(targetDb: LecturePayrollDB = db): Promise<void> {
  if (targetDb === db && seedPromise) {
    return seedPromise;
  }

  const run = async () => {
    const userCount = await targetDb.users.count();
    if (userCount > 0) {
      // Sync updated default role titles for existing local demo accounts
      const acc = await targetDb.users.get('acc-main');
      if (acc && acc.fullName.includes('أبو الحسابات')) {
        await targetDb.users.update('acc-main', { fullName: 'المدقق المالي' });
      }
      const legacyAdmin = await targetDb.users.get('admin-main');
      if (legacyAdmin) {
        const khamael = await targetDb.users.get('prof-khamael');
        if (khamael) {
          await targetDb.users.update('prof-khamael', {
            role: 'ADMIN',
            position: 'رئيس قسم',
            updatedAt: new Date().toISOString(),
          });
        }
        await targetDb.users.delete('admin-main');
        const cached = await targetDb.authCache.get('current');
        if (cached && cached.userId === 'admin-main' && khamael) {
          await targetDb.authCache.put({
            ...cached,
            userId: 'prof-khamael',
            email: khamael.email,
            fullName: khamael.fullName,
            role: 'ADMIN',
          });
        }
      }
      // Remove legacy seeded demo messages and demo correction notes if present
      await targetDb.messages.bulkDelete(['msg-1', 'msg-2', 'msg-3']);
      await targetDb.correctionNotes.bulkDelete(['cn-kh-1', 'cn-ra-1']);
      // Update university name for existing local users
      const existingUsers = await targetDb.users.toArray();
      for (const u of existingUsers) {
        if (u.university === 'جامعة بغداد') {
          await targetDb.users.update(u.id, { university: 'جامعة النهرين' });
        }
      }
      return;
    }

    await targetDb.transaction(
      'rw',
      [
        targetDb.users,
        targetDb.profiles,
        targetDb.monthlySheets,
        targetDb.holidays,
        targetDb.settings,
        targetDb.correctionNotes,
        targetDb.messages,
        targetDb.auditStatuses,
      ],
      async () => {
        await targetDb.users.bulkPut(SEED_USERS);
        await targetDb.profiles.bulkPut(SEED_PROFILES);
        await targetDb.monthlySheets.bulkPut(SEED_MONTHLY_SHEETS);
        await targetDb.holidays.bulkPut(SEED_HOLIDAYS);
        await targetDb.settings.put(SEED_SETTINGS);
        await targetDb.correctionNotes.bulkPut(SEED_CORRECTION_NOTES);
        await targetDb.messages.bulkPut(SEED_MESSAGES);
        await targetDb.auditStatuses.bulkPut(SEED_AUDIT_STATUSES);
      },
    );
  };

  if (targetDb === db) {
    seedPromise = run().catch((err) => {
      seedPromise = null;
      throw err;
    });
    return seedPromise;
  }

  return run();
}

export async function enqueueSync(
  entityType: SyncEntityType,
  entityId: string,
  payload: unknown,
  updatedAt: string,
  targetDb: LecturePayrollDB = db,
): Promise<void> {
  // Replace older queued entry for the same entity to keep queue compact
  const existing = await targetDb.syncQueue
    .where('entityType')
    .equals(entityType)
    .and((item) => item.entityId === entityId)
    .toArray();

  if (existing.length > 0) {
    await targetDb.syncQueue.bulkDelete(
      existing.map((e) => e.id).filter((id): id is number => typeof id === 'number'),
    );
  }

  await targetDb.syncQueue.add({
    entityType,
    entityId,
    payload,
    updatedAt,
  });
}

export async function saveUserLocal(
  user: UserRecord,
  targetDb: LecturePayrollDB = db,
): Promise<UserRecord> {
  const next: UserRecord = { ...user, updatedAt: new Date().toISOString() };
  await targetDb.users.put(next);
  await enqueueSync('users', next.id, next, next.updatedAt, targetDb);
  return next;
}

export async function saveProfileLocal(
  profile: ProfessorProfile,
  targetDb: LecturePayrollDB = db,
): Promise<ProfessorProfile> {
  const next: ProfessorProfile = { ...profile, updatedAt: new Date().toISOString() };
  await targetDb.profiles.put(next);
  await enqueueSync('profiles', next.userId, next, next.updatedAt, targetDb);
  return next;
}

export async function saveMonthlySheetLocal(
  sheet: MonthlySheet,
  targetDb: LecturePayrollDB = db,
): Promise<MonthlySheet> {
  const next: MonthlySheet = {
    ...sheet,
    id: formatSheetId(sheet.professorId, sheet.year, sheet.month),
    updatedAt: new Date().toISOString(),
  };
  await targetDb.monthlySheets.put(next);
  await enqueueSync('monthlySheets', next.id, next, next.updatedAt, targetDb);
  return next;
}

export async function saveHolidayLocal(
  holiday: HolidayRecord,
  targetDb: LecturePayrollDB = db,
): Promise<HolidayRecord> {
  const next: HolidayRecord = { ...holiday, updatedAt: new Date().toISOString() };
  await targetDb.holidays.put(next);
  await enqueueSync('holidays', next.id, next, next.updatedAt, targetDb);
  return next;
}

export async function deleteHolidayLocal(
  holidayId: string,
  targetDb: LecturePayrollDB = db,
): Promise<void> {
  await targetDb.holidays.delete(holidayId);
  await enqueueSync('holidays', holidayId, { id: holidayId, deleted: true }, new Date().toISOString(), targetDb);
}

export async function saveSettingsLocal(
  settings: SystemSettings,
  targetDb: LecturePayrollDB = db,
): Promise<SystemSettings> {
  const next: SystemSettings = { ...settings, id: 'global', updatedAt: new Date().toISOString() };
  await targetDb.settings.put(next);
  await enqueueSync('settings', 'global', next, next.updatedAt, targetDb);
  return next;
}

export async function saveCorrectionNoteLocal(
  note: CorrectionNote,
  targetDb: LecturePayrollDB = db,
): Promise<CorrectionNote> {
  const next: CorrectionNote = { ...note, updatedAt: new Date().toISOString() };
  await targetDb.correctionNotes.put(next);
  await enqueueSync('correctionNotes', next.id, next, next.updatedAt, targetDb);
  return next;
}

export async function deleteCorrectionNoteLocal(
  noteId: string,
  targetDb: LecturePayrollDB = db,
): Promise<void> {
  await targetDb.correctionNotes.delete(noteId);
  await enqueueSync(
    'correctionNotes',
    noteId,
    { id: noteId, deleted: true },
    new Date().toISOString(),
    targetDb,
  );
}

export async function saveMessageLocal(
  message: ChatMessage,
  targetDb: LecturePayrollDB = db,
): Promise<ChatMessage> {
  await targetDb.messages.put(message);
  await enqueueSync('messages', message.id, message, message.createdAt, targetDb);
  return message;
}

export async function saveAuditStatusLocal(
  record: AuditStatusRecord,
  targetDb: LecturePayrollDB = db,
): Promise<AuditStatusRecord> {
  const next: AuditStatusRecord = {
    ...record,
    id: formatSheetId(record.professorId, record.year, record.month),
    updatedAt: new Date().toISOString(),
  };
  await targetDb.auditStatuses.put(next);
  await enqueueSync('auditStatuses', next.id, next, next.updatedAt, targetDb);
  return next;
}

export async function exportBackupJson(
  exportedBy: string,
  targetDb: LecturePayrollDB = db,
): Promise<LocalBackupFile> {
  const [users, profiles, monthlySheets, holidays, settings, correctionNotes, messages, auditStatuses] =
    await Promise.all([
      targetDb.users.toArray(),
      targetDb.profiles.toArray(),
      targetDb.monthlySheets.toArray(),
      targetDb.holidays.toArray(),
      targetDb.settings.toArray(),
      targetDb.correctionNotes.toArray(),
      targetDb.messages.toArray(),
      targetDb.auditStatuses.toArray(),
    ]);

  return {
    format: 'lectdb-json',
    version: 1,
    exportedAt: new Date().toISOString(),
    exportedBy,
    data: {
      users,
      profiles,
      monthlySheets,
      holidays,
      settings,
      correctionNotes,
      messages,
      auditStatuses,
    },
  };
}

export function triggerDownloadJsonBackup(backup: LocalBackupFile, filename?: string): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = filename || `lecture-payroll-backup-${stamp}.lectdb.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importBackupJson(
  backup: LocalBackupFile,
  targetDb: LecturePayrollDB = db,
): Promise<{ importedRecords: number }> {
  if (!backup || backup.format !== 'lectdb-json' || !backup.data) {
    throw new Error('صيغة ملف النسخة الاحتياطية غير صالحة. يجب اختيار ملف (.lectdb.json).');
  }

  const d = backup.data;
  let importedRecords = 0;

  await targetDb.transaction(
    'rw',
    [
      targetDb.users,
      targetDb.profiles,
      targetDb.monthlySheets,
      targetDb.holidays,
      targetDb.settings,
      targetDb.correctionNotes,
      targetDb.messages,
      targetDb.auditStatuses,
    ],
    async () => {
      if (Array.isArray(d.users) && d.users.length) {
        await targetDb.users.bulkPut(d.users);
        importedRecords += d.users.length;
      }
      if (Array.isArray(d.profiles) && d.profiles.length) {
        await targetDb.profiles.bulkPut(d.profiles);
        importedRecords += d.profiles.length;
      }
      if (Array.isArray(d.monthlySheets) && d.monthlySheets.length) {
        await targetDb.monthlySheets.bulkPut(d.monthlySheets);
        importedRecords += d.monthlySheets.length;
      }
      if (Array.isArray(d.holidays) && d.holidays.length) {
        await targetDb.holidays.bulkPut(d.holidays);
        importedRecords += d.holidays.length;
      }
      if (Array.isArray(d.settings) && d.settings.length) {
        await targetDb.settings.bulkPut(d.settings);
        importedRecords += d.settings.length;
      }
      if (Array.isArray(d.correctionNotes) && d.correctionNotes.length) {
        await targetDb.correctionNotes.bulkPut(d.correctionNotes);
        importedRecords += d.correctionNotes.length;
      }
      if (Array.isArray(d.messages) && d.messages.length) {
        await targetDb.messages.bulkPut(d.messages);
        importedRecords += d.messages.length;
      }
      if (Array.isArray(d.auditStatuses) && d.auditStatuses.length) {
        await targetDb.auditStatuses.bulkPut(d.auditStatuses);
        importedRecords += d.auditStatuses.length;
      }
    },
  );

  return { importedRecords };
}
