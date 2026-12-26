import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import { db, ensureSeeded } from '../db/localDb';
import {
  ACCOUNTANT_ID,
  DEFAULT_DEMO_PASSWORD,
  KHAMAEL_ID,
  RANA_ID,
  SEED_USERS,
} from '../shared/demo-seed';
import type { UserRecord } from '../shared/types';
import {
  isFirebaseConfigured,
  signInWithGoogleFirebase,
  signInWithLocalGoogleAccount,
} from '../services/firebase';
import { getRoleLabel } from '../utils/format';
import { UniversityEmblem } from './UniversityEmblem';

interface LoginScreenProps {
  onAuthenticated: (user: UserRecord) => void;
}

function GoogleGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

const DEMO_QUICK_IDS = [KHAMAEL_ID, RANA_ID, ACCOUNTANT_ID] as const;

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const firebaseReady = isFirebaseConfigured();
  const [showGoogleChooser, setShowGoogleChooser] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState(SEED_USERS[0].email);
  const [password, setPassword] = useState(DEFAULT_DEMO_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void ensureSeeded();
  }, []);

  const liveUsers = useLiveQuery(() => db.users.toArray(), []) ?? SEED_USERS;
  const demoQuickAccounts = DEMO_QUICK_IDS.map(
    (id) => liveUsers.find((u) => u.id === id) ?? SEED_USERS.find((u) => u.id === id),
  ).filter((u): u is UserRecord => Boolean(u));

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleGoogleClick = async () => {
    setError(null);
    if (firebaseReady) {
      setLoading(true);
      try {
        const result = await signInWithGoogleFirebase();
        onAuthenticated(result.user);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'تعذر إتمام تسجيل الدخول عبر Google. حاول مرة أخرى.',
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    // في الوضع المحلي قبل ربط مفاتيح Firebase نفتح نافذة اختيار حساب Google الافتراضي
    setShowGoogleChooser(true);
  };

  const handleLocalGoogleSubmit = async (e?: React.FormEvent, emailOverride?: string) => {
    e?.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const targetEmail = emailOverride ?? selectedEmail;
      const result = await signInWithLocalGoogleAccount(targetEmail, password);
      onAuthenticated(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-center items-center px-4 py-4 sm:py-8 relative overflow-hidden">
      {/* Subtle architectural corner wash matching navy palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-navy/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-emerald/[0.07] blur-3xl"
      />

      <main className="relative z-10 w-full max-w-[960px] animate-rise">
        <div className="surface-elevated overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Right Navy Brand Column (RTL first column) */}
          <section className="lg:col-span-5 bg-navy text-white p-8 sm:p-10 flex flex-col justify-center min-h-[260px] lg:min-h-[360px]">
            <div className="space-y-6">
              <div className="flex items-center gap-3.5">
                <UniversityEmblem size={56} />
                <div>
                  <p className="text-sm font-cairo font-bold text-white leading-snug">
                    قسم علوم الحاسوب - كلية العلوم - جامعة النهرين
                  </p>
                  <p className="text-xs text-white/75">
                    وزارة التعليم العالي والبحث العلمي
                  </p>
                </div>
              </div>

              <h1 className="text-2xl sm:text-[26px] font-cairo font-extrabold leading-tight text-white">
                نظام احتساب أجور المحاضرات الإضافية للتدريسيين
              </h1>
            </div>
          </section>

          {/* Left Direct Google Sign-In Column */}
          <section className="lg:col-span-7 bg-white p-6 sm:p-8 flex flex-col justify-center">
            {!showGoogleChooser ? (
              <div className="space-y-6">
                <h2 className="text-2xl font-cairo font-bold text-navy">
                  تسجيل الدخول
                </h2>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-danger-tint border border-danger/30 px-4 py-3 text-sm text-danger-deep"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleGoogleClick}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.99] transition px-5 py-3.5 text-base font-cairo font-bold text-slate-800 shadow-sm disabled:opacity-60"
                >
                  <GoogleGlyph />
                  <span>
                    {loading
                      ? 'جارٍ التحقق من الحساب...'
                      : 'تسجيل الدخول عبر جوجل'}
                  </span>
                </button>
              </div>
            ) : (
              /* Google-styled Virtual Account & Credentials Dialog */
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2.5">
                    <GoogleGlyph />
                    <div>
                      <h2 className="text-lg font-cairo font-bold text-navy leading-tight">
                        اختر حساب Google الافتراضي
                      </h2>
                      <p className="text-xs text-slate-500">
                        بيانات تجريبية معتمدة للدخول الفوري واختبار كافة الأدوار
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowGoogleChooser(false);
                      setError(null);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                    aria-label="إغلاق اختيار الحساب"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-2">
                  {demoQuickAccounts.map((acc) => {
                    const isSelected = selectedEmail === acc.email;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setSelectedEmail(acc.email)}
                        className={`w-full text-right rounded-xl border px-3.5 py-2.5 transition flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'border-navy bg-navy-tint'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-cairo font-bold text-slate-900 truncate">
                            {acc.fullName}
                          </p>
                          <p
                            className="text-xs text-slate-600 truncate"
                            dir="ltr"
                          >
                            {acc.email}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-slate-200 text-navy">
                          {getRoleLabel(acc.role)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={handleLocalGoogleSubmit} className="space-y-3 pt-1">
                  <div>
                    <label
                      htmlFor="google-email"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      البريد الإلكتروني الافتراضي
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="google-email"
                        type="email"
                        dir="ltr"
                        required
                        value={selectedEmail}
                        onChange={(e) => setSelectedEmail(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-navy"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopy(selectedEmail, 'email')}
                        className="shrink-0 rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                        title="نسخ البريد الإلكتروني"
                        aria-label="نسخ البريد الإلكتروني"
                      >
                        {copiedField === 'email' ? (
                          <Check className="w-4 h-4 text-emerald" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="google-pass"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      كلمة المرور الافتراضية
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative w-full">
                        <input
                          id="google-pass"
                          type={showPassword ? 'text' : 'password'}
                          dir="ltr"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 pl-9 text-sm text-slate-900 bg-white focus:border-navy"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                          aria-label={
                            showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                          }
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(password, 'pass')}
                        className="shrink-0 rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                        title="نسخ كلمة المرور"
                        aria-label="نسخ كلمة المرور"
                      >
                        {copiedField === 'pass' ? (
                          <Check className="w-4 h-4 text-emerald" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl bg-danger-tint border border-danger/30 px-3.5 py-2 text-xs text-danger-deep"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-xl bg-navy hover:bg-navy-deep text-white font-cairo font-bold py-2.5 text-sm transition disabled:opacity-60"
                  >
                    {loading ? 'جارٍ تسجيل الدخول...' : 'المتابعة بحساب Google'}
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
