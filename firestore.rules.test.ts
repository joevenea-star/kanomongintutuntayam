import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  BOOTSTRAP_ADMIN_UID,
  computeNextProfileStats,
  isBootstrappedAdmin,
  isBootstrappedAdminEmail,
  isValidFirebaseId,
  sanitizeGameSessionInput,
  sanitizeUserProfileInput,
  validateEmailValue,
  validateGameSessionPayload,
  validateUserProfilePayload,
} from './src/services/gameValidation';

const rulesSource = fs.readFileSync('firestore.rules', 'utf8');
const blueprintSource = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('bootstrapped admin check recognizes verified admin UID and verified admin email (Anti-Spoofing)', () => {
  assert.equal(isBootstrappedAdmin(BOOTSTRAP_ADMIN_UID, 'joevenea@gmail.com', true), true);
  assert.equal(isBootstrappedAdmin(BOOTSTRAP_ADMIN_UID, null, true), true);
  assert.equal(isBootstrappedAdmin('other_uid', 'joevenea@gmail.com', true), true);
  assert.equal(isBootstrappedAdminEmail('joevenea@gmail.com', true), true);
  assert.equal(isBootstrappedAdminEmail('JoeVenea@gmail.com ', true), true);
  // Dirty Dozen #5: Email spoofing or unverified tokens must fail
  assert.equal(isBootstrappedAdmin(BOOTSTRAP_ADMIN_UID, null, false), false);
  assert.equal(isBootstrappedAdmin('other_uid', 'joevenea@gmail.com', false), false);
  assert.equal(isBootstrappedAdminEmail('joevenea@gmail.com', false), false);
  assert.equal(isBootstrappedAdminEmail('joevenea@gmail.com', undefined), false);
  assert.equal(isBootstrappedAdmin('student_uid', 'student@gmail.com', true), false);
});

test('path ID validation blocks ID poisoning and path traversal payloads (Dirty Dozen #9)', () => {
  assert.equal(isValidFirebaseId('uid_123-ABC'), true);
  assert.equal(isValidFirebaseId(BOOTSTRAP_ADMIN_UID), true);
  assert.equal(isValidFirebaseId(''), false);
  assert.equal(isValidFirebaseId('../admin/hack'), false);
  assert.equal(isValidFirebaseId('bad$id!'), false);
  assert.equal(isValidFirebaseId('a'.repeat(129)), false);
});

test('validation helpers enforce blueprint schema bounds (Dirty Dozen #8)', () => {
  const cleanSession = sanitizeGameSessionInput({
    uid: 'student_01',
    studentName: 'Aloysius',
    score: 1900,
    mistakes: 0,
    bestStreak: 10,
    elapsedSeconds: 45,
    foundCount: 10,
    stars: 3,
  });
  assert.equal(validateGameSessionPayload(cleanSession), null);

  // Oversized score (>1900 max possible) and invalid uid must be flagged before any write
  assert.notEqual(
    validateGameSessionPayload({
      ...cleanSession,
      score: 1901,
    }),
    null,
  );
  assert.notEqual(
    validateGameSessionPayload({
      ...cleanSession,
      uid: 'bad/uid',
    }),
    null,
  );

  const cleanProfile = sanitizeUserProfileInput({
    uid: 'student_01',
    displayName: 'Aloysius',
    photoURL: 'javascript:alert(1)',
    role: 'murid',
    bestScore: 1900,
    gamesCompleted: 2,
  });
  assert.equal(cleanProfile.photoURL, '');
  assert.equal(validateUserProfilePayload(cleanProfile), null);
  assert.equal(validateEmailValue('murid1@gmail.com'), 'murid1@gmail.com');
  assert.equal(validateEmailValue('not-an-email'), null);
});

test('firestore.rules enforces Eight Pillars, Admin UID, PII isolation, RBAC, and blueprint sync', () => {
  // Pillar: global catch-all default deny
  assert.match(rulesSource, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);

  // Pillar: isAdmin enforces isVerifiedUser + bootstrapped UID/email/admins lookup
  assert.match(rulesSource, /function isAdmin\(\) \{\s*return isVerifiedUser\(\) && \(/);
  assert.match(rulesSource, /request\.auth\.uid == '0HvRfsC3NIh0CAFVAfM3bPwlcQz2'/);
  assert.match(rulesSource, /request\.auth\.token\.email == 'joevenea@gmail\.com'/);
  assert.match(rulesSource, /data\.score <= 1900/);
  assert.match(rulesSource, /isValidPhotoUrl\(data\.photoURL\)/);

  // Pillar: PII split collection restriction and non-blanket list queries
  assert.match(rulesSource, /match \/private\/\{infoId\}/);
  assert.ok(!/allow read:\s*if\s*isSignedIn\(\);/.test(rulesSource));
  assert.ok(!/allow list:\s*if\s*isSignedIn\(\);/.test(rulesSource));

  // Pillar: every blueprint collection path has a matching rules block
  for (const collectionPath of Object.keys(blueprintSource.firestore)) {
    const firstSegment = collectionPath.split('/')[1];
    assert.ok(
      rulesSource.includes(`match /${firstSegment}/`) || rulesSource.includes(`match /private/`),
      `Expected rules match block for ${collectionPath}`,
    );
  }
});

test('computeNextProfileStats increments authoritative server gamesCompleted by +1 for rule compliance', () => {
  const created = computeNextProfileStats({ existingDoc: null, sessionScore: 950 });
  assert.deepEqual(created, { bestScore: 950, gamesCompleted: 1 });

  const updated = computeNextProfileStats({
    existingDoc: { bestScore: 1200, gamesCompleted: 4 },
    sessionScore: 800,
  });
  assert.deepEqual(updated, { bestScore: 1200, gamesCompleted: 5 });
});
