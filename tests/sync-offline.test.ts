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

describe('Offline-First Sync & Backup (Dexie + طابور المزامنة)', () => {
  let testDb: LecturePayrollDB;

  beforeEach(async () => {
    testDb = new LecturePayrollDB(`test-payroll-${Math.random().toString(36).slice(2)}`);
    await ensureSeeded(testDb);
  });

  it('saves locally while offline and returns calm Arabic message on sync attempt', async () => {
    const prof = (await testDb.users.get('prof-khamael'))!;
    const sheet = (await testDb.monthlySheets.get('prof-khamael:2026-12'))!;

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
    const prof = (await testDb.users.get('prof-rana'))!;
    const now = new Date().toISOString();
    await saveCorrectionNoteLocal(
      {
        id: 'cn-ra-sync-test',
        professorId: 'prof-rana',
        year: 2026,
        month: 12,
        weekIndex: 2,
        senderId: 'acc-main',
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
      .equals('prof-rana')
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

    const updatedProf = await testDb.users.get('prof-rana');
    expect(updatedProf?.lastSyncedAt).toBe(res.lastSyncedAt);
  });

  it('exports and imports .lectdb.json backups without data loss', async () => {
    const now = new Date().toISOString();
    await saveCorrectionNoteLocal(
      {
        id: 'cn-backup-test',
        professorId: 'prof-khamael',
        year: 2026,
        month: 12,
        weekIndex: 2,
        senderId: 'acc-main',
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
});
