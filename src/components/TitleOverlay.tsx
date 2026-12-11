import { useRef, useState, type FormEvent } from 'react';
import { Award, BookOpen, LogOut, Play, ShieldCheck, Volume2 } from 'lucide-react';
import { normalizeGoogleLoginHint } from '../services/authHelpers';
import type { StudentProfileRecord } from '../services/gameRecords';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  onStart: () => void;
  onOpenStudy: () => void;
  onSpeakMission: () => void;
  authReady: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
  authBusy: boolean;
  authError: string | null;
  profile: StudentProfileRecord | null;
  isOnline: boolean;
  pendingCount: number;
  onGoogleSignIn: (emailHint: string) => void;
  onSignOut: () => void;
  onOpenRecords: () => void;
  onOpenAdmin: () => void;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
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

export function TitleOverlay({
  onStart,
  onOpenStudy,
  onSpeakMission,
  authReady,
  isSignedIn,
  isAdmin,
  authBusy,
  authError,
  profile,
  isOnline,
  pendingCount,
  onGoogleSignIn,
  onSignOut,
  onOpenRecords,
  onOpenAdmin,
}: TitleOverlayProps) {
  const [emailInput, setEmailInput] = useState('');
  const [emailValidationError, setEmailValidationError] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const handleEmailSignInSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validEmail = normalizeGoogleLoginHint(emailInput);
    if (!validEmail) {
      setEmailValidationError('Sila isi emel Google yang sah dahulu (contoh: murid@gmail.com).');
      emailInputRef.current?.focus();
      return;
    }
    setEmailValidationError(null);
    onGoogleSignIn(validEmail);
  };

  const displayedAuthError = emailValidationError || authError;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between gap-3 p-4 sm:p-8 pointer-events-none">
      {/* Top Bar: PWA Install + Offline Status (Left) | Google Account & Role Bar (Right) */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <OfflineIndicator pendingCount={pendingCount} />
          <PWAInstallButton />
        </div>

        {isSignedIn && (
          <div className="flex flex-col items-end gap-2 ml-auto">
            <div
              data-testid="account-bar"
              className="pointer-events-auto bg-[#FFFDF7]/95 border-2 border-[#EAB308] rounded-2xl px-3.5 py-2 shadow-lg flex flex-wrap items-center gap-2.5 max-w-full"
            >
              <div className="flex items-center gap-2 min-w-0">
                {profile?.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full border border-[#EAB308] object-cover shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#DCFCE7] border border-[#16A34A] text-[#15803D] font-display font-bold text-sm flex items-center justify-center shrink-0">
                    {(profile?.displayName || 'M').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 leading-tight">
                  <div className="text-sm font-bold text-[#1C2B1E] truncate max-w-[140px] sm:max-w-[200px]">
                    {profile?.displayName || 'Murid'}
                  </div>
                  <div className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                    {isAdmin ? 'Paparan Admin (Pratonton)' : 'Paparan Murid'} · Terbaik {profile?.bestScore ?? 0}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {isAdmin && (
                  <button
                    type="button"
                    data-testid="open-admin-btn"
                    onClick={onOpenAdmin}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-[#FDE047] text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Paparan Admin</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="open-records-btn"
                  onClick={onOpenRecords}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0] text-[#15803D] text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Award className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Rekod Saya</span>
                </button>

                <button
                  type="button"
                  data-testid="user-signout-btn"
                  onClick={onSignOut}
                  disabled={authBusy}
                  aria-label="Log keluar akaun Google"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FCA5A5] text-[#DC2626] text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Log Keluar</span>
                </button>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="pointer-events-auto rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] px-3 py-1.5 text-xs font-medium shadow-md max-w-sm text-right"
              >
                {authError}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Primary Title Card anchored cleanly on left/center-left leaving 3D vista open */}
      <div className="w-full max-w-lg mx-auto md:mx-0 md:ml-6 bg-[#FFFDF7]/95 border-2 border-[#EAB308] rounded-3xl p-5 sm:p-8 shadow-2xl pointer-events-auto">
        {/* Game Profile Emblem Lockup */}
        <div className="flex items-center gap-4 mb-4">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden shrink-0 border-2 border-[#EAB308] shadow-md">
            <img
              src="/assets/aistudio/Kano_mongintutun_tayam_f1fda682.png"
              alt="Logo Kano Mongintutun Tayam"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-[1.03]"
            />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#B45309] uppercase">
              Boros Kadazandusun Toun 1
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C2B1E] leading-tight text-balance">
              Ngaran Tayam Boros Kadazandusun
            </h1>
          </div>
        </div>

        <p className="font-display text-lg font-semibold text-[#15803D] mb-2">
          Ihumo&apos; Tayam — Ngaran Tayam
        </p>

        <div className="mb-5 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wide text-[#15803D]">
              Misi Permainan
            </div>
            <div className="font-display text-sm sm:text-base font-bold text-[#14532D] leading-snug">
              &ldquo;Ihumo&apos; hopod, tayam, id kinoyonon diti&rdquo;
            </div>
            <div className="text-xs text-[#374151] font-medium">
              Maksud: Cari 10 haiwan di kawasan ini.
            </div>
          </div>
          <button
            type="button"
            data-testid="speak-mission-btn"
            onClick={onSpeakMission}
            aria-label="Dengar suara penerangan misi"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-display font-bold shadow-sm cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Dengar Misi</span>
          </button>
        </div>

        {isSignedIn && authReady ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-start="true"
              data-testid="start-game-btn"
              onClick={onStart}
              className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] active:translate-y-0.5 text-white font-display text-lg font-bold shadow-md transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16A34A] whitespace-nowrap shrink-0"
            >
              <Play className="w-5 h-5 fill-current" aria-hidden="true" />
              <span>Timpuun Mamain</span>
            </button>

            <button
              type="button"
              onClick={onOpenStudy}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] font-display text-base font-semibold border border-[#F59E0B] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-5 h-5" aria-hidden="true" />
              <span>Kaad Boros</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleEmailSignInSubmit} noValidate className="space-y-3">
            <div>
              <label
                htmlFor="student-google-email"
                className="block text-xs font-bold uppercase tracking-wide text-[#14532D] mb-1.5"
              >
                Emel Google Pemain
              </label>
              <input
                ref={emailInputRef}
                id="student-google-email"
                data-testid="google-email-input"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (emailValidationError) setEmailValidationError(null);
                }}
                placeholder="Contoh: murid@gmail.com"
                disabled={authBusy || !authReady}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#BBF7D0] focus:border-[#16A34A] focus:outline-none text-sm font-medium text-[#1C2B1E] placeholder:text-[#9CA3AF] disabled:opacity-60"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                data-testid="title-card-google-signin-btn"
                disabled={authBusy || !authReady}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-white hover:bg-[#F0FDF4] active:translate-y-0.5 border-2 border-[#16A34A] text-[#14532D] font-display text-base sm:text-lg font-bold shadow-md transition-transform cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16A34A] whitespace-nowrap shrink-0"
              >
                <GoogleIcon />
                <span>
                  {!authReady
                    ? 'Menyemak akaun...'
                    : authBusy
                      ? 'Sedang log masuk...'
                      : 'Log Masuk Google'}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenStudy}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] font-display text-base font-semibold border border-[#F59E0B] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-5 h-5" aria-hidden="true" />
                <span>Kaad Boros</span>
              </button>
            </div>
          </form>
        )}

        {!isSignedIn && displayedAuthError && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] px-3.5 py-2 text-xs font-medium"
          >
            {displayedAuthError}
          </div>
        )}

        {!isOnline ? (
          <p className="mt-4 text-xs text-[#92400E] font-medium">
            {isSignedIn
              ? 'Mod Luar Talian aktif — teruskan bermain tanpa internet; skor disimpan di peranti dan akan disegerak apabila dalam talian.'
              : 'Sambungan internet diperlukan untuk log masuk akaun Google buat kali pertama sebelum boleh mula bermain.'}
          </p>
        ) : (
          !isSignedIn &&
          authReady && (
            <p className="mt-4 text-xs font-medium text-[#92400E]">
              Isi emel <span className="font-bold text-[#1C2B1E]">Google</span> anda dan log masuk dahulu sebelum butang{' '}
              <span className="font-bold text-[#15803D]">Timpuun Mamain</span> muncul.
            </p>
          )
        )}
      </div>

      {/* Flat borderless control hint in bottom safe margin */}
      <div className="text-center">
        <p className="inline-block px-4 py-1.5 rounded-lg bg-[#1C2B1E]/80 text-white text-xs sm:text-sm font-medium">
          {isSignedIn
            ? 'WASD / Panah · Gerak · Seret / Q & E · Lihat 360° · Klik Tayam · Space Pilih · Esc Jeda'
            : 'Log masuk akaun Google dahulu untuk mula · Kaad Boros tersedia untuk ulang kaji'}
        </p>
      </div>
    </div>
  );
}
