import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  db,
  deleteAuditStatusLocal,
  deleteCorrectionNoteLocal,
  deleteHolidayLocal,
  ensureSeeded,
  saveAuditStatusLocal,
  saveCorrectionNoteLocal,
  saveHolidayLocal,
  saveMonthlySheetLocal,
  saveProfileLocal,
  saveSettingsLocal,
  saveUserLocal,
} from './db/localDb';
import {
  createEmptyMonthlySheet,
  evaluateMonthlySheetLock,
  formatSheetId,
} from './shared/calculator';
import { DEFAULT_MONTH, DEFAULT_YEAR, KHAMAEL_ID, SEED_SETTINGS } from './shared/demo-seed';
import {
  ARABIC_MONTHS,
  type AppScreen,
  type AuditStatus,
  type CorrectionNote,
  type HolidayRecord,
  type MonthlySheet,
  type ProfessorProfile,
  type SystemSettings,
  type UserRecord,
  type UserRole,
} from './shared/types';
import {
  getCachedSession,
  getGoogleDriveAccessToken,
  signOutUser,
} from './services/firebase';
import {
  connectRealtimeWebSocket,
  isCloudApiConfigured,
  runHybridSync,
} from './services/syncService';
import {
  exportDepartmentConsolidatedExcel,
  exportProfessorMonthlyExcel,
  exportSelectedProfessorsExcel,
  importProfessorMonthlyExcelBuffer,
  type DepartmentExportRow,
} from './services/excelExporter';
import {
  backupExcelToGoogleDrive,
} from './services/googleDriveService';
import { createId } from './utils/format';
import { LoginScreen } from './components/LoginScreen';
import { Layout } from './components/Layout';
import { ProfessorDashboard } from './components/ProfessorDashboard';
import { MonthlySheetView } from './components/MonthlySheetView';
import { ScheduleHolidaysView } from './components/ScheduleHolidaysView';
import { NotificationsChatView } from './components/NotificationsChatView';
import { AboutView } from './components/AboutView';
import { AccountantPortal } from './components/AccountantPortal';
import { AdminPortal } from './components/AdminPortal';
import { DataManagementView } from './components/DataManagementView';

function defaultScreenForRole(role: UserRole): AppScreen {
  if (role === 'ACCOUNTANT') return 'accountant';
  if (role === 'ADMIN') return 'admin';
  return 'dashboard';
}

export function App() {
  const [ready, setReady] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [activeScreen, setActiveScreen] = useState<AppScreen>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState(DEFAULT_MONTH);
  const [highlightWeek, setHighlightWeek] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [browserOnline, setBrowserOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [lastMessage, setLastMessage] = useState<string | null>(null);

  // Initialize Dexie seed + restore cached offline session if present
  useEffect(() => {
    let active = true;
    (async () => {
      await ensureSeeded();
      const cached = await getCachedSession();
      if (active && cached) {
        const user = await db.users.get(cached.userId);
        if (user && user.active) {
          setCurrentUserId(user.id);
          setActiveScreen(defaultScreenForRole(user.role));
        }
      }
      if (active) setReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Track browser online / offline events
  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Live reactive queries from Dexie
  const users = useLiveQuery(() => db.users.toArray(), []) ?? [];
  const profiles = useLiveQuery(() => db.profiles.toArray(), []) ?? [];
  const monthlySheets = useLiveQuery(() => db.monthlySheets.toArray(), []) ?? [];
  const holidays = useLiveQuery(() => db.holidays.toArray(), []) ?? [];
  const settingsArr = useLiveQuery(() => db.settings.toArray(), []) ?? [];
  const correctionNotes = useLiveQuery(() => db.correctionNotes.toArray(), []) ?? [];
  const auditStatuses = useLiveQuery(() => db.auditStatuses.toArray(), []) ?? [];

  const settings: SystemSettings = settingsArr[0] ?? SEED_SETTINGS;
  const currentUser = users.find((u) => u.id === currentUserId) ?? null;

  const showToast = useCallback((msg: string) => {
    setLastMessage(msg);
    setTimeout(() => {
      setLastMessage((cur) => (cur === msg ? null : cur));
    }, 5500);
  }, []);

  const handleSyncNow = useCallback(async () => {
    if (!currentUser) return;
    try {
      const res = await runHybridSync(currentUser, {
        navigatorOnline: browserOnline,
      });
      if (res.deliveredNotesCount > 0 || res.pulledCount > 0) {
        showToast(res.message);
      }
    } catch {
      // Silent background sync error
    }
  }, [browserOnline, currentUser, showToast]);

  // Connect Cloudflare Durable Objects WebSocket when configured + online
  useEffect(() => {
    if (!currentUser || !browserOnline || !isCloudApiConfigured()) return;
    const disconnect = connectRealtimeWebSocket(currentUser, () => {
      void handleSyncNow();
    });
    return disconnect;
  }, [currentUser, browserOnline, handleSyncNow]);

  // Auto-deliver pending correction notes when professor comes back online
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'PROFESSOR' || !browserOnline) return;
    const hasUndelivered = correctionNotes.some(
      (n) => n.professorId === currentUser.id && !n.deliveredAt,
    );
    if (hasUndelivered) {
      void handleSyncNow();
    }
  }, [currentUser, browserOnline, correctionNotes, handleSyncNow]);

  if (!ready) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-full border-4 border-navy/20 border-t-navy animate-spin mx-auto" />
          <p className="font-cairo font-bold text-sm text-navy">
            جارٍ تهيئة قاعدة البيانات المحلية...
          </p>
        </div>
      </div>
    );
  }

  // Screen 1: Direct Google Sign-In (NO Skip button)
  if (!currentUser) {
    return (
      <LoginScreen
        onAuthenticated={(user) => {
          setCurrentUserId(user.id);
          setActiveScreen(defaultScreenForRole(user.role));
        }}
      />
    );
  }

  const professors = users
    .filter((u) => u.role === 'PROFESSOR' || u.role === 'ADMIN')
    .sort((a, b) => {
      if (a.id === KHAMAEL_ID) return -1;
      if (b.id === KHAMAEL_ID) return 1;
      return a.fullName.localeCompare(b.fullName, 'ar');
    });
  const activeProfessor: UserRecord =
    currentUser.role === 'PROFESSOR' || currentUser.role === 'ADMIN'
      ? currentUser
      : professors[0] ?? currentUser;

  const activeProfile: ProfessorProfile = profiles.find(
    (p) => p.userId === activeProfessor.id,
  ) ?? {
    userId: activeProfessor.id,
    departmentHeadName: activeProfessor.fullName,
    autoDeductHolidays: true,
    schedule: [],
    supervisionStudents: [],
    updatedAt: new Date().toISOString(),
  };

  const activeSheetId = formatSheetId(activeProfessor.id, DEFAULT_YEAR, selectedMonth);
  const activeSheet: MonthlySheet =
    monthlySheets.find((s) => s.id === activeSheetId) ??
    createEmptyMonthlySheet(activeProfessor.id, DEFAULT_YEAR, selectedMonth);

  const activeAudit = auditStatuses.find((a) => a.id === activeSheetId);

  const profNotes = correctionNotes
    .filter((n) => n.professorId === currentUser.id && n.senderId !== currentUser.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unreadProfNotes = profNotes.filter((n) => !n.readAt);

  const handleSignOut = async () => {
    await signOutUser();
    setCurrentUserId(null);
    setHighlightWeek(null);
  };

  const handleJumpToCorrection = (month: number, weekIndex: number) => {
    setSelectedMonth(month);
    setHighlightWeek(weekIndex);
    setActiveScreen('sheet');
  };

  const handleImportExcelFile = async (
    file: File,
    targetMonth = selectedMonth,
    targetProfessorId = activeProfessor.id,
  ) => {
    if (targetProfessorId !== currentUser.id) {
      showToast('لا يمكن استيراد أو تعديل استمارة تدريسي آخر.');
      return;
    }
    try {
      const targetId = formatSheetId(targetProfessorId, DEFAULT_YEAR, targetMonth);
      const base =
        monthlySheets.find((s) => s.id === targetId) ??
        createEmptyMonthlySheet(targetProfessorId, DEFAULT_YEAR, targetMonth);
      const existingAudit = auditStatuses.find((a) => a.id === targetId);
      const lockEval = evaluateMonthlySheetLock(base, existingAudit);
      if (lockEval.isInputLocked) {
        showToast(
          lockEval.canUnlockEdit
            ? 'الاستمارة مقفلة حالياً — اضغط «تعديل» أولاً قبل استيراد ملف الإكسل.'
            : 'الاستمارة مرسلة أو معتمدة ولا يمكن تعديلها عبر الاستيراد.',
        );
        return;
      }
      const buffer = await file.arrayBuffer();
      const imported = await importProfessorMonthlyExcelBuffer(
        buffer,
        base,
        currentUser,
      );
      await saveMonthlySheetLocal(imported);
      showToast(`تم استيراد بيانات شهر ${ARABIC_MONTHS[targetMonth]} من ملف الإكسل بنجاح.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر قراءة ملف الإكسل (.xlsx).',
      );
    }
  };

  const handleBackupToDrive = async (
    targetMonth = selectedMonth,
    targetProfessorId = activeProfessor.id,
  ) => {
    try {
      const prof = users.find((u) => u.id === targetProfessorId) ?? activeProfessor;
      const pr = profiles.find((p) => p.userId === prof.id) ?? activeProfile;
      const targetId = formatSheetId(prof.id, DEFAULT_YEAR, targetMonth);
      const sheet =
        monthlySheets.find((s) => s.id === targetId) ??
        createEmptyMonthlySheet(prof.id, DEFAULT_YEAR, targetMonth);
      const driveToken = getGoogleDriveAccessToken();
      const res = await backupExcelToGoogleDrive(
        prof,
        pr,
        sheet,
        holidays,
        settings,
        driveToken,
      );
      showToast(
        res.mode === 'cloud-drive'
          ? `تم رفع النسخة الاحتياطية (${res.entry.filename}) إلى حسابك في Google Drive بنجاح.`
          : `تم حفظ النسخة (${res.entry.filename}) في أرشيف المتصفح المحلي. للرفع المباشر إلى Google Drive اربط مفاتيح Firebase OAuth أولاً.`,
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر حفظ النسخة الاحتياطية إلى Drive.',
      );
    }
  };

  const unlockProfessorSheetForCorrection = async (
    professorId: string,
    month: number,
  ) => {
    const sheetId = formatSheetId(professorId, DEFAULT_YEAR, month);
    const existing = await db.monthlySheets.get(sheetId);
    if (existing) {
      await saveMonthlySheetLocal({
        ...existing,
        savedLocked: false,
        submittedAt: null,
      });
    }
  };

  const handleSaveAndLockSheet = async (sheet: MonthlySheet) => {
    if (sheet.professorId !== currentUser.id) return;
    await saveMonthlySheetLocal({
      ...sheet,
      savedLocked: true,
    });
    showToast('تم حفظ الاستمارة وقفل التعديل. اضغط «تعديل» في أي وقت لفك القفل.');
  };

  const handleUnlockSheetForEdit = async (sheet: MonthlySheet) => {
    if (sheet.professorId !== currentUser.id) return;
    await saveMonthlySheetLocal({
      ...sheet,
      savedLocked: false,
    });
    showToast('تم فك قفل الاستمارة — يمكنك الآن تعديل البيانات.');
  };

  const handleSubmitSheetForAudit = async (sheet: MonthlySheet) => {
    if (sheet.professorId !== currentUser.id) return;
    const now = new Date().toISOString();
    await saveMonthlySheetLocal({
      ...sheet,
      savedLocked: true,
      submittedAt: now,
    });
    await saveAuditStatusLocal({
      id: sheet.id,
      professorId: sheet.professorId,
      year: sheet.year,
      month: sheet.month,
      status: 'PENDING_REVIEW',
      updatedById: currentUser.id,
      updatedByName: currentUser.fullName,
      note: 'تم الاعتماد والإرسال للتدقيق المالي',
      updatedAt: now,
    });
    showToast(
      'تم الاعتماد. لديك مهلة 30 دقيقة لسحب الاعتماد والتعديل قبل وصول الاستمارة للمدقق المالي.',
    );
  };

  const handleWithdrawSheetSubmission = async (sheet: MonthlySheet) => {
    if (sheet.professorId !== currentUser.id) return;
    await saveMonthlySheetLocal({
      ...sheet,
      savedLocked: false,
      submittedAt: null,
    });
    await deleteAuditStatusLocal(sheet.id);
    showToast('تم سحب الاعتماد بنجاح — يمكنك الآن تعديل الاستمارة وإعادة إرسالها.');
  };

  const handleSetAuditStatus = async (
    professorId: string,
    month: number,
    status: AuditStatus,
    note: string,
  ) => {
    await saveAuditStatusLocal({
      id: formatSheetId(professorId, DEFAULT_YEAR, month),
      professorId,
      year: DEFAULT_YEAR,
      month,
      status,
      updatedById: currentUser.id,
      updatedByName: currentUser.fullName,
      note,
      updatedAt: new Date().toISOString(),
    });
    if (status === 'CORRECTION_REQUIRED') {
      await unlockProfessorSheetForCorrection(professorId, month);
      showToast('تم فتح التعديل للتدريسي (مطلوب تعديل) ليقوم بالتعديل بنفسه.');
    } else {
      showToast(`تم تحديث حالة التدقيق المالي إلى: ${note}.`);
    }
  };

  const handleSendCorrectionNote = async (
    professorId: string,
    month: number,
    weekIndex: number,
    content: string,
  ) => {
    const now = new Date().toISOString();
    await saveCorrectionNoteLocal({
      id: createId('cn'),
      professorId,
      year: DEFAULT_YEAR,
      month,
      weekIndex,
      senderId: currentUser.id,
      senderName: currentUser.fullName,
      senderRole: currentUser.role,
      content,
      status: 'OPEN',
      deliveredAt: null,
      readAt: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    await saveAuditStatusLocal({
      id: formatSheetId(professorId, DEFAULT_YEAR, month),
      professorId,
      year: DEFAULT_YEAR,
      month,
      status: 'CORRECTION_REQUIRED',
      updatedById: currentUser.id,
      updatedByName: currentUser.fullName,
      note: content,
      updatedAt: now,
    });
    await unlockProfessorSheetForCorrection(professorId, month);
    showToast('تم إرسال الملاحظة إلى التدريسي بنجاح.');
  };

  const handleSendBroadcastNote = async (
    professorIds: string[],
    month: number,
    weekIndex: number,
    content: string,
  ) => {
    const targets = professorIds.filter((pid) => pid !== currentUser.id);
    if (targets.length === 0) return;
    const now = new Date().toISOString();
    for (const professorId of targets) {
      await saveCorrectionNoteLocal({
        id: createId('cn'),
        professorId,
        year: DEFAULT_YEAR,
        month,
        weekIndex,
        senderId: currentUser.id,
        senderName: currentUser.fullName,
        senderRole: currentUser.role,
        content,
        status: 'OPEN',
        deliveredAt: null,
        readAt: null,
        resolvedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    }
    showToast(`تم إرسال التبليغ إلى جميع التدريسيين (${targets.length} تدريسي) بنجاح.`);
  };

  const handleMarkResolved = async (note: CorrectionNote) => {
    const now = new Date().toISOString();
    await saveCorrectionNoteLocal({
      ...note,
      status: 'RESOLVED',
      readAt: note.readAt ?? now,
      resolvedAt: now,
      updatedAt: now,
    });
    showToast('تم وسم الملاحظة بـ «تم التصحيح» بنجاح.');
  };

  const handleMarkRead = async (note: CorrectionNote) => {
    if (note.readAt) return;
    const now = new Date().toISOString();
    await saveCorrectionNoteLocal({
      ...note,
      readAt: now,
      updatedAt: now,
    });
  };

  const handleMarkAllProfNotesRead = async () => {
    const now = new Date().toISOString();
    for (const note of unreadProfNotes) {
      await saveCorrectionNoteLocal({
        ...note,
        readAt: now,
        updatedAt: now,
      });
    }
  };

  const handleUpdateCorrectionNote = async (
    note: CorrectionNote,
    newContent: string,
  ) => {
    const elapsedMs = Date.now() - Date.parse(note.createdAt);
    if (elapsedMs > 15 * 60 * 1000) {
      showToast('انتهت مهلة التعديل (15 دقيقة) ولا يمكن تعديل هذه الملاحظة.');
      return;
    }
    const now = new Date().toISOString();
    await saveCorrectionNoteLocal({
      ...note,
      content: newContent,
      updatedAt: now,
    });
    showToast('تم تعديل الملاحظة بنجاح.');
  };

  const handleDeleteCorrectionNote = async (note: CorrectionNote) => {
    const elapsedMs = Date.now() - Date.parse(note.createdAt);
    if (elapsedMs > 15 * 60 * 1000) {
      showToast('انتهت مهلة الحذف (15 دقيقة) ولا يمكن حذف هذه الملاحظة.');
      return;
    }
    await deleteCorrectionNoteLocal(note.id);
    showToast('تم حذف الملاحظة بنجاح.');
  };

  const handleExportProfExcel = async (prof: UserRecord, sheet: MonthlySheet) => {
    const pr = profiles.find((p) => p.userId === prof.id);
    await exportProfessorMonthlyExcel(prof, pr, sheet, holidays, settings);
    showToast(`تم تصدير استمارة ${prof.fullName} بصيغة Excel رسمي.`);
  };

  const handleExportDeptExcel = async (rows: DepartmentExportRow[], month: number) => {
    await exportDepartmentConsolidatedExcel(rows, DEFAULT_YEAR, month, settings);
    showToast(`تم تصدير كشف القسم المجمع لشهر ${ARABIC_MONTHS[month]}.`);
  };

  const handleExportSelectedProfessorsExcel = async (
    professorIds: string[],
    month: number,
  ) => {
    if (currentUser.role !== 'ADMIN') return;
    const selectedUsers = users.filter((u) => professorIds.includes(u.id));
    if (selectedUsers.length === 0) return;
    const items = selectedUsers.map((u) => {
      const sheetId = formatSheetId(u.id, DEFAULT_YEAR, month);
      const sheet =
        monthlySheets.find((s) => s.id === sheetId) ??
        createEmptyMonthlySheet(u.id, DEFAULT_YEAR, month);
      const profile = profiles.find((p) => p.userId === u.id);
      const audit = auditStatuses.find((a) => a.id === sheetId);
      return {
        user: u,
        profile,
        sheet,
        status: audit?.status ?? ('PENDING_REVIEW' as AuditStatus),
      };
    });
    await exportSelectedProfessorsExcel(items, DEFAULT_YEAR, month, holidays, settings);
    showToast(
      `تم تصدير ملف Excel شامل لبيانات ${items.length} تدريسي لشهر ${ARABIC_MONTHS[month]}.`,
    );
  };

  return (
    <Layout
      currentUser={currentUser}
      activeScreen={activeScreen}
      onNavigate={(screen) => {
        setActiveScreen(screen);
        if (screen === 'notifications' && currentUser.role === 'PROFESSOR') {
          void handleMarkAllProfNotesRead();
        }
        if (screen !== 'sheet') setHighlightWeek(null);
      }}
      onSignOut={handleSignOut}
      toastMessage={lastMessage}
      unreadNotificationsCount={
        currentUser.role === 'PROFESSOR' ? unreadProfNotes.length : 0
      }
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {activeScreen === 'dashboard' && (
        <ProfessorDashboard
          professor={activeProfessor}
          profile={activeProfile}
          sheet={activeSheet}
          holidays={holidays}
          settings={settings}
          auditStatus={activeAudit}
          openNotes={unreadProfNotes}
          selectedMonth={selectedMonth}
          onMonthChange={(m) => {
            setSelectedMonth(m);
            setHighlightWeek(null);
          }}
          onJumpToCorrection={handleJumpToCorrection}
          onExportExcel={() => void handleExportProfExcel(activeProfessor, activeSheet)}
          onImportExcelFile={(f) => void handleImportExcelFile(f, selectedMonth)}
          onBackupToDrive={() => void handleBackupToDrive(selectedMonth)}
        />
      )}

      {activeScreen === 'sheet' && (
        <MonthlySheetView
          professor={activeProfessor}
          profile={activeProfile}
          sheet={activeSheet}
          holidays={holidays}
          settings={settings}
          auditStatus={activeAudit}
          selectedMonth={selectedMonth}
          highlightWeek={highlightWeek}
          onMonthChange={(m) => {
            setSelectedMonth(m);
            setHighlightWeek(null);
          }}
          onUpdateSheet={(next) => {
            if (next.professorId !== currentUser.id) return;
            void saveMonthlySheetLocal(next);
          }}
          onUpdateProfessorMeta={(patch) => {
            if (activeProfessor.id !== currentUser.id) return;
            void saveUserLocal({ ...activeProfessor, ...patch });
          }}
          onToggleAutoDeductHolidays={(enabled) => {
            if (activeProfile.userId !== currentUser.id) return;
            void saveProfileLocal({ ...activeProfile, autoDeductHolidays: enabled });
          }}
          onSaveAndLock={() => void handleSaveAndLockSheet(activeSheet)}
          onUnlockForEdit={() => void handleUnlockSheetForEdit(activeSheet)}
          onSubmitForAudit={() => void handleSubmitSheetForAudit(activeSheet)}
          onWithdrawSubmission={() => void handleWithdrawSheetSubmission(activeSheet)}
          onExportExcel={() => void handleExportProfExcel(activeProfessor, activeSheet)}
        />
      )}

      {activeScreen === 'schedule' && (
        <ScheduleHolidaysView
          profile={activeProfile}
          holidays={holidays}
          year={DEFAULT_YEAR}
          selectedMonth={selectedMonth}
          onMonthChange={setSelectedMonth}
          onUpdateProfile={(next) => {
            if (next.userId !== currentUser.id) return;
            void saveProfileLocal(next);
          }}
        />
      )}

      {activeScreen === 'data' && (
        <DataManagementView
          currentUser={currentUser}
          professors={professors}
          selectedMonth={selectedMonth}
          year={DEFAULT_YEAR}
          onMonthChange={setSelectedMonth}
          onImportExcelFile={(f, m, pid) => void handleImportExcelFile(f, m, pid)}
          onExportExcel={(m) => {
            const sheetId = formatSheetId(currentUser.id, DEFAULT_YEAR, m);
            const sheet =
              monthlySheets.find((s) => s.id === sheetId) ??
              createEmptyMonthlySheet(currentUser.id, DEFAULT_YEAR, m);
            void handleExportProfExcel(currentUser, sheet);
          }}
          onBackupToDrive={(m) => handleBackupToDrive(m, currentUser.id)}
          onExportSelectedProfessorsExcel={(pids, m) =>
            void handleExportSelectedProfessorsExcel(pids, m)
          }
        />
      )}

      {activeScreen === 'about' && <AboutView />}

      {activeScreen === 'notifications' && (
        <NotificationsChatView
          correctionNotes={profNotes}
          onJumpToCorrection={handleJumpToCorrection}
          onMarkResolved={(n) => void handleMarkResolved(n)}
          onMarkRead={(n) => void handleMarkRead(n)}
        />
      )}

      {activeScreen === 'accountant' &&
        (currentUser.role === 'ACCOUNTANT' || currentUser.role === 'ADMIN') && (
        <AccountantPortal
          professors={professors}
          profiles={profiles}
          sheets={monthlySheets}
          holidays={holidays}
          settings={settings}
          auditStatuses={auditStatuses}
          correctionNotes={correctionNotes}
          year={DEFAULT_YEAR}
          onSetAuditStatus={(pid, m, s, note) =>
            void handleSetAuditStatus(pid, m, s, note)
          }
          onSendCorrectionNote={(pid, m, w, c) =>
            void handleSendCorrectionNote(pid, m, w, c)
          }
          onUpdateCorrectionNote={(n, content) =>
            void handleUpdateCorrectionNote(n, content)
          }
          onDeleteCorrectionNote={(n) => void handleDeleteCorrectionNote(n)}
          onExportProfessorExcel={(p, s) => void handleExportProfExcel(p, s)}
        />
      )}

      {activeScreen === 'admin' && currentUser.role === 'ADMIN' && (
        <AdminPortal
          currentUser={currentUser}
          users={users}
          profiles={profiles}
          sheets={monthlySheets}
          holidays={holidays}
          settings={settings}
          auditStatuses={auditStatuses}
          correctionNotes={correctionNotes}
          year={DEFAULT_YEAR}
          searchQuery={searchQuery}
          onSaveUser={(u) => {
            void saveUserLocal(u);
            showToast(`تم تحديث بيانات ${u.fullName} بنجاح.`);
          }}
          onSaveHoliday={(h: HolidayRecord) => void saveHolidayLocal(h)}
          onDeleteHoliday={(id) => void deleteHolidayLocal(id)}
          onSaveSettings={(s) => void saveSettingsLocal(s)}
          onSendCorrectionNote={(pid, m, w, c) =>
            void handleSendCorrectionNote(pid, m, w, c)
          }
          onSendBroadcastNote={(pids, m, w, c) =>
            void handleSendBroadcastNote(pids, m, w, c)
          }
          onUnlockProfessorSheet={(pid, m) =>
            void handleSetAuditStatus(pid, m, 'CORRECTION_REQUIRED', 'فتح التعديل للتدريسي')
          }
          onUpdateCorrectionNote={(n, content) =>
            void handleUpdateCorrectionNote(n, content)
          }
          onDeleteCorrectionNote={(n) => void handleDeleteCorrectionNote(n)}
          onExportDepartmentExcel={(rows, m) => void handleExportDeptExcel(rows, m)}
        />
      )}
    </Layout>
  );
}
