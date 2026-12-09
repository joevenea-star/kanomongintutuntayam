import assert from 'node:assert/strict';
import test from 'node:test';
import type { User } from 'firebase/auth';
import type { StudentProfileRecord } from './gameRecords';
import {
  buildPendingSession,
  enqueuePendingSession,
  flushPendingSessionsToCloud,
  getLocalSessionHistory,
  getPendingSessions,
  PENDING_SESSIONS_KEY,
  recordLocalSessionHistory,
  type StorageLike,
} from './offlineQueue';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

test('enqueuePendingSession and recordLocalSessionHistory sanitize and persist locally', () => {
  const storage = createMemoryStorage();
  const s1 = buildPendingSession({
    id: 'off_1',
    uid: 'uid_murid_1',
    studentName: 'Alif',
    score: 1450,
    mistakes: 1,
    bestStreak: 7,
    elapsedSeconds: 82,
    foundCount: 10,
    createdAtMs: 1000,
  });
  const s2 = buildPendingSession({
    id: 'off_2',
    uid: null,
    studentName: 'Guest',
    score: 99999,
    mistakes: 0,
    bestStreak: 10,
    elapsedSeconds: 45,
    foundCount: 10,
    createdAtMs: 2000,
  });

  enqueuePendingSession(s1, storage);
  enqueuePendingSession(s2, storage);
  recordLocalSessionHistory(s1, storage);
  recordLocalSessionHistory(s2, storage);

  const pending = getPendingSessions(storage);
  assert.equal(pending.length, 2);
  assert.equal(pending[0]?.id, 'off_2');
  assert.equal(pending[0]?.score, 1900);
  assert.equal(pending[1]?.stars, 3);

  const historyForUser = getLocalSessionHistory('uid_murid_1', storage);
  assert.equal(historyForUser.length, 2);
  assert.equal(historyForUser[0]?.id, 'off_2');
  assert.equal(historyForUser[1]?.id, 'off_1');
});

test('getPendingSessions handles corrupted JSON gracefully', () => {
  const storage = createMemoryStorage();
  storage.setItem(PENDING_SESSIONS_KEY, '{not-valid-json');
  assert.deepEqual(getPendingSessions(storage), []);
});

test('flushPendingSessionsToCloud syncs matching user and guest sessions and preserves others on failure', async () => {
  const storage = createMemoryStorage();
  const mine = buildPendingSession({
    id: 'mine_1',
    uid: 'u1',
    studentName: 'Elena',
    score: 1600,
    mistakes: 0,
    bestStreak: 10,
    elapsedSeconds: 60,
    foundCount: 10,
    createdAtMs: 1000,
  });
  const guest = buildPendingSession({
    id: 'guest_1',
    uid: null,
    studentName: 'Murid',
    score: 1200,
    mistakes: 2,
    bestStreak: 5,
    elapsedSeconds: 95,
    foundCount: 10,
    createdAtMs: 2000,
  });
  const otherUser = buildPendingSession({
    id: 'other_1',
    uid: 'u2',
    studentName: 'Budi',
    score: 1300,
    mistakes: 1,
    bestStreak: 6,
    elapsedSeconds: 80,
    foundCount: 10,
    createdAtMs: 3000,
  });

  enqueuePendingSession(mine, storage);
  enqueuePendingSession(guest, storage);
  enqueuePendingSession(otherUser, storage);

  const fakeUser = {
    uid: 'u1',
    displayName: 'Elena',
    email: 'elena@example.com',
    emailVerified: true,
    photoURL: null,
  } as unknown as User;

  let calls = 0;
  const result = await flushPendingSessionsToCloud({
    user: fakeUser,
    profile: null,
    storage,
    saveSession: async ({ score }) => {
      calls += 1;
      const updatedProfile: StudentProfileRecord = {
        uid: 'u1',
        displayName: 'Elena',
        photoURL: '',
        role: 'murid',
        bestScore: Math.max(1200, score),
        gamesCompleted: calls,
        lastPlayedAtMs: Date.now(),
      };
      return { sessionId: `cloud_${calls}`, updatedProfile };
    },
  });

  assert.equal(result.syncedCount, 2);
  assert.equal(result.latestProfile?.bestScore, 1600);
  const remaining = getPendingSessions(storage);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0]?.id, 'other_1');
});
