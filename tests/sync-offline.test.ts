import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ensureSeeded,
  exportBackupJson,
  importBackupJson,
  LecturePayrollDB,
  saveCorrectionNoteLocal,
  saveMonthlySheetLocal,
} from '../src/db/localDb';
import { OFFLINE_CALM_MESSAGE, runHybridSync } from '../src/services/syncService';
import { ACCOUNTANT_ID, KHAMAEL_ID, RANA_ID } from '../src/shared/demo-seed';

describe('Offline-First Sync & Backup (Dexie + طابور المزامنة)', () => {
  let testDb: LecturePayrollDB;

  beforeEach(async () => {
    testDb = new LecturePayrollDB(`test-payroll-${Math.random().toString(36).slice(2)}`);
    await ensureSeeded(testDb);
  });

  it('saves locally while offline and returns calm Arabic message on sync attempt', async () => {
    const prof = (await testDb.users.get(KHAMAEL_ID))!;
    const sheet = (await testDb.monthlySheets.get(`${KHAMAEL_ID}:2026-12`))!;

    await saveMonthlySheetLocal(
      { ...sheet, weeks: [...sheet.weeks] },
      testDb,
    );

    expect(await testDb.syncQueue.count()).toBe(1);

    const res = await runHybridSync(prof, {
      simulatedOffline: true,
      targetDb: testDb,
    });

    expect(res.offline).toBe(true);
    expect(res.success).toBe(false);
    expect(res.message).toBe(OFFLINE_CALM_MESSAGE);
    // Queue must remain intact until back online
    expect(await testDb.syncQueue.count()).toBe(1);
  });

  it('stamps deliveredAt (✓✓) and updates lastSyncedAt when professor syncs online', async () => {
    const prof = (await testDb.users.get(RANA_ID))!;
    const now = new Date().toISOString();
    await saveCorrectionNoteLocal(
      {
        id: 'cn-ra-sync-test',
        professorId: RANA_ID,
        year: 2026,
        month: 12,
        weekIndex: 2,
        senderId: ACCOUNTANT_ID,
        senderName: 'المدقق المالي',
        senderRole: 'ACCOUNTANT',
        content: 'ملاحظة اختبار المزامنة',
        status: 'OPEN',
        deliveredAt: null,
        resolvedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      testDb,
    );

    const pendingBefore = await testDb.correctionNotes
      .where('professorId')
      .equals(RANA_ID)
      .and((n) => !n.deliveredAt)
      .count();
    expect(pendingBefore).toBe(1);

    const res = await runHybridSync(prof, {
      simulatedOffline: false,
      navigatorOnline: true,
      targetDb: testDb,
      apiBaseUrlOverride: '',
    });

    expect(res.success).toBe(true);
    expect(res.deliveredNotesCount).toBe(1);

    const updatedNote = await testDb.correctionNotes.get('cn-ra-sync-test');
    expect(updatedNote?.deliveredAt).toBeTruthy();

    const updatedProf = await testDb.users.get(RANA_ID);
    expect(updatedProf?.lastSyncedAt).toBe(res.lastSyncedAt);
  });

  it('exports and imports .lectdb.json backups without data loss', async () => {
    const now = new Date().toISOString();
    await saveCorrectionNoteLocal(
      {
        id: 'cn-backup-test',
        professorId: KHAMAEL_ID,
        year: 2026,
        month: 12,
        weekIndex: 2,
        senderId: ACCOUNTANT_ID,
        senderName: 'أبو الحسابات',
        senderRole: 'ACCOUNTANT',
        content: 'ملاحظة اختبار النسخ الاحتياطي',
        status: 'OPEN',
        deliveredAt: null,
        resolvedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      testDb,
    );

    const backup = await exportBackupJson('admin@uobaghdad.edu.iq', testDb);
    expect(backup.format).toBe('lectdb-json');

    const restoreDb = new LecturePayrollDB(`restore-${Math.random().toString(36).slice(2)}`);
    const imported = await importBackupJson(backup, restoreDb);
    expect(imported.importedRecords).toBeGreaterThan(10);

    const restoredNote = await restoreDb.correctionNotes.get('cn-backup-test');
    expect(restoredNote?.content).toBe('ملاحظة اختبار النسخ الاحتياطي');
  });

  it('scopes JSON backup export and import strictly to the signed-in professor when scopeUserId is set', async () => {
    const ranaBackup = await exportBackupJson(RANA_ID, testDb, RANA_ID);
    expect(ranaBackup.data.users.map((u) => u.id)).toEqual([RANA_ID]);
    expect(ranaBackup.data.profiles.every((p) => p.userId === RANA_ID)).toBe(true);
    expect(ranaBackup.data.monthlySheets.every((s) => s.professorId === RANA_ID)).toBe(true);

    // Import full multi-user backup scoped to Rana only
    const fullBackup = await exportBackupJson(KHAMAEL_ID, testDb);
    const isolatedDb = new LecturePayrollDB(`isolated-${Math.random().toString(36).slice(2)}`);
    await importBackupJson(fullBackup, isolatedDb, RANA_ID);

    const restoredUsers = await isolatedDb.users.toArray();
    const restoredSheets = await isolatedDb.monthlySheets.toArray();
    expect(restoredUsers).toHaveLength(0);
    expect(restoredSheets.length).toBeGreaterThan(0);
    expect(restoredSheets.every((s) => s.professorId === RANA_ID)).toBe(true);
  });
});
