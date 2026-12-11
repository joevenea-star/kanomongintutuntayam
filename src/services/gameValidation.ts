import blueprint from '../../firebase-blueprint.json';

const userProfileSchema = blueprint.entities.UserProfile.properties;
const userPrivateSchema = blueprint.entities.UserPrivateInfo.properties;
const gameSessionSchema = blueprint.entities.GameSession.properties;

export const ID_REGEX = new RegExp(userProfileSchema.uid.pattern);
export const EMAIL_REGEX = new RegExp(userPrivateSchema.email.pattern);

export const MAX_UID_LENGTH = userProfileSchema.uid.maxLength;
export const MAX_DISPLAY_NAME_LENGTH = userProfileSchema.displayName.maxLength;
export const MAX_PHOTO_URL_LENGTH = userProfileSchema.photoURL.maxLength;
export const MAX_EMAIL_LENGTH = userPrivateSchema.email.maxLength;
export const MAX_STUDENT_NAME_LENGTH = gameSessionSchema.studentName.maxLength;

export const MAX_SCORE = 1900;
export const MAX_GAMES_COMPLETED = 100000;
export const MAX_MISTAKES = 500;
export const MAX_STREAK = 10;
export const MAX_ELAPSED_SECONDS = 86400;
export const MAX_ANIMALS = 10;

export const BOOTSTRAP_ADMIN_UID = '0HvRfsC3NIh0CAFVAfM3bPwlcQz2';
export const BOOTSTRAP_ADMIN_EMAIL = 'joevenea@gmail.com';

export function isBootstrappedAdminEmail(
  email: string | null | undefined,
  emailVerified: boolean | undefined,
): boolean {
  if (!email || emailVerified !== true) return false;
  return email.trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
}

export function isBootstrappedAdmin(
  uid: string | null | undefined,
  email: string | null | undefined,
  emailVerified: boolean | undefined,
): boolean {
  if (emailVerified !== true) return false;
  if (uid && uid.trim() === BOOTSTRAP_ADMIN_UID) return true;
  return isBootstrappedAdminEmail(email, emailVerified);
}

export function isValidFirebaseId(id: string): boolean {
  return id.length >= 1 && id.length <= MAX_UID_LENGTH && ID_REGEX.test(id);
}

export function sanitizeDisplayName(name: string | null | undefined, fallback = 'Murid'): string {
  const cleaned = (name ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, MAX_DISPLAY_NAME_LENGTH);
}

export function sanitizePhotoUrl(url: string | null | undefined): string {
  const cleaned = (url ?? '').trim();
  if (!cleaned || cleaned.length > MAX_PHOTO_URL_LENGTH || !cleaned.startsWith('https://')) {
    return '';
  }
  return cleaned;
}

export interface SanitizedUserProfilePayload {
  uid: string;
  displayName: string;
  photoURL: string;
  role: 'murid' | 'admin';
  bestScore: number;
  gamesCompleted: number;
}

export function sanitizeUserProfileInput(params: {
  uid: string;
  displayName: string | null | undefined;
  photoURL: string | null | undefined;
  role: 'murid' | 'admin';
  bestScore: number;
  gamesCompleted: number;
}): SanitizedUserProfilePayload {
  return {
    uid: params.uid.trim().slice(0, MAX_UID_LENGTH),
    displayName: sanitizeDisplayName(params.displayName, 'Murid'),
    photoURL: sanitizePhotoUrl(params.photoURL),
    role: params.role === 'admin' ? 'admin' : 'murid',
    bestScore: Math.max(0, Math.min(MAX_SCORE, Math.round(params.bestScore || 0))),
    gamesCompleted: Math.max(0, Math.min(MAX_GAMES_COMPLETED, Math.round(params.gamesCompleted || 0))),
  };
}

export function validateUserProfilePayload(payload: SanitizedUserProfilePayload): string | null {
  if (!isValidFirebaseId(payload.uid)) return 'Invalid user ID';
  if (payload.displayName.length < 1 || payload.displayName.length > MAX_DISPLAY_NAME_LENGTH) {
    return 'Invalid displayName length';
  }
  if (payload.photoURL.length > MAX_PHOTO_URL_LENGTH) return 'Invalid photoURL length';
  if (!Number.isInteger(payload.bestScore) || payload.bestScore < 0 || payload.bestScore > MAX_SCORE) {
    return 'Invalid bestScore';
  }
  if (
    !Number.isInteger(payload.gamesCompleted) ||
    payload.gamesCompleted < 0 ||
    payload.gamesCompleted > MAX_GAMES_COMPLETED
  ) {
    return 'Invalid gamesCompleted';
  }
  return null;
}

export interface SanitizedGameSessionPayload {
  uid: string;
  studentName: string;
  score: number;
  mistakes: number;
  bestStreak: number;
  elapsedSeconds: number;
  foundCount: number;
  stars: number;
  status: 'completed';
}

export function sanitizeGameSessionInput(params: {
  uid: string;
  studentName: string | null | undefined;
  score: number;
  mistakes: number;
  bestStreak: number;
  elapsedSeconds: number;
  foundCount: number;
  stars: number;
}): SanitizedGameSessionPayload {
  return {
    uid: params.uid.trim().slice(0, MAX_UID_LENGTH),
    studentName: sanitizeDisplayName(params.studentName, 'Murid').slice(0, MAX_STUDENT_NAME_LENGTH),
    score: Math.max(0, Math.min(MAX_SCORE, Math.round(params.score || 0))),
    mistakes: Math.max(0, Math.min(MAX_MISTAKES, Math.round(params.mistakes || 0))),
    bestStreak: Math.max(0, Math.min(MAX_STREAK, Math.round(params.bestStreak || 0))),
    elapsedSeconds: Math.max(0, Math.min(MAX_ELAPSED_SECONDS, Math.round(params.elapsedSeconds || 0))),
    foundCount: Math.max(1, Math.min(MAX_ANIMALS, Math.round(params.foundCount || 1))),
    stars: Math.max(1, Math.min(3, Math.round(params.stars || 1))),
    status: 'completed',
  };
}

export function validateGameSessionPayload(payload: SanitizedGameSessionPayload): string | null {
  if (!isValidFirebaseId(payload.uid)) return 'Invalid session uid';
  if (payload.studentName.length < 1 || payload.studentName.length > MAX_STUDENT_NAME_LENGTH) {
    return 'Invalid studentName';
  }
  if (!Number.isInteger(payload.score) || payload.score < 0 || payload.score > MAX_SCORE) {
    return 'Invalid score';
  }
  if (!Number.isInteger(payload.mistakes) || payload.mistakes < 0 || payload.mistakes > MAX_MISTAKES) {
    return 'Invalid mistakes';
  }
  if (
    !Number.isInteger(payload.bestStreak) ||
    payload.bestStreak < 0 ||
    payload.bestStreak > MAX_STREAK
  ) {
    return 'Invalid bestStreak';
  }
  if (
    !Number.isInteger(payload.elapsedSeconds) ||
    payload.elapsedSeconds < 0 ||
    payload.elapsedSeconds > MAX_ELAPSED_SECONDS
  ) {
    return 'Invalid elapsedSeconds';
  }
  if (
    !Number.isInteger(payload.foundCount) ||
    payload.foundCount < 1 ||
    payload.foundCount > MAX_ANIMALS
  ) {
    return 'Invalid foundCount';
  }
  if (!Number.isInteger(payload.stars) || payload.stars < 1 || payload.stars > 3) {
    return 'Invalid stars';
  }
  return null;
}

export function validateEmailValue(email: string | null | undefined): string | null {
  const normalized = (email ?? '').trim().toLowerCase();
  if (
    normalized.length < 3 ||
    normalized.length > MAX_EMAIL_LENGTH ||
    !EMAIL_REGEX.test(normalized)
  ) {
    return null;
  }
  return normalized;
}

export function computeNextProfileStats(params: {
  existingDoc: { bestScore: number; gamesCompleted: number } | null;
  sessionScore: number;
}): { bestScore: number; gamesCompleted: number } {
  const baseBest = params.existingDoc ? Math.max(0, Math.round(params.existingDoc.bestScore || 0)) : 0;
  const baseGames = params.existingDoc
    ? Math.max(0, Math.round(params.existingDoc.gamesCompleted || 0))
    : 0;
  return {
    bestScore: Math.min(MAX_SCORE, Math.max(baseBest, Math.round(params.sessionScore || 0))),
    gamesCompleted: Math.min(MAX_GAMES_COMPLETED, baseGames + 1),
  };
}
