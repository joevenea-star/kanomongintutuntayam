import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFallbackProfileFromUser,
  canFallbackToRedirect,
  canStartGame,
  formatGoogleAuthError,
  isEmbeddedInAppBrowser,
  normalizeGoogleLoginHint,
  shouldPreferRedirectAuth,
} from './authHelpers';

test('shouldPreferRedirectAuth prefers popup-first even in standalone PWA to avoid ITP redirect loss', () => {
  assert.equal(shouldPreferRedirectAuth({ isStandalone: true, inIframe: false }), false);
  assert.equal(shouldPreferRedirectAuth({ isStandalone: true, inIframe: true }), false);
  assert.equal(shouldPreferRedirectAuth({ isStandalone: false, inIframe: false }), false);
});

test('canFallbackToRedirect falls back on blocked popups outside iframes', () => {
  assert.equal(canFallbackToRedirect('auth/popup-blocked', false), true);
  assert.equal(canFallbackToRedirect('auth/popup-blocked', true), false);
  assert.equal(
    canFallbackToRedirect('auth/operation-not-supported-in-this-environment', false),
    true,
  );
  assert.equal(canFallbackToRedirect('auth/unauthorized-domain', false), false);
});

test('formatGoogleAuthError surfaces actionable domain, network, and error code diagnostics', () => {
  assert.equal(formatGoogleAuthError('auth/popup-closed-by-user'), null);
  assert.equal(formatGoogleAuthError('auth/cancelled-popup-request'), null);
  assert.match(
    formatGoogleAuthError('auth/unauthorized-domain', 'my-app.vercel.app') ?? '',
    /my-app\.vercel\.app.*Authorized domains/,
  );
  assert.match(
    formatGoogleAuthError('auth/network-request-failed') ?? '',
    /internet/,
  );
  assert.match(
    formatGoogleAuthError('auth/internal-error') ?? '',
    /auth\/internal-error/,
  );
});

test('buildFallbackProfileFromUser preserves admin role and local best score when Firestore sync is unavailable', () => {
  const adminProfile = buildFallbackProfileFromUser(
    {
      uid: '0HvRfsC3NIh0CAFVAfM3bPwlcQz2',
      displayName: 'Joevenea',
      email: 'joevenea@gmail.com',
      emailVerified: true,
      photoURL: 'https://lh3.googleusercontent.com/avatar.png',
    },
    1250,
  );
  assert.equal(adminProfile.role, 'admin');
  assert.equal(adminProfile.bestScore, 1250);

  const studentProfile = buildFallbackProfileFromUser({
    uid: 'student_123',
    displayName: null,
    email: 'murid@sekolah.edu.my',
    emailVerified: true,
    photoURL: 'http://insecure.example.com/a.png',
  });
  assert.equal(studentProfile.role, 'murid');
  assert.equal(studentProfile.displayName, 'murid');
  assert.equal(studentProfile.photoURL, '');
});

test('canStartGame blocks gameplay until auth is ready and user is signed in with Google', () => {
  assert.equal(canStartGame({ authReady: false, isSignedIn: false }), false);
  assert.equal(canStartGame({ authReady: false, isSignedIn: true }), false);
  assert.equal(canStartGame({ authReady: true, isSignedIn: false }), false);
  assert.equal(canStartGame({ authReady: true, isSignedIn: true }), true);
});

test('isEmbeddedInAppBrowser detects WhatsApp/Instagram/WebView and allows Safari/Chrome', () => {
  assert.equal(
    isEmbeddedInAppBrowser('Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/120.0'),
    true,
  );
  assert.equal(
    isEmbeddedInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) WhatsApp/2.24'),
    true,
  );
  assert.equal(
    isEmbeddedInAppBrowser(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
    ),
    false,
  );
});

test('normalizeGoogleLoginHint validates and normalizes Google email addresses', () => {
  assert.equal(normalizeGoogleLoginHint('  Murid.Satu@Gmail.com '), 'murid.satu@gmail.com');
  assert.equal(normalizeGoogleLoginHint(''), null);
  assert.equal(normalizeGoogleLoginHint('bukan-emel'), null);
  assert.equal(normalizeGoogleLoginHint('murid@'), null);
});
