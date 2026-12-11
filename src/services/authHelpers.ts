import type { User } from 'firebase/auth';
import type { StudentProfileRecord } from './gameRecords';
import {
  isBootstrappedAdmin,
  sanitizeDisplayName,
  sanitizePhotoUrl,
  validateEmailValue,
} from './gameValidation';

export function normalizeGoogleLoginHint(email: string | null | undefined): string | null {
  return validateEmailValue(email);
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isEmbeddedInAppBrowser(userAgent?: string): boolean {
  const ua =
    userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
  if (!ua) return false;
  return /FBAN|FBAV|Instagram|WhatsApp|Telegram|Line\/|MicroMessenger|; wv\)/i.test(ua);
}

export function shouldPreferRedirectAuth(_opts: {
  isStandalone: boolean;
  inIframe: boolean;
}): boolean {
  // Always attempt signInWithPopup first inside user click gestures: modern Safari (iOS ITP)
  // and Chrome storage partitioning block cross-origin signInWithRedirect state when hosted on
  // Vercel (*.vercel.app) with authDomain set to *.firebaseapp.com. Blocked popups outside
  // iframes still fall back to signInWithRedirect via canFallbackToRedirect().
  return false;
}

export function canFallbackToRedirect(code: string, inIframe: boolean): boolean {
  if (inIframe) return false;
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  );
}

export function formatGoogleAuthError(code: string, hostname?: string): string | null {
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return null;
    case 'auth/unauthorized-domain':
      return `Domain "${hostname || 'laman ini'}" belum didaftarkan di Firebase Console > Authentication > Settings > Authorized domains.`;
    case 'auth/popup-blocked':
      return 'Pop-up Google disekat oleh pelayar. Sila benarkan pop-up untuk log masuk.';
    case 'auth/network-request-failed':
      return 'Tiada sambungan internet untuk log masuk Google.';
    case 'auth/operation-not-allowed':
      return 'Log masuk Google belum diaktifkan di Firebase Console.';
    case 'auth/web-storage-unsupported':
      return 'Pelayar menyekat kuki/storan untuk log masuk Google. Sila buka di Safari atau Chrome.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percubaan log masuk. Sila tunggu sebentar dan cuba lagi.';
    default:
      return code
        ? `Log masuk Google gagal (${code}). Sila cuba lagi.`
        : 'Log masuk Google gagal. Sila cuba lagi.';
  }
}

export function canStartGame(opts: { authReady: boolean; isSignedIn: boolean }): boolean {
  return opts.authReady && opts.isSignedIn;
}

export function buildFallbackProfileFromUser(
  user: Pick<User, 'uid' | 'displayName' | 'email' | 'emailVerified' | 'photoURL'>,
  localBestScore = 0,
): StudentProfileRecord {
  const isAdmin = isBootstrappedAdmin(user.uid, user.email, user.emailVerified);
  return {
    uid: user.uid,
    displayName: sanitizeDisplayName(
      user.displayName || user.email?.split('@')[0],
      'Murid',
    ),
    photoURL: sanitizePhotoUrl(user.photoURL),
    role: isAdmin ? 'admin' : 'murid',
    bestScore: Math.max(0, Math.round(localBestScore || 0)),
    gamesCompleted: 0,
    lastPlayedAtMs: Date.now(),
  };
}
