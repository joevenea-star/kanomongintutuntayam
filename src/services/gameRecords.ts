import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { calculateStarRating } from '../game/gameLogic';
import {
  computeNextProfileStats,
  isBootstrappedAdmin,
  isValidFirebaseId,
  sanitizeGameSessionInput,
  sanitizeUserProfileInput,
  validateEmailValue,
  validateGameSessionPayload,
  validateUserProfilePayload,
} from './gameValidation';

export interface StudentProfileRecord {
  uid: string;
  displayName: string;
  photoURL: string;
  role: 'murid' | 'admin';
  bestScore: number;
  gamesCompleted: number;
  createdAtMs?: number;
  lastPlayedAtMs: number;
}

export interface GameSessionRecord {
  id: string;
  uid: string;
  studentName: string;
  score: number;
  mistakes: number;
  bestStreak: number;
  elapsedSeconds: number;
  foundCount: number;
  stars: number;
  createdAtMs: number;
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function checkIsUserAdmin(user: User): Promise<boolean> {
  if (isBootstrappedAdmin(user.uid, user.email, user.emailVerified)) {
    return true;
  }
  if (!isValidFirebaseId(user.uid)) return false;
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, adminPath);
  }
}

export async function syncSignedInUserProfile(user: User): Promise<StudentProfileRecord> {
  if (!isValidFirebaseId(user.uid)) {
    throw new Error('Invalid Firebase UID');
  }

  const isAdmin = await checkIsUserAdmin(user);
  const userDocRef = doc(db, 'users', user.uid);
  const privateDocRef = doc(db, 'users', user.uid, 'private', 'info');
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/info`;

  let existingProfile: {
    bestScore: number;
    gamesCompleted: number;
    role: 'murid' | 'admin';
    createdAtMs: number;
  } | null = null;

  try {
    const snap = await getDoc(userDocRef);
    if (snap.exists()) {
      const data = snap.data();
      existingProfile = {
        bestScore: Number(data.bestScore) || 0,
        gamesCompleted: Number(data.gamesCompleted) || 0,
        role: data.role === 'admin' ? 'admin' : 'murid',
        createdAtMs: timestampToMs(data.createdAt),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const targetRole: 'murid' | 'admin' = isAdmin ? 'admin' : existingProfile?.role ?? 'murid';
  const sanitized = sanitizeUserProfileInput({
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Murid',
    photoURL: user.photoURL,
    role: targetRole,
    bestScore: existingProfile?.bestScore ?? 0,
    gamesCompleted: existingProfile?.gamesCompleted ?? 0,
  });

  const validationErr = validateUserProfilePayload(sanitized);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const verifiedEmail = validateEmailValue(user.email);
  let privateExists = false;
  if (verifiedEmail) {
    try {
      const privateSnap = await getDoc(privateDocRef);
      privateExists = privateSnap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, privatePath);
    }
  }

  try {
    const batch = writeBatch(db);
    if (!existingProfile) {
      batch.set(userDocRef, {
        ...sanitized,
        lastPlayedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const updatePayload: Record<string, unknown> = {
        displayName: sanitized.displayName,
        photoURL: sanitized.photoURL,
        lastPlayedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (isAdmin && existingProfile.role !== 'admin') {
        updatePayload.role = 'admin';
      }
      batch.update(userDocRef, updatePayload);
    }

    if (verifiedEmail) {
      if (!privateExists) {
        batch.set(privateDocRef, {
          uid: user.uid,
          email: verifiedEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(privateDocRef, {
          email: verifiedEmail,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  // Ensure bootstrapped admin UID/email is also recorded in /admins/{uid}
  if (isBootstrappedAdmin(user.uid, user.email, user.emailVerified) && verifiedEmail) {
    const adminDocRef = doc(db, 'admins', user.uid);
    try {
      const adminSnap = await getDoc(adminDocRef);
      if (!adminSnap.exists()) {
        await setDoc(adminDocRef, {
          uid: user.uid,
          email: verifiedEmail,
          grantedBy: 'bootstrap',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${user.uid}`);
    }
  }

  return {
    ...sanitized,
    createdAtMs: existingProfile?.createdAtMs || Date.now(),
    lastPlayedAtMs: Date.now(),
  };
}

export async function saveCompletedGameSession(params: {
  user: User;
  profile: StudentProfileRecord | null;
  score: number;
  mistakes: number;
  bestStreak: number;
  elapsedSeconds: number;
  foundCount: number;
}): Promise<{ sessionId: string; updatedProfile: StudentProfileRecord }> {
  const { user, profile } = params;
  const stars = calculateStarRating(params.mistakes);
  const sanitizedSession = sanitizeGameSessionInput({
    uid: user.uid,
    studentName: profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Murid',
    score: params.score,
    mistakes: params.mistakes,
    bestStreak: params.bestStreak,
    elapsedSeconds: params.elapsedSeconds,
    foundCount: params.foundCount,
    stars,
  });

  const sessionErr = validateGameSessionPayload(sanitizedSession);
  if (sessionErr) {
    throw new Error(sessionErr);
  }

  const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const sessionRef = doc(db, 'gameSessions', sessionId);
  const userRef = doc(db, 'users', user.uid);

  let existingDoc: { bestScore: number; gamesCompleted: number } | null = null;
  let userExists = false;
  let existingRole: 'murid' | 'admin' = profile?.role ?? 'murid';

  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      userExists = true;
      const data = userSnap.data();
      existingDoc = {
        bestScore: Number(data.bestScore) || 0,
        gamesCompleted: Number(data.gamesCompleted) || 0,
      };
      existingRole = data.role === 'admin' ? 'admin' : 'murid';
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }

  const { bestScore: nextBestScore, gamesCompleted: nextGamesCompleted } = computeNextProfileStats({
    existingDoc,
    sessionScore: sanitizedSession.score,
  });
  const isAdmin =
    isBootstrappedAdmin(user.uid, user.email, user.emailVerified) || existingRole === 'admin';

  const sanitizedProfile = sanitizeUserProfileInput({
    uid: user.uid,
    displayName: sanitizedSession.studentName,
    photoURL: user.photoURL,
    role: isAdmin ? 'admin' : 'murid',
    bestScore: nextBestScore,
    gamesCompleted: nextGamesCompleted,
  });

  const verifiedEmail = validateEmailValue(user.email);

  try {
    const batch = writeBatch(db);
    if (!userExists) {
      batch.set(userRef, {
        ...sanitizedProfile,
        lastPlayedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (verifiedEmail) {
        batch.set(doc(db, 'users', user.uid, 'private', 'info'), {
          uid: user.uid,
          email: verifiedEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      batch.update(userRef, {
        displayName: sanitizedProfile.displayName,
        photoURL: sanitizedProfile.photoURL,
        bestScore: sanitizedProfile.bestScore,
        gamesCompleted: sanitizedProfile.gamesCompleted,
        lastPlayedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(sessionRef, {
      ...sanitizedSession,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gameSessions/${sessionId}`);
  }

  return {
    sessionId,
    updatedProfile: {
      ...sanitizedProfile,
      createdAtMs: profile?.createdAtMs || Date.now(),
      lastPlayedAtMs: Date.now(),
    },
  };
}

export async function loadMyGameSessions(uid: string): Promise<GameSessionRecord[]> {
  if (!isValidFirebaseId(uid)) return [];
  const path = 'gameSessions';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(30));
    const snap = await getDocs(q);
    const items: GameSessionRecord[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        uid: String(d.uid ?? ''),
        studentName: String(d.studentName ?? 'Murid'),
        score: Number(d.score) || 0,
        mistakes: Number(d.mistakes) || 0,
        bestStreak: Number(d.bestStreak) || 0,
        elapsedSeconds: Number(d.elapsedSeconds) || 0,
        foundCount: Number(d.foundCount) || 10,
        stars: Number(d.stars) || 1,
        createdAtMs: timestampToMs(d.createdAt),
      };
    });
    return items.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAdminStudents(): Promise<StudentProfileRecord[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    const items: StudentProfileRecord[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: docSnap.id,
        displayName: String(d.displayName ?? 'Murid'),
        photoURL: String(d.photoURL ?? ''),
        role: d.role === 'admin' ? 'admin' : 'murid',
        bestScore: Number(d.bestScore) || 0,
        gamesCompleted: Number(d.gamesCompleted) || 0,
        createdAtMs: timestampToMs(d.createdAt),
        lastPlayedAtMs: timestampToMs(d.lastPlayedAt),
      };
    });
    return items.sort((a, b) => b.bestScore - a.bestScore);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadStudentPrivateEmailForAdmin(uid: string): Promise<string | null> {
  if (!isValidFirebaseId(uid)) return null;
  const path = `users/${uid}/private/info`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (!snap.exists()) return null;
    const email = snap.data()?.email;
    return typeof email === 'string' ? email : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadAdminSessions(): Promise<GameSessionRecord[]> {
  const path = 'gameSessions';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        uid: String(d.uid ?? ''),
        studentName: String(d.studentName ?? 'Murid'),
        score: Number(d.score) || 0,
        mistakes: Number(d.mistakes) || 0,
        bestStreak: Number(d.bestStreak) || 0,
        elapsedSeconds: Number(d.elapsedSeconds) || 0,
        foundCount: Number(d.foundCount) || 10,
        stars: Number(d.stars) || 1,
        createdAtMs: timestampToMs(d.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function resetStudentStatsForAdmin(uid: string): Promise<void> {
  if (!isValidFirebaseId(uid)) {
    throw new Error('Invalid user UID');
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      bestScore: 0,
      gamesCompleted: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminGameSession(sessionId: string): Promise<void> {
  if (!isValidFirebaseId(sessionId)) {
    throw new Error('Invalid session ID');
  }
  const path = `gameSessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'gameSessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
