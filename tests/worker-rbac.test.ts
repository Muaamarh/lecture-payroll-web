import { describe, expect, it } from 'vitest';
import {
  handleRequest,
  type D1DatabaseLike,
  type D1PreparedStatementLike,
  type DbUserRow,
  type WorkerEnv,
} from '../worker/src/index';

interface MockNote {
  id: string;
  professor_id: string;
  year: number;
  month: number;
  week_index: number;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  content: string;
  status: string;
  delivered_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

function createMockEnv() {
  const users = new Map<string, DbUserRow>([
    [
      'prof-1',
      {
        id: 'prof-1',
        firebase_uid: 'uid-prof-1',
        email: 'khamael.abbas@uobaghdad.edu.iq',
        full_name: 'أ.د. خمائل عباس خضير',
        role: 'PROFESSOR',
        academic_title: 'أستاذ',
        position: 'رئيس قسم',
        department: 'علوم الحاسوب',
        college: 'العلوم',
        university: 'جامعة بغداد',
        weekly_quota: 4,
        active: 1,
        last_synced_at: null,
        updated_at: '2026-12-24T00:00:00.000Z',
      },
    ],
    [
      'acc-1',
      {
        id: 'acc-1',
        firebase_uid: 'uid-acc-1',
        email: 'accountant@uobaghdad.edu.iq',
        full_name: 'أبو الحسابات',
        role: 'ACCOUNTANT',
        academic_title: 'مدرس',
        position: 'مدقق مالي',
        department: 'المالية',
        college: 'العلوم',
        university: 'جامعة بغداد',
        weekly_quota: 0,
        active: 1,
        last_synced_at: null,
        updated_at: '2026-12-24T00:00:00.000Z',
      },
    ],
    [
      'admin-1',
      {
        id: 'admin-1',
        firebase_uid: 'uid-admin-1',
        email: 'admin@uobaghdad.edu.iq',
        full_name: 'الأدمن',
        role: 'ADMIN',
        academic_title: 'مدرس',
        position: 'مسؤول النظام',
        department: 'علوم الحاسوب',
        college: 'العلوم',
        university: 'جامعة بغداد',
        weekly_quota: 0,
        active: 1,
        last_synced_at: null,
        updated_at: '2026-12-24T00:00:00.000Z',
      },
    ],
  ]);

  const notes = new Map<string, MockNote>();
  const sheets = new Map<string, { id: string; professor_id: string; data_json: string; updated_at: string }>();

  const db: D1DatabaseLike = {
    prepare(sql: string): D1PreparedStatementLike {
      let args: unknown[] = [];
      const stmt: D1PreparedStatementLike = {
        bind(...values: unknown[]) {
          args = values;
          return stmt;
        },
        async first<T>() {
          if (sql.includes('FROM users WHERE')) {
            const [idOrUid, uid, email] = args.length >= 3
              ? (args as [string, string, string])
              : ([args[0], args[0], args[1]] as [string, string, string]);
            for (const u of users.values()) {
              if (
                u.id === idOrUid ||
                u.firebase_uid === uid ||
                u.email.toLowerCase() === String(email).toLowerCase()
              ) {
                return u as unknown as T;
              }
            }
            return null;
          }
          if (sql.includes('FROM audit_statuses WHERE id = ?')) {
            return null;
          }
          return null;
        },
        async all<T>() {
          if (sql.includes('FROM users WHERE id = ?')) {
            const u = users.get(String(args[0]));
            return { results: u ? [u as unknown as T] : [] };
          }
          if (sql.includes('FROM users')) {
            return { results: Array.from(users.values()) as unknown as T[] };
          }
          if (sql.includes('FROM monthly_sheets WHERE professor_id = ?')) {
            const profId = String(args[0]);
            const rows = Array.from(sheets.values())
              .filter((s) => s.professor_id === profId)
              .map((s) => ({ data_json: s.data_json }));
            return { results: rows as unknown as T[] };
          }
          if (sql.includes('FROM monthly_sheets')) {
            const rows = Array.from(sheets.values()).map((s) => ({ data_json: s.data_json }));
            return { results: rows as unknown as T[] };
          }
          if (sql.includes('FROM correction_notes WHERE professor_id = ?')) {
            const profId = String(args[0]);
            const rows = Array.from(notes.values()).filter((n) => n.professor_id === profId);
            return { results: rows as unknown as T[] };
          }
          if (sql.includes('FROM correction_notes')) {
            return { results: Array.from(notes.values()) as unknown as T[] };
          }
          return { results: [] };
        },
        async run() {
          if (sql.includes('UPDATE users SET last_synced_at')) {
            const [ts, id] = args as [string, string];
            const u = users.get(id);
            if (u) u.last_synced_at = ts;
          } else if (sql.includes('INSERT INTO correction_notes')) {
            const [
              id,
              professor_id,
              year,
              month,
              week_index,
              sender_id,
              sender_name,
              sender_role,
              content,
              status,
              delivered_at,
              resolved_at,
              created_at,
              updated_at,
            ] = args as [
              string,
              string,
              number,
              number,
              number,
              string,
              string,
              string,
              string,
              string,
              string | null,
              string | null,
              string,
              string,
            ];
            notes.set(id, {
              id,
              professor_id,
              year,
              month,
              week_index,
              sender_id,
              sender_name,
              sender_role,
              content,
              status,
              delivered_at,
              resolved_at,
              created_at,
              updated_at,
            });
          } else if (sql.includes('UPDATE correction_notes SET delivered_at')) {
            const [deliveredAt, updatedAt, profId] = args as [string, string, string];
            for (const n of notes.values()) {
              if (n.professor_id === profId && !n.delivered_at) {
                n.delivered_at = deliveredAt;
                n.updated_at = updatedAt;
              }
            }
          }
          return { success: true };
        },
      };
      return stmt;
    },
  };

  const env: WorkerEnv = {
    DB: db,
    FIREBASE_PROJECT_ID: 'demo-project',
  };

  return { env, users, notes, sheets };
}

describe('Cloudflare Worker RBAC & Delivery Receipts', () => {
  it('returns 200 on public /api/health', async () => {
    const { env } = createMockEnv();
    const res = await handleRequest(new Request('https://api.test/api/health'), env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean };
    expect(body.ok).toBe(true);
  });

  it('rejects ACCOUNTANT modifying monthlySheets, profiles, holidays, or settings with HTTP 403', async () => {
    const { env } = createMockEnv();
    const auth = { uid: 'uid-acc-1', email: 'accountant@uobaghdad.edu.iq' };

    for (const key of ['monthlySheets', 'profiles', 'holidays', 'settings']) {
      const req = new Request('https://api.test/api/sync/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: [{ id: 'x' }] }),
      });
      const res = await handleRequest(req, env, { authOverride: auth });
      expect(res.status).toBe(403);
    }
  });

  it('allows ACCOUNTANT to send correctionNotes, messages, and auditStatuses', async () => {
    const { env, notes } = createMockEnv();
    const auth = { uid: 'uid-acc-1', email: 'accountant@uobaghdad.edu.iq' };

    const req = new Request('https://api.test/api/sync/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correctionNotes: [
          {
            id: 'cn-1',
            professorId: 'prof-1',
            year: 2026,
            month: 12,
            weekIndex: 4,
            content: 'يرجى تأكيد العطلة',
            status: 'OPEN',
          },
        ],
        messages: [
          { id: 'm-1', professorId: 'prof-1', content: 'مرحباً دكتورة' },
        ],
        auditStatuses: [
          {
            id: 'prof-1:2026-12',
            professorId: 'prof-1',
            year: 2026,
            month: 12,
            status: 'CORRECTION_REQUIRED',
            note: 'مطلوب تعديل',
          },
        ],
      }),
    });

    const res = await handleRequest(req, env, { authOverride: auth });
    expect(res.status).toBe(200);
    expect(notes.get('cn-1')?.delivered_at).toBeNull();
  });

  it('rejects PROFESSOR editing another professor sheet or audit status with HTTP 403', async () => {
    const { env } = createMockEnv();
    const auth = { uid: 'uid-prof-1', email: 'khamael.abbas@uobaghdad.edu.iq' };

    const otherSheetReq = new Request('https://api.test/api/sync/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        monthlySheets: [{ id: 'prof-2:2026-12', professorId: 'prof-2', year: 2026, month: 12 }],
      }),
    });
    expect((await handleRequest(otherSheetReq, env, { authOverride: auth })).status).toBe(403);

    const auditReq = new Request('https://api.test/api/sync/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auditStatuses: [{ id: 'prof-1:2026-12', professorId: 'prof-1', status: 'APPROVED' }],
      }),
    });
    expect((await handleRequest(auditReq, env, { authOverride: auth })).status).toBe(403);
  });

  it('automatically stamps delivered_at and updates last_synced_at when PROFESSOR pulls', async () => {
    const { env, notes, users } = createMockEnv();
    // Accountant sends a note
    await handleRequest(
      new Request('https://api.test/api/sync/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          correctionNotes: [
            {
              id: 'cn-99',
              professorId: 'prof-1',
              year: 2026,
              month: 12,
              weekIndex: 2,
              content: 'تحقق من الساعات',
              status: 'OPEN',
            },
          ],
        }),
      }),
      env,
      { authOverride: { uid: 'uid-acc-1', email: 'accountant@uobaghdad.edu.iq' } },
    );
    expect(notes.get('cn-99')?.delivered_at).toBeNull();

    // Professor pulls
    const pullRes = await handleRequest(
      new Request('https://api.test/api/sync/pull?since=1970-01-01T00:00:00.000Z'),
      env,
      { authOverride: { uid: 'uid-prof-1', email: 'khamael.abbas@uobaghdad.edu.iq' } },
    );
    expect(pullRes.status).toBe(200);
    expect(notes.get('cn-99')?.delivered_at).toBeTruthy();
    expect(users.get('prof-1')?.last_synced_at).toBeTruthy();
  });

  it('blocks non-ADMIN from /api/admin/users with HTTP 403', async () => {
    const { env } = createMockEnv();
    const profRes = await handleRequest(
      new Request('https://api.test/api/admin/users'),
      env,
      { authOverride: { uid: 'uid-prof-1', email: 'khamael.abbas@uobaghdad.edu.iq' } },
    );
    expect(profRes.status).toBe(403);

    const accRes = await handleRequest(
      new Request('https://api.test/api/admin/users'),
      env,
      { authOverride: { uid: 'uid-acc-1', email: 'accountant@uobaghdad.edu.iq' } },
    );
    expect(accRes.status).toBe(403);

    const adminRes = await handleRequest(
      new Request('https://api.test/api/admin/users'),
      env,
      { authOverride: { uid: 'uid-admin-1', email: 'admin@uobaghdad.edu.iq' } },
    );
    expect(adminRes.status).toBe(200);
  });

  it('rejects ADMIN modifying another professor sheet or profile with HTTP 403', async () => {
    const { env } = createMockEnv();
    const auth = { uid: 'uid-admin-1', email: 'admin@uobaghdad.edu.iq' };

    const otherSheetReq = new Request('https://api.test/api/sync/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        monthlySheets: [{ id: 'prof-1:2026-12', professorId: 'prof-1', year: 2026, month: 12 }],
      }),
    });
    expect((await handleRequest(otherSheetReq, env, { authOverride: auth })).status).toBe(403);

    const otherProfileReq = new Request('https://api.test/api/sync/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profiles: [{ userId: 'prof-1', schedule: [] }],
      }),
    });
    expect((await handleRequest(otherProfileReq, env, { authOverride: auth })).status).toBe(403);
  });

  it('rejects sheet ID spoofing with HTTP 403', async () => {
    const { env } = createMockEnv();
    const auth = { uid: 'uid-prof-1', email: 'khamael.abbas@uobaghdad.edu.iq' };

    const spoofReq = new Request('https://api.test/api/sync/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        monthlySheets: [
          { id: 'prof-2:2026-12', professorId: 'prof-1', year: 2026, month: 12 },
        ],
      }),
    });
    expect((await handleRequest(spoofReq, env, { authOverride: auth })).status).toBe(403);
  });

  it('hides sheets within 30-minute grace window from ACCOUNTANT on pull', async () => {
    const { env, sheets } = createMockEnv();
    const now = Date.now();
    const recentSheet = {
      id: 'prof-1:2026-12',
      professorId: 'prof-1',
      year: 2026,
      month: 12,
      submittedAt: new Date(now - 5 * 60 * 1000).toISOString(),
    };
    const readySheet = {
      id: 'prof-1:2026-11',
      professorId: 'prof-1',
      year: 2026,
      month: 11,
      submittedAt: new Date(now - 40 * 60 * 1000).toISOString(),
    };
    sheets.set(recentSheet.id, {
      id: recentSheet.id,
      professor_id: 'prof-1',
      data_json: JSON.stringify(recentSheet),
      updated_at: new Date(now).toISOString(),
    });
    sheets.set(readySheet.id, {
      id: readySheet.id,
      professor_id: 'prof-1',
      data_json: JSON.stringify(readySheet),
      updated_at: new Date(now).toISOString(),
    });

    const pullRes = await handleRequest(
      new Request('https://api.test/api/sync/pull?since=1970-01-01T00:00:00.000Z'),
      env,
      { authOverride: { uid: 'uid-acc-1', email: 'accountant@uobaghdad.edu.iq' } },
    );
    expect(pullRes.status).toBe(200);
    const data = (await pullRes.json()) as { monthlySheets: Array<{ id: string }> };
    const ids = data.monthlySheets.map((s) => s.id);
    expect(ids).not.toContain('prof-1:2026-12');
    expect(ids).toContain('prof-1:2026-11');
  });
});
