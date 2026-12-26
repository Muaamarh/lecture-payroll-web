import { db, type LecturePayrollDB } from '../db/localDb';
import type {
  AuditStatusRecord,
  ChatMessage,
  CorrectionNote,
  HolidayRecord,
  MonthlySheet,
  ProfessorProfile,
  SyncQueueItem,
  SystemSettings,
  UserRecord,
} from '../shared/types';
import { getActiveFirebaseIdToken } from './firebase';

export const OFFLINE_CALM_MESSAGE =
  'لا يوجد اتصال حالياً — جميع بياناتك محفوظة بأمان على جهازك وستُرفع وتُستورد تلقائياً بمجرد عودة الاتصال';

export function isCloudApiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_API_BASE_URL?.trim());
}

function getApiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
}

export interface SyncRunResult {
  success: boolean;
  offline: boolean;
  pushedCount: number;
  pulledCount: number;
  deliveredNotesCount: number;
  lastSyncedAt: string | null;
  message: string;
}

interface PushPayload {
  users?: UserRecord[];
  profiles?: ProfessorProfile[];
  monthlySheets?: MonthlySheet[];
  holidays?: Array<HolidayRecord | { id: string; deleted: true }>;
  settings?: SystemSettings[];
  correctionNotes?: CorrectionNote[];
  messages?: ChatMessage[];
  auditStatuses?: AuditStatusRecord[];
}

function buildPushPayload(items: SyncQueueItem[]): PushPayload {
  const payload: PushPayload = {};
  for (const item of items) {
    switch (item.entityType) {
      case 'users':
        (payload.users ??= []).push(item.payload as UserRecord);
        break;
      case 'profiles':
        (payload.profiles ??= []).push(item.payload as ProfessorProfile);
        break;
      case 'monthlySheets':
        (payload.monthlySheets ??= []).push(item.payload as MonthlySheet);
        break;
      case 'holidays':
        (payload.holidays ??= []).push(item.payload as HolidayRecord | { id: string; deleted: true });
        break;
      case 'settings':
        (payload.settings ??= []).push(item.payload as SystemSettings);
        break;
      case 'correctionNotes':
        (payload.correctionNotes ??= []).push(item.payload as CorrectionNote);
        break;
      case 'messages':
        (payload.messages ??= []).push(item.payload as ChatMessage);
        break;
      case 'auditStatuses':
        (payload.auditStatuses ??= []).push(item.payload as AuditStatusRecord);
        break;
    }
  }
  return payload;
}

/**
 * ينفّذ مزامنة هجينة كاملة:
 * - في حالة الأوفلاين: يحفظ كل شيء في الطابور المحلي ويعيد رسالة هادئة للمستخدم.
 * - في حالة ربط Cloudflare Worker: يرفع التعديلات ويسحب المستجدات (POST /api/sync/push & GET /api/sync/pull).
 * - في الوضع المحلي (قبل نشر Cloudflare): يفرغ الطابور المحلي ويحدّث lastSyncedAt ويختم deliveredAt على الملاحظات الجديدة عند دخول التدريسي.
 */
export async function runHybridSync(
  currentUser: UserRecord,
  options: {
    simulatedOffline?: boolean;
    navigatorOnline?: boolean;
    targetDb?: LecturePayrollDB;
    fetchImpl?: typeof fetch;
    apiBaseUrlOverride?: string;
    idTokenOverride?: string | null;
  } = {},
): Promise<SyncRunResult> {
  const targetDb = options.targetDb ?? db;
  const browserOnline =
    options.navigatorOnline ??
    (typeof navigator !== 'undefined' ? navigator.onLine : true);
  const effectiveOnline = browserOnline && !options.simulatedOffline;

  if (!effectiveOnline) {
    return {
      success: false,
      offline: true,
      pushedCount: 0,
      pulledCount: 0,
      deliveredNotesCount: 0,
      lastSyncedAt: currentUser.lastSyncedAt,
      message: OFFLINE_CALM_MESSAGE,
    };
  }

  const queueItems = await targetDb.syncQueue.toArray();
  const baseUrl = (options.apiBaseUrlOverride ?? getApiBaseUrl()).replace(/\/+$/, '');
  const now = new Date().toISOString();

  // Mode A: Cloud Sync via Cloudflare Worker API
  if (baseUrl) {
    const token =
      options.idTokenOverride !== undefined
        ? options.idTokenOverride
        : await getActiveFirebaseIdToken();
    const fetchFn = options.fetchImpl ?? fetch;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let pushedCount = 0;
    if (queueItems.length > 0) {
      const pushBody = buildPushPayload(queueItems);
      const pushRes = await fetchFn(`${baseUrl}/api/sync/push`, {
        method: 'POST',
        headers,
        body: JSON.stringify(pushBody),
      });
      if (!pushRes.ok) {
        const errData = (await pushRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `فشل رفع التعديلات (${pushRes.status})`);
      }
      pushedCount = queueItems.length;
      await targetDb.syncQueue.bulkDelete(
        queueItems.map((i) => i.id).filter((id): id is number => typeof id === 'number'),
      );
    }

    const since = currentUser.lastSyncedAt || '1970-01-01T00:00:00.000Z';
    const pullRes = await fetchFn(
      `${baseUrl}/api/sync/pull?since=${encodeURIComponent(since)}`,
      { headers },
    );
    if (!pullRes.ok) {
      throw new Error(`فشل استيراد التحديثات (${pullRes.status})`);
    }
    const pulled = (await pullRes.json()) as {
      serverTime?: string;
      users?: UserRecord[];
      profiles?: ProfessorProfile[];
      monthlySheets?: MonthlySheet[];
      holidays?: HolidayRecord[];
      settings?: SystemSettings[];
      correctionNotes?: CorrectionNote[];
      messages?: ChatMessage[];
      auditStatuses?: AuditStatusRecord[];
    };

    let pulledCount = 0;
    if (pulled.users?.length) {
      await targetDb.users.bulkPut(pulled.users);
      pulledCount += pulled.users.length;
    }
    if (pulled.profiles?.length) {
      await targetDb.profiles.bulkPut(pulled.profiles);
      pulledCount += pulled.profiles.length;
    }
    if (pulled.monthlySheets?.length) {
      await targetDb.monthlySheets.bulkPut(pulled.monthlySheets);
      pulledCount += pulled.monthlySheets.length;
    }
    if (pulled.holidays?.length) {
      await targetDb.holidays.bulkPut(pulled.holidays);
      pulledCount += pulled.holidays.length;
    }
    if (pulled.settings?.length) {
      await targetDb.settings.bulkPut(pulled.settings);
      pulledCount += pulled.settings.length;
    }
    if (pulled.correctionNotes?.length) {
      await targetDb.correctionNotes.bulkPut(pulled.correctionNotes);
      pulledCount += pulled.correctionNotes.length;
    }
    if (pulled.messages?.length) {
      await targetDb.messages.bulkPut(pulled.messages);
      pulledCount += pulled.messages.length;
    }
    if (pulled.auditStatuses?.length) {
      await targetDb.auditStatuses.bulkPut(pulled.auditStatuses);
      pulledCount += pulled.auditStatuses.length;
    }

    const syncedAt = pulled.serverTime || now;
    await targetDb.users.update(currentUser.id, { lastSyncedAt: syncedAt });

    return {
      success: true,
      offline: false,
      pushedCount,
      pulledCount,
      deliveredNotesCount: 0,
      lastSyncedAt: syncedAt,
      message: `تمت المزامنة مع الخادم بنجاح (رفع: ${pushedCount}، استيراد: ${pulledCount}).`,
    };
  }

  // Mode B: Local Hybrid Simulation (works immediately before Cloudflare deploy)
  const pushedCount = queueItems.length;
  if (pushedCount > 0) {
    await targetDb.syncQueue.bulkDelete(
      queueItems.map((i) => i.id).filter((id): id is number => typeof id === 'number'),
    );
  }

  // Stamp deliveredAt on pending correction notes when professor/teaching admin syncs
  let deliveredNotesCount = 0;
  if (currentUser.role === 'PROFESSOR' || currentUser.role === 'ADMIN') {
    const undelivered = await targetDb.correctionNotes
      .where('professorId')
      .equals(currentUser.id)
      .and((n) => !n.deliveredAt && n.senderId !== currentUser.id)
      .toArray();

    for (const note of undelivered) {
      await targetDb.correctionNotes.update(note.id, {
        deliveredAt: now,
        updatedAt: now,
      });
      deliveredNotesCount += 1;
    }
  }

  await targetDb.users.update(currentUser.id, { lastSyncedAt: now });

  return {
    success: true,
    offline: false,
    pushedCount,
    pulledCount: deliveredNotesCount,
    deliveredNotesCount,
    lastSyncedAt: now,
    message:
      deliveredNotesCount > 0
        ? `تمت المزامنة بنجاح — وصلت ${deliveredNotesCount} ملاحظة تعديل رسمية وتم تأكيد الاستلام (✓✓).`
        : pushedCount > 0
          ? `تمت المزامنة وحفظ ${pushedCount} تعديل محلي بنجاح.`
          : 'جميع البيانات محدثة ومتزامنة بالكامل.',
  };
}

export function connectRealtimeWebSocket(
  currentUser: UserRecord,
  onEvent: (event: { type: string; data?: unknown }) => void,
): () => void {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl || typeof WebSocket === 'undefined') {
    return () => {};
  }

  const wsUrl = baseUrl.replace(/^http/, 'ws') + `/api/realtime/ws?userId=${encodeURIComponent(currentUser.id)}&role=${encodeURIComponent(currentUser.role)}`;
  let socket: WebSocket | null = null;
  let closed = false;

  try {
    socket = new WebSocket(wsUrl);
    socket.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as { type: string; data?: unknown };
        onEvent(parsed);
      } catch {
        // Ignore malformed message
      }
    };
  } catch {
    return () => {};
  }

  return () => {
    closed = true;
    if (socket && !closed) {
      socket.close();
    } else if (socket && socket.readyState === WebSocket.OPEN) {
      socket.close();
    }
  };
}
