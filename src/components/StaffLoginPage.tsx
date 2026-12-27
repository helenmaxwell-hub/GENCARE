import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Globe, KeyRound, Shield, Stethoscope } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getTranslations } from '../lib/i18n';
import { BrandMark } from './BrandMark';

const DEMO_CREDS = {
  admin_login: {
    email: 'admin.demo@gencare.pk',
    password: 'GenCare@Admin2026',
    label: 'Super Admin Test Account',
  },
  doctor_login: {
    email: 'dr.ayesha@gencare.pk',
    password: 'GenCare@Doctor2026',
    label: 'Doctor Test Account (Dr. Ayesha Tariq)',
  },
} as const;

export function StaffLoginPage({ mode }: { mode: 'admin_login' | 'doctor_login' }) {
  const { signIn, demoSignIn, staffAuthError, clearStaffAuthError, setPortalTarget, lang, setLang } = useAuth();
  const t = getTranslations(lang);
  const [signingIn, setSigningIn] = useState(false);
  const [demoEmail, setDemoEmail] = useState('');
  const [demoPassword, setDemoPassword] = useState('');
  const [demoBusy, setDemoBusy] = useState(false);

  const isAdmin = mode === 'admin_login';
  const preset = DEMO_CREDS[mode];

  useEffect(() => {
    setDemoEmail('');
    setDemoPassword('');
    clearStaffAuthError();
  }, [mode, clearStaffAuthError]);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signIn(mode);
    } catch {
      // Errors are surfaced through staffAuthError or user closed popup
    } finally {
      setSigningIn(false);
    }
  };

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDemoBusy(true);
    try {
      await demoSignIn(demoEmail, demoPassword, mode);
    } catch {
      // Errors surfaced through staffAuthError
    } finally {
      setDemoBusy(false);
    }
  };

  const handleQuickDemo = async () => {
    setDemoEmail(preset.email);
    setDemoPassword(preset.password);
    setDemoBusy(true);
    try {
      await demoSignIn(preset.email, preset.password, mode);
    } catch {
      // Errors surfaced through staffAuthError
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      <header className="h-16 bg-white border-b border-[#DCE4EC] px-4 sm:px-8 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            clearStaffAuthError();
            setPortalTarget('public');
          }}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#102A43] hover:text-[#167D89] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.common.backToSite}</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              clearStaffAuthError();
              setPortalTarget(isAdmin ? 'doctor_login' : 'admin_login');
            }}
            className="text-xs font-medium text-[#5B6B7C] hover:text-[#102A43] transition-colors cursor-pointer"
          >
            {isAdmin ? t.landing.doctorPortal : t.landing.adminPortal}
          </button>
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#102A43] border border-[#DCE4EC] bg-white rounded-lg hover:bg-[#EAF5F4] transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#167D89]" />
            {t.common.language}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#DCE4EC] rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                isAdmin ? 'bg-[#102A43]' : 'bg-[#167D89]'
              }`}
            >
              {isAdmin ? (
                <Shield className="w-5 h-5 text-white" />
              ) : (
                <Stethoscope className="w-5 h-5 text-white" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#167D89]">
                <BrandMark variant="bare" size="xs" />
                <span>{t.brand}</span>
              </div>
              <h1 className="text-xl font-bold text-[#102A43] mt-0.5">
                {isAdmin ? t.auth.adminTitle : t.auth.doctorTitle}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#5B6B7C] leading-relaxed">
            {isAdmin ? t.auth.adminDesc : t.auth.doctorDesc}
          </p>

          {staffAuthError && (
            <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2.5 text-xs text-[#DC2626] leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold mb-0.5">{t.auth.unauthorizedTitle}</p>
                <p>{staffAuthError}</p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleSignIn()}
            disabled={signingIn || demoBusy}
            className={`w-full py-3 px-4 rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 ${
              isAdmin ? 'bg-[#102A43] hover:bg-[#1E3F5E]' : 'bg-[#167D89] hover:bg-[#11626C]'
            }`}
          >
            {signingIn ? t.common.loading : t.common.signIn}
          </button>

          {/* Testing / Demo Credentials Box */}
          <div className="pt-5 border-t border-[#DCE4EC] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102A43]">
                <KeyRound className="w-3.5 h-3.5 text-[#167D89]" />
                {lang === 'ur'
                  ? isAdmin
                    ? 'سپر ایڈمن ٹیسٹ اکاؤنٹ'
                    : 'ڈاکٹر ٹیسٹ اکاؤنٹ (ڈاکٹر عائشہ طارق)'
                  : preset.label}
              </span>
              <span className="text-[11px] text-[#5B6B7C]">
                {lang === 'ur' ? 'صرف ٹیسٹ کے لیے' : 'Testing only'}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-[#EAF5F4] border border-[#BBDCD8] text-xs font-mono text-[#102A43] space-y-1">
              <p>
                {lang === 'ur' ? 'ای میل: ' : 'Email: '}
                {preset.email}
              </p>
              <p>
                {lang === 'ur' ? 'پاس ورڈ: ' : 'Password: '}
                {preset.password}
              </p>
            </div>

            <form onSubmit={handleDemoSubmit} className="space-y-2.5">
              <input
                type="email"
                required
                value={demoEmail}
                onChange={(e) => setDemoEmail(e.target.value)}
                placeholder={lang === 'ur' ? 'ڈیمو ای میل' : 'Demo email'}
                className="w-full px-3 py-2 text-xs border border-[#DCE4EC] rounded-lg font-mono"
              />
              <input
                type="password"
                required
                value={demoPassword}
                onChange={(e) => setDemoPassword(e.target.value)}
                placeholder={lang === 'ur' ? 'ڈیمو پاس ورڈ' : 'Demo password'}
                className="w-full px-3 py-2 text-xs border border-[#DCE4EC] rounded-lg font-mono"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="submit"
                  disabled={demoBusy || signingIn}
                  className="py-2 px-3 text-xs font-medium text-[#102A43] border border-[#DCE4EC] bg-white rounded-lg hover:bg-[#F5F7FA] cursor-pointer disabled:opacity-60"
                >
                  {demoBusy ? t.common.loading : lang === 'ur' ? 'سائن ان' : 'Sign in'}
                </button>
                <button
                  type="button"
                  disabled={demoBusy || signingIn}
                  onClick={() => void handleQuickDemo()}
                  className="py-2 px-3 text-xs font-semibold text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer disabled:opacity-60"
                >
                  {lang === 'ur' ? 'خودکار داخلہ' : 'Fill & enter'}
                </button>
              </div>
            </form>
          </div>

          <div className="pt-4 border-t border-[#DCE4EC] text-xs text-[#5B6B7C] leading-relaxed">
            <p className="text-[#102A43]">
              {lang === 'ur'
                ? 'مریض؟ لاگ ان کی ضرورت نہیں — '
                : 'Are you a patient? No login needed — '}
              <button
                type="button"
                onClick={() => setPortalTarget('public')}
                className="text-[#167D89] font-medium hover:underline cursor-pointer"
              >
                {lang === 'ur' ? 'عوامی بکنگ پیج پر جائیں' : 'book directly on our public website'}
              </button>
              .
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
