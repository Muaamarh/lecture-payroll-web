import { verifyFirebaseIdToken, type VerifiedFirebaseToken } from './auth';
import { RealtimeRoom } from './realtimeRoom';

export { RealtimeRoom };

export interface D1PreparedStatementLike {
  bind: (...values: unknown[]) => D1PreparedStatementLike;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  all: <T = Record<string, unknown>>() => Promise<{ results: T[] }>;
  run: () => Promise<{ success: boolean }>;
}

export interface D1DatabaseLike {
  prepare: (sql: string) => D1PreparedStatementLike;
}

export interface R2BucketLike {
  put: (key: string, value: string | ArrayBuffer) => Promise<void>;
  list: () => Promise<{ objects: Array<{ key: string; size: number; uploaded: Date }> }>;
}

export interface DurableObjectNamespaceLike {
  idFromName: (name: string) => unknown;
  get: (id: unknown) => { fetch: (input: string | Request, init?: RequestInit) => Promise<Response> };
}

export interface WorkerEnv {
  DB: D1DatabaseLike;
  BACKUPS_BUCKET?: R2BucketLike;
  REALTIME_ROOM?: DurableObjectNamespaceLike;
  FIREBASE_PROJECT_ID: string;
}

export type WorkerRole = 'PROFESSOR' | 'ACCOUNTANT' | 'ADMIN';

export interface DbUserRow {
  id: string;
  firebase_uid: string | null;
  email: string;
  full_name: string;
  role: WorkerRole;
  academic_title: string;
  position: string;
  department: string;
  college: string;
  university: string;
  weekly_quota: number;
  active: number;
  last_synced_at: string | null;
  updated_at: string;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

function mapUserRow(row: DbUserRow) {
  return {
    id: row.id,
    firebaseUid: row.firebase_uid,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    academicTitle: row.academic_title,
    position: row.position,
    department: row.department,
    college: row.college,
    university: row.university,
    weeklyQuota: row.weekly_quota,
    active: row.active === 1,
    lastSyncedAt: row.last_synced_at,
    updatedAt: row.updated_at,
  };
}

function hasItems(arr: unknown): arr is Array<Record<string, unknown>> {
  return Array.isArray(arr) && arr.length > 0;
}

async function notifyRealtime(env: WorkerEnv, payload: unknown): Promise<void> {
  if (!env.REALTIME_ROOM) return;
  try {
    const id = env.REALTIME_ROOM.idFromName('department-global');
    const stub = env.REALTIME_ROOM.get(id);
    await stub.fetch('https://realtime/broadcast', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking notification
  }
}

export interface HandleRequestOptions {
  authOverride?: VerifiedFirebaseToken;
}

/**
 * المعالج الرئيسي لنقاط النهاية في Cloudflare Workers مع فرض حماية RBAC الصارمة.
 */
export async function handleRequest(
  request: Request,
  env: WorkerEnv,
  options: HandleRequestOptions = {},
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const path = url.pathname;
  const now = new Date().toISOString();

  // 1. Public health check
  if (path === '/api/health' && request.method === 'GET') {
    return jsonResponse({ ok: true, serverTime: now });
  }

  // 5. WebSocket upgrade forwarded to Durable Object
  if (path === '/api/realtime/ws' && request.method === 'GET') {
    if (!env.REALTIME_ROOM) {
      return jsonResponse({ error: 'Realtime room binding unavailable' }, 503);
    }
    const id = env.REALTIME_ROOM.idFromName('department-global');
    return env.REALTIME_ROOM.get(id).fetch(request);
  }

  // Authenticate all remaining endpoints via Firebase ID Token
  let verified: VerifiedFirebaseToken;
  if (options.authOverride) {
    verified = options.authOverride;
  } else {
    const authHeader = request.headers.get('Authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return jsonResponse({ error: 'Missing Authorization Bearer token' }, 401);
    }
    try {
      verified = await verifyFirebaseIdToken(match[1], env.FIREBASE_PROJECT_ID);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Invalid token' },
        401,
      );
    }
  }

  // Lookup user & authoritative role from D1 (supporting normalized email as ID)
  const emailId = verified.email.trim().toLowerCase();
  const userRow = await env.DB.prepare(
    'SELECT * FROM users WHERE id = ? OR firebase_uid = ? OR LOWER(email) = LOWER(?) LIMIT 1',
  )
    .bind(emailId, verified.uid, emailId)
    .first<DbUserRow>();

  if (!userRow || userRow.active !== 1) {
    return jsonResponse({ error: 'User not authorized or inactive' }, 403);
  }

  // 2. GET /api/auth/me
  if (path === '/api/auth/me' && request.method === 'GET') {
    return jsonResponse({ user: mapUserRow(userRow), serverTime: now });
  }

  // 3. POST /api/sync/push (Strict RBAC Enforcement)
  if (path === '/api/sync/push' && request.method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    // ACCOUNTANT: 100% READ-ONLY for sheets, profiles, holidays, settings, users
    if (userRow.role === 'ACCOUNTANT') {
      if (
        hasItems(body.users) ||
        hasItems(body.profiles) ||
        hasItems(body.monthlySheets) ||
        hasItems(body.holidays) ||
        hasItems(body.settings)
      ) {
        return jsonResponse(
          {
            error:
              'HTTP 403 Forbidden: المحاسب يملك صلاحية قراءة وتدقيق فقط ولا يُسمح له بتعديل الاستمارات أو الأجور أو العطل.',
          },
          403,
        );
      }
    }

    // PROFESSOR: only own profile, own sheets, own messages, and resolving own correction notes
    if (userRow.role === 'PROFESSOR') {
      if (
        hasItems(body.users) ||
        hasItems(body.holidays) ||
        hasItems(body.settings) ||
        hasItems(body.auditStatuses)
      ) {
        return jsonResponse(
          {
            error:
              'HTTP 403 Forbidden: لا يملك التدريسي صلاحية تعديل الحسابات أو العطل أو الأجور أو حالة التدقيق المالي.',
          },
          403,
        );
      }

      if (hasItems(body.profiles)) {
        for (const p of body.profiles) {
          if (p.userId !== userRow.id) {
            return jsonResponse(
              { error: 'HTTP 403 Forbidden: لا يمكن تعديل ملف تدريسي آخر.' },
              403,
            );
          }
        }
      }

      if (hasItems(body.monthlySheets)) {
        for (const s of body.monthlySheets) {
          const canonicalId = `${userRow.id}:${s.year}-${String(s.month).padStart(2, '0')}`;
          if (s.professorId !== userRow.id || (s.id && s.id !== canonicalId)) {
            return jsonResponse(
              { error: 'HTTP 403 Forbidden: لا يمكن تعديل أو انتحال معرف استمارة تدريسي آخر.' },
              403,
            );
          }
          const existingAudit = await env.DB.prepare(
            'SELECT status FROM audit_statuses WHERE id = ? LIMIT 1',
          )
            .bind(canonicalId)
            .first<{ status: string }>();
          if (existingAudit?.status === 'APPROVED') {
            return jsonResponse(
              {
                error:
                  'HTTP 403 Forbidden: الاستمارة معتمدة نهائياً ولا يمكن تعديلها إلا بعد فتح التعديل من المدقق.',
              },
              403,
            );
          }
        }
      }

      if (hasItems(body.correctionNotes)) {
        for (const n of body.correctionNotes) {
          if (n.professorId !== userRow.id || n.status !== 'RESOLVED') {
            return jsonResponse(
              {
                error:
                  'HTTP 403 Forbidden: يُسمح للتدريسي فقط بوسم ملاحظاته الخاصة بحالة تم التصحيح.',
              },
              403,
            );
          }
        }
      }

      if (hasItems(body.messages)) {
        for (const m of body.messages) {
          if (m.professorId !== userRow.id) {
            return jsonResponse(
              { error: 'HTTP 403 Forbidden: لا يمكن إرسال رسالة ضمن محادثة تدريسي آخر.' },
              403,
            );
          }
        }
      }
    }

    if (userRow.role === 'ADMIN') {
      if (hasItems(body.profiles)) {
        for (const p of body.profiles) {
          if (p.userId !== userRow.id) {
            return jsonResponse(
              {
                error:
                  'HTTP 403 Forbidden: لا يملك رئيس القسم أو الأدمن صلاحية تعديل جدول أو بيانات تدريسي آخر — يحق للتدريسي فقط تعديل بياناته.',
              },
              403,
            );
          }
        }
      }
      if (hasItems(body.monthlySheets)) {
        for (const s of body.monthlySheets) {
          const canonicalId = `${userRow.id}:${s.year}-${String(s.month).padStart(2, '0')}`;
          if (s.professorId !== userRow.id || (s.id && s.id !== canonicalId)) {
            return jsonResponse(
              {
                error:
                  'HTTP 403 Forbidden: لا يملك رئيس القسم أو الأدمن صلاحية تعديل ساعات أو انتحال استمارة تدريسي آخر — يمكن فتح التعديل فقط ليعدّل التدريسي بنفسه.',
              },
              403,
            );
          }
        }
      }
    }

    // Apply permitted upserts
    if (userRow.role === 'ADMIN' && hasItems(body.users)) {
      for (const u of body.users) {
        await env.DB.prepare(
          `INSERT INTO users (id, firebase_uid, email, full_name, role, academic_title, position, department, college, university, weekly_quota, active, last_synced_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             email=excluded.email, full_name=excluded.full_name, role=excluded.role,
             academic_title=excluded.academic_title, position=excluded.position,
             weekly_quota=excluded.weekly_quota, active=excluded.active, updated_at=excluded.updated_at`,
        )
          .bind(
            u.id,
            u.firebaseUid ?? null,
            u.email,
            u.fullName,
            u.role,
            u.academicTitle,
            u.position ?? '',
            u.department ?? '',
            u.college ?? '',
            u.university ?? '',
            u.weeklyQuota ?? 8,
            u.active === false ? 0 : 1,
            u.lastSyncedAt ?? null,
            u.updatedAt ?? now,
          )
          .run();
      }
    }

    if ((userRow.role === 'PROFESSOR' || userRow.role === 'ADMIN') && hasItems(body.profiles)) {
      for (const p of body.profiles) {
        await env.DB.prepare(
          `INSERT INTO professor_profiles (user_id, data_json, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET data_json=excluded.data_json, updated_at=excluded.updated_at
           WHERE excluded.updated_at >= professor_profiles.updated_at`,
        )
          .bind(userRow.id, JSON.stringify({ ...p, userId: userRow.id }), p.updatedAt ?? now)
          .run();
      }
    }

    if ((userRow.role === 'PROFESSOR' || userRow.role === 'ADMIN') && hasItems(body.monthlySheets)) {
      for (const s of body.monthlySheets) {
        const canonicalId = `${userRow.id}:${s.year}-${String(s.month).padStart(2, '0')}`;
        const safeSheet = { ...s, id: canonicalId, professorId: userRow.id };
        await env.DB.prepare(
          `INSERT INTO monthly_sheets (id, professor_id, year, month, data_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET data_json=excluded.data_json, updated_at=excluded.updated_at
           WHERE excluded.updated_at >= monthly_sheets.updated_at`,
        )
          .bind(canonicalId, userRow.id, s.year, s.month, JSON.stringify(safeSheet), s.updatedAt ?? now)
          .run();
      }
    }

    if (userRow.role === 'ADMIN' && hasItems(body.holidays)) {
      for (const h of body.holidays) {
        if (h.deleted === true) {
          await env.DB.prepare('DELETE FROM holidays WHERE id = ?').bind(h.id).run();
        } else {
          await env.DB.prepare(
            `INSERT INTO holidays (id, date, end_date, title, type, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET date=excluded.date, end_date=excluded.end_date, title=excluded.title, type=excluded.type, updated_at=excluded.updated_at`,
          )
            .bind(h.id, h.date, h.endDate ?? h.date, h.title, h.type, h.updatedAt ?? now)
            .run();
        }
      }
    }

    if (userRow.role === 'ADMIN' && hasItems(body.settings)) {
      for (const st of body.settings) {
        await env.DB.prepare(
          `INSERT INTO system_settings (id, rates_json, academic_year, updated_at)
           VALUES ('global', ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET rates_json=excluded.rates_json, academic_year=excluded.academic_year, updated_at=excluded.updated_at`,
        )
          .bind(JSON.stringify(st.rates), st.academicYear, st.updatedAt ?? now)
          .run();
      }
    }

    if (hasItems(body.correctionNotes)) {
      for (const n of body.correctionNotes) {
        if (userRow.role === 'PROFESSOR') {
          await env.DB.prepare(
            `UPDATE correction_notes SET status = 'RESOLVED', resolved_at = ?, updated_at = ?
             WHERE id = ? AND professor_id = ?`,
          )
            .bind(n.resolvedAt ?? now, now, n.id, userRow.id)
            .run();
        } else {
          await env.DB.prepare(
            `INSERT INTO correction_notes (id, professor_id, year, month, week_index, sender_id, sender_name, sender_role, content, status, delivered_at, resolved_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET content=excluded.content, status=excluded.status, resolved_at=excluded.resolved_at, updated_at=excluded.updated_at`,
          )
            .bind(
              n.id,
              n.professorId,
              n.year,
              n.month,
              n.weekIndex,
              userRow.id,
              userRow.full_name,
              userRow.role,
              n.content,
              n.status ?? 'OPEN',
              n.deliveredAt ?? null,
              n.resolvedAt ?? null,
              n.createdAt ?? now,
              n.updatedAt ?? now,
            )
            .run();
        }
      }
    }

    if (hasItems(body.messages)) {
      for (const m of body.messages) {
        await env.DB.prepare(
          `INSERT INTO messages (id, professor_id, sender_id, sender_name, sender_role, content, month, week_index, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO NOTHING`,
        )
          .bind(
            m.id,
            m.professorId,
            userRow.id,
            userRow.full_name,
            userRow.role,
            m.content,
            m.month ?? null,
            m.weekIndex ?? null,
            m.createdAt ?? now,
          )
          .run();
      }
    }

    if ((userRow.role === 'ACCOUNTANT' || userRow.role === 'ADMIN') && hasItems(body.auditStatuses)) {
      for (const a of body.auditStatuses) {
        await env.DB.prepare(
          `INSERT INTO audit_statuses (id, professor_id, year, month, status, updated_by_id, updated_by_name, note, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET status=excluded.status, updated_by_id=excluded.updated_by_id, updated_by_name=excluded.updated_by_name, note=excluded.note, updated_at=excluded.updated_at`,
        )
          .bind(
            a.id,
            a.professorId,
            a.year,
            a.month,
            a.status,
            userRow.id,
            userRow.full_name,
            a.note ?? '',
            a.updatedAt ?? now,
          )
          .run();
      }
    }

    await env.DB.prepare('UPDATE users SET last_synced_at = ? WHERE id = ?')
      .bind(now, userRow.id)
      .run();

    await notifyRealtime(env, { type: 'sync_updated', senderId: userRow.id, ts: now });

    return jsonResponse({ ok: true, serverTime: now });
  }

  // 4. GET /api/sync/pull?since=<timestamp>
  if (path === '/api/sync/pull' && request.method === 'GET') {
    const since = url.searchParams.get('since') || '1970-01-01T00:00:00.000Z';

    await env.DB.prepare('UPDATE users SET last_synced_at = ? WHERE id = ?')
      .bind(now, userRow.id)
      .run();

    // Auto-stamp delivered_at when PROFESSOR pulls pending correction notes
    let stampedDelivered = false;
    if (userRow.role === 'PROFESSOR') {
      await env.DB.prepare(
        `UPDATE correction_notes SET delivered_at = ?, updated_at = ?
         WHERE professor_id = ? AND delivered_at IS NULL`,
      )
        .bind(now, now, userRow.id)
        .run();
      stampedDelivered = true;
      await notifyRealtime(env, {
        type: 'notes_delivered',
        professorId: userRow.id,
        deliveredAt: now,
      });
    }

    const usersRes =
      userRow.role === 'PROFESSOR'
        ? await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userRow.id).all<DbUserRow>()
        : await env.DB.prepare('SELECT * FROM users').all<DbUserRow>();

    const sheetsRes =
      userRow.role === 'PROFESSOR'
        ? await env.DB.prepare(
            'SELECT data_json FROM monthly_sheets WHERE professor_id = ? AND updated_at >= ?',
          )
            .bind(userRow.id, since)
            .all<{ data_json: string }>()
        : await env.DB.prepare(
            'SELECT data_json FROM monthly_sheets WHERE updated_at >= ?',
          )
            .bind(since)
            .all<{ data_json: string }>();

    const notesRes =
      userRow.role === 'PROFESSOR'
        ? await env.DB.prepare(
            'SELECT * FROM correction_notes WHERE professor_id = ? AND updated_at >= ?',
          )
            .bind(userRow.id, since)
            .all<Record<string, unknown>>()
        : await env.DB.prepare(
            'SELECT * FROM correction_notes WHERE updated_at >= ?',
          )
            .bind(since)
            .all<Record<string, unknown>>();

    const msgsRes =
      userRow.role === 'PROFESSOR'
        ? await env.DB.prepare(
            'SELECT * FROM messages WHERE professor_id = ? AND created_at >= ?',
          )
            .bind(userRow.id, since)
            .all<Record<string, unknown>>()
        : await env.DB.prepare(
            'SELECT * FROM messages WHERE created_at >= ?',
          )
            .bind(since)
            .all<Record<string, unknown>>();

    const rawSheets = sheetsRes.results.map((r) => JSON.parse(r.data_json) as Record<string, unknown>);
    const visibleSheets =
      userRow.role === 'ACCOUNTANT'
        ? (
            await Promise.all(
              rawSheets.map(async (sheet) => {
                const submittedAt = typeof sheet.submittedAt === 'string' ? sheet.submittedAt : null;
                if (submittedAt) {
                  const elapsed = Date.now() - Date.parse(submittedAt);
                  return elapsed >= 30 * 60 * 1000 ? sheet : null;
                }
                const st = await env.DB.prepare(
                  'SELECT status FROM audit_statuses WHERE id = ? LIMIT 1',
                )
                  .bind(String(sheet.id || ''))
                  .first<{ status: string }>();
                if (st?.status === 'APPROVED' || st?.status === 'CORRECTION_REQUIRED') {
                  return sheet;
                }
                return null;
              }),
            )
          ).filter((s): s is Record<string, unknown> => s !== null)
        : rawSheets;

    return jsonResponse({
      serverTime: now,
      stampedDelivered,
      users: usersRes.results.map(mapUserRow),
      monthlySheets: visibleSheets,
      correctionNotes: notesRes.results.map((n) => ({
        id: n.id,
        professorId: n.professor_id,
        year: n.year,
        month: n.month,
        weekIndex: n.week_index,
        senderId: n.sender_id,
        senderName: n.sender_name,
        senderRole: n.sender_role,
        content: n.content,
        status: n.status,
        deliveredAt: n.delivered_at,
        resolvedAt: n.resolved_at,
        createdAt: n.created_at,
        updatedAt: n.updated_at,
      })),
      messages: msgsRes.results.map((m) => ({
        id: m.id,
        professorId: m.professor_id,
        senderId: m.sender_id,
        senderName: m.sender_name,
        senderRole: m.sender_role,
        content: m.content,
        month: m.month,
        weekIndex: m.week_index,
        createdAt: m.created_at,
      })),
    });
  }

  // 6. /api/admin/users (ADMIN only)
  if (path.startsWith('/api/admin/users')) {
    if (userRow.role !== 'ADMIN') {
      return jsonResponse(
        { error: 'HTTP 403 Forbidden: إدارة المستخدمين متاحة للأدمن فقط.' },
        403,
      );
    }

    if (request.method === 'GET') {
      const res = await env.DB.prepare('SELECT * FROM users').all<DbUserRow>();
      return jsonResponse({ users: res.results.map(mapUserRow) });
    }

    if (request.method === 'POST' || request.method === 'PUT') {
      const u = (await request.json()) as Record<string, unknown>;
      const normEmail = String(u.email ?? '').trim().toLowerCase();
      const targetId = String(u.id || normEmail);
      await env.DB.prepare(
        `INSERT INTO users (id, firebase_uid, email, full_name, role, academic_title, position, department, college, university, weekly_quota, active, last_synced_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           email=excluded.email, full_name=excluded.full_name, role=excluded.role,
           academic_title=excluded.academic_title, position=excluded.position,
           weekly_quota=excluded.weekly_quota, active=excluded.active, updated_at=excluded.updated_at`,
      )
        .bind(
          targetId,
          u.firebaseUid ?? null,
          normEmail,
          u.fullName,
          u.role,
          u.academicTitle,
          u.position ?? '',
          u.department ?? '',
          u.college ?? '',
          u.university ?? '',
          u.weeklyQuota ?? 8,
          u.active === false ? 0 : 1,
          u.lastSyncedAt ?? null,
          now,
        )
        .run();
      return jsonResponse({ ok: true, id: targetId });
    }

    if (request.method === 'DELETE') {
      const id = path.split('/').pop();
      if (!id) return jsonResponse({ error: 'Missing user id' }, 400);
      await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
      return jsonResponse({ ok: true, deletedId: id });
    }
  }

  // 7. R2 Backups archive & list
  if (path === '/api/backups/archive' && request.method === 'POST') {
    if (!env.BACKUPS_BUCKET) {
      return jsonResponse({ error: 'R2 BACKUPS_BUCKET not configured' }, 503);
    }
    const content = await request.text();
    const key = `backups/${now.slice(0, 10)}/${userRow.id}-${Date.now()}.lectdb.json`;
    await env.BACKUPS_BUCKET.put(key, content);
    return jsonResponse({ ok: true, key });
  }

  if (path === '/api/backups/list' && request.method === 'GET') {
    if (!env.BACKUPS_BUCKET) {
      return jsonResponse({ error: 'R2 BACKUPS_BUCKET not configured' }, 503);
    }
    const list = await env.BACKUPS_BUCKET.list();
    return jsonResponse({
      backups: list.objects.map((o) => ({
        key: o.key,
        size: o.size,
        uploaded: o.uploaded,
      })),
    });
  }

  return jsonResponse({ error: 'Not Found' }, 404);
}

export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleRequest(request, env);
  },
};
