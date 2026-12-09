import type { User } from 'firebase/auth';
import { calculateStarRating } from '../game/gameLogic';
import type { GameSessionRecord, StudentProfileRecord } from './gameRecords';
import { sanitizeGameSessionInput } from './gameValidation';

export const PENDING_SESSIONS_KEY = 'kadazan_tayam_pending_sessions_v1';
export const LOCAL_SESSIONS_KEY = 'kadazan_tayam_local_sessions_v1';
const MAX_STORED_SESSIONS = 30;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PendingGameSession {
  id: string;
  uid: string | null;
  studentName: string;
  score: number;
  mistakes: number;
  bestStreak: number;
  elapsedSeconds: number;
  foundCount: number;
  stars: number;
  createdAtMs: number;
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function readJsonArray<T>(key: string, storage?: StorageLike | null): T[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, items: T[], storage?: StorageLike | null): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(items.slice(0, MAX_STORED_SESSIONS)));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildPendingSession(params: {
  id?: string;
  uid: string | null;
  studentName: string;
  score: number;
  mistakes: number;
  bestStreak: number;
  elapsedSeconds: number;
  foundCount: number;
  createdAtMs?: number;
}): PendingGameSession {
  const stars = calculateStarRating(params.mistakes);
  const sanitized = sanitizeGameSessionInput({
    uid: params.uid || 'guest_offline',
    studentName: params.studentName,
    score: params.score,
    mistakes: params.mistakes,
    bestStreak: params.bestStreak,
    elapsedSeconds: params.elapsedSeconds,
    foundCount: params.foundCount,
    stars,
  });

  return {
    id: params.id || `offline_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    uid: params.uid,
    studentName: sanitized.studentName,
    score: sanitized.score,
    mistakes: sanitized.mistakes,
    bestStreak: sanitized.bestStreak,
    elapsedSeconds: sanitized.elapsedSeconds,
    foundCount: sanitized.foundCount,
    stars: sanitized.stars,
    createdAtMs: params.createdAtMs ?? Date.now(),
  };
}

export function getPendingSessions(storage?: StorageLike | null): PendingGameSession[] {
  return readJsonArray<PendingGameSession>(PENDING_SESSIONS_KEY, storage).filter(
    (item) => typeof item?.id === 'string' && typeof item?.score === 'number',
  );
}

export function enqueuePendingSession(
  session: PendingGameSession,
  storage?: StorageLike | null,
): PendingGameSession[] {
  const current = getPendingSessions(storage).filter((item) => item.id !== session.id);
  const next = [session, ...current].slice(0, MAX_STORED_SESSIONS);
  writeJsonArray(PENDING_SESSIONS_KEY, next, storage);
  return next;
}

export function removePendingSession(
  id: string,
  storage?: StorageLike | null,
): PendingGameSession[] {
  const next = getPendingSessions(storage).filter((item) => item.id !== id);
  writeJsonArray(PENDING_SESSIONS_KEY, next, storage);
  return next;
}

export function recordLocalSessionHistory(
  session: PendingGameSession,
  storage?: StorageLike | null,
): GameSessionRecord[] {
  const current = readJsonArray<GameSessionRecord>(LOCAL_SESSIONS_KEY, storage).filter(
    (item) => item?.id !== session.id,
  );
  const entry: GameSessionRecord = {
    id: session.id,
    uid: session.uid || 'guest_offline',
    studentName: session.studentName,
    score: session.score,
    mistakes: session.mistakes,
    bestStreak: session.bestStreak,
    elapsedSeconds: session.elapsedSeconds,
    foundCount: session.foundCount,
    stars: session.stars,
    createdAtMs: session.createdAtMs,
  };
  const next = [entry, ...current]
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, MAX_STORED_SESSIONS);
  writeJsonArray(LOCAL_SESSIONS_KEY, next, storage);
  return next;
}

export function getLocalSessionHistory(
  uid?: string | null,
  storage?: StorageLike | null,
): GameSessionRecord[] {
  const rows = readJsonArray<GameSessionRecord>(LOCAL_SESSIONS_KEY, storage).filter(
    (item) => typeof item?.id === 'string' && typeof item?.score === 'number',
  );
  const filtered = uid
    ? rows.filter((item) => item.uid === uid || item.uid === 'guest_offline')
    : rows;
  return filtered.sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function flushPendingSessionsToCloud(params: {
  user: User;
  profile: StudentProfileRecord | null;
  saveSession: (args: {
    user: User;
    profile: StudentProfileRecord | null;
    score: number;
    mistakes: number;
    bestStreak: number;
    elapsedSeconds: number;
    foundCount: number;
  }) => Promise<{ sessionId: string; updatedProfile: StudentProfileRecord }>;
  storage?: StorageLike | null;
}): Promise<{ syncedCount: number; latestProfile: StudentProfileRecord | null }> {
  const queue = getPendingSessions(params.storage);
  let syncedCount = 0;
  let latestProfile = params.profile;

  for (const item of queue) {
    if (item.uid !== null && item.uid !== params.user.uid) {
      continue;
    }
    try {
      const result = await params.saveSession({
        user: params.user,
        profile: latestProfile,
        score: item.score,
        mistakes: item.mistakes,
        bestStreak: item.bestStreak,
        elapsedSeconds: item.elapsedSeconds,
        foundCount: item.foundCount,
      });
      latestProfile = result.updatedProfile;
      removePendingSession(item.id, params.storage);
      syncedCount += 1;
    } catch {
      break;
    }
  }

  return { syncedCount, latestProfile };
}
