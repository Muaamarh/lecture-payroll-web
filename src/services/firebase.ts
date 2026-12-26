import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
import { db, ensureSeeded } from '../db/localDb';
import { DEFAULT_DEMO_PASSWORD } from '../shared/demo-seed';
import type { AuthCacheRecord, UserRecord } from '../shared/types';

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let activeDriveAccessToken: string | null = null;

export function normalizeUserId(email: string): string {
  return email.trim().toLowerCase();
}

export function getGoogleDriveAccessToken(): string | null {
  return activeDriveAccessToken;
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_FIREBASE_API_KEY &&
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN &&
      import.meta.env.VITE_FIREBASE_PROJECT_ID &&
      import.meta.env.VITE_FIREBASE_APP_ID,
  );
}

function getFirebaseAuthInstance(): Auth {
  if (!firebaseAuth) {
    firebaseApp = initializeApp({
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    });
    firebaseAuth = getAuth(firebaseApp);
  }
  return firebaseAuth;
}

async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(value);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `local-${value.length}`;
}

export async function getCachedSession(): Promise<AuthCacheRecord | null> {
  const cached = await db.authCache.get('current');
  return cached ?? null;
}

export async function saveCachedSession(
  user: UserRecord,
  provider: AuthCacheRecord['provider'],
): Promise<AuthCacheRecord> {
  const record: AuthCacheRecord = {
    id: 'current',
    userId: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
    provider,
    passwordHash: await sha256Hex(`${user.email}:${DEFAULT_DEMO_PASSWORD}`),
    signedInAt: new Date().toISOString(),
  };
  await db.authCache.put(record);
  return record;
}

export interface GoogleSignInResult {
  user: UserRecord;
  idToken: string | null;
  provider: 'google-firebase' | 'google-local-demo';
}

/**
 * تسجيل الدخول عبر Google باستخدام Firebase Auth عند توفر المفاتيح في (.env).
 */
export async function signInWithGoogleFirebase(): Promise<GoogleSignInResult> {
  await ensureSeeded();
  const auth = getFirebaseAuthInstance();
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/drive.file');
  provider.setCustomParameters({ prompt: 'select_account' });

  const credential = await signInWithPopup(auth, provider);
  const oauthCred = GoogleAuthProvider.credentialFromResult(credential);
  activeDriveAccessToken = oauthCred?.accessToken ?? null;
  const email = normalizeUserId(credential.user.email || '');
  if (!email) {
    throw new Error('تعذر الحصول على البريد الإلكتروني من حساب Google.');
  }
  const idToken = await credential.user.getIdToken();

  let localUser = (await db.users.toArray()).find(
    (u) => u.id === email || normalizeUserId(u.email) === email,
  );

  if (!localUser) {
    // Create a local professor record keyed by normalized email
    const now = new Date().toISOString();
    localUser = {
      id: email,
      firebaseUid: credential.user.uid,
      email,
      fullName: credential.user.displayName || 'تدريسي جديد',
      role: 'PROFESSOR',
      academicTitle: 'أستاذ مساعد',
      position: 'تدريسي',
      department: 'قسم علوم الحاسوب',
      college: 'كلية العلوم',
      university: 'جامعة النهرين',
      weeklyQuota: 8,
      active: true,
      lastSyncedAt: now,
      updatedAt: now,
    };
    await db.users.put(localUser);
  } else {
    localUser = {
      ...localUser,
      firebaseUid: credential.user.uid,
      updatedAt: new Date().toISOString(),
    };
    await db.users.put(localUser);
  }

  await saveCachedSession(localUser, 'google-firebase');
  return { user: localUser, idToken, provider: 'google-firebase' };
}

/**
 * تسجيل الدخول المحلي بحساب Google الافتراضي (للتشغيل الكامل قبل ربط مفاتيح Firebase).
 */
export async function signInWithLocalGoogleAccount(
  email: string,
  password: string,
): Promise<GoogleSignInResult> {
  await ensureSeeded();
  const normalizedEmail = normalizeUserId(email);
  const users = await db.users.toArray();
  const matched = users.find(
    (u) => u.id === normalizedEmail || normalizeUserId(u.email) === normalizedEmail,
  );

  if (!matched) {
    throw new Error('البريد الإلكتروني غير مسجل في الحسابات الافتراضية المعتمدة.');
  }
  if (!matched.active) {
    throw new Error('هذا الحساب معطّل حالياً من قبل رئاسة القسم.');
  }
  if (password.trim() !== DEFAULT_DEMO_PASSWORD) {
    throw new Error(`كلمة المرور الافتراضية غير صحيحة. كلمة المرور الافتراضية هي: ${DEFAULT_DEMO_PASSWORD}`);
  }

  await saveCachedSession(matched, 'google-local-demo');
  return { user: matched, idToken: null, provider: 'google-local-demo' };
}

export async function getActiveFirebaseIdToken(): Promise<string | null> {
  if (!isFirebaseConfigured() || !firebaseAuth?.currentUser) return null;
  try {
    return await firebaseAuth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function signOutUser(): Promise<void> {
  activeDriveAccessToken = null;
  await db.authCache.delete('current');
  if (firebaseAuth) {
    try {
      await firebaseSignOut(firebaseAuth);
    } catch {
      // Ignore network sign-out errors while offline
    }
  }
}
