import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { GameCanvas } from './components/GameCanvas';
import { GameHud } from './components/GameHud';
import { PauseModal, StudyModal, VictoryModal } from './components/Modals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { StudentRecordsModal } from './components/StudentRecordsModal';
import { TitleOverlay } from './components/TitleOverlay';
import { auth, googleProvider } from './firebase';
import { ANIMAL_BY_ID, type AnimalDef, type AnimalId } from './game/animalsData';
import { soundEngine } from './game/audio';
import {
  createInitialGameState,
  evaluateAnimalSelection,
  getTargetAnimal,
  type GameProgressState,
} from './game/gameLogic';
import type { WorldController } from './game/threeWorld';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  buildFallbackProfileFromUser,
  canFallbackToRedirect,
  canStartGame,
  formatGoogleAuthError,
  isEmbeddedInAppBrowser,
  isInIframe,
  isStandalonePWA,
  normalizeGoogleLoginHint,
  shouldPreferRedirectAuth,
} from './services/authHelpers';
import {
  saveCompletedGameSession,
  syncSignedInUserProfile,
  type StudentProfileRecord,
} from './services/gameRecords';
import {
  buildPendingSession,
  enqueuePendingSession,
  flushPendingSessionsToCloud,
  getPendingSessions,
  recordLocalSessionHistory,
} from './services/offlineQueue';

const BEST_SCORE_STORAGE_KEY = 'kadazan_tayam_best_score_v1';

function readBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    return raw ? Math.max(0, Number(raw) || 0) : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number) {
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(Math.round(score)));
  } catch {
    // Ignore storage quota restrictions
  }
}

export default function App() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [gameState, setGameState] = useState<GameProgressState>(() =>
    createInitialGameState(autostart ? 'playing' : 'title'),
  );
  const [bestScore, setBestScore] = useState<number>(() => readBestScore());
  const [nearbyId, setNearbyId] = useState<AnimalId | null>(null);
  const [muted, setMuted] = useState(false);
  const [studyOpen, setStudyOpen] = useState(false);
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  // Firebase Auth & Profile state (Auth Readiness Gate)
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<StudentProfileRecord | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<'idle' | 'saving' | 'saved' | 'offline' | 'error'>('idle');
  const isOnline = useOnlineStatus();
  const [pendingCount, setPendingCount] = useState<number>(() => getPendingSessions().length);
  const sessionSavedRef = useRef(false);
  const flushingRef = useRef(false);

  const worldRef = useRef<WorldController | null>(null);
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const userProfileRef = useRef(userProfile);
  userProfileRef.current = userProfile;
  const feedbackTimerRef = useRef<number | null>(null);

  const isAdmin = userProfile?.role === 'admin';
  const targetAnimal = getTargetAnimal(gameState);
  const nearbyAnimal = nearbyId ? ANIMAL_BY_ID[nearbyId] : null;
  const nearbyAlreadyFound = nearbyId ? gameState.foundIds.includes(nearbyId) : false;

  // Complete any pending redirect sign-in (e.g., fallback when popups are blocked)
  useEffect(() => {
    void getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          setAuthError(null);
        }
      })
      .catch((err: unknown) => {
        const code = typeof err === 'object' && err !== null && 'code' in err ? String(err.code) : '';
        const msg = formatGoogleAuthError(code, window.location.hostname);
        if (msg) setAuthError(msg);
      });
  }, []);

  // Subscribe to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setAuthUser(nextUser);
      if (nextUser) {
        setAuthError(null);
        const fallbackProfile = buildFallbackProfileFromUser(nextUser, readBestScore());
        setUserProfile((prev) => (prev && prev.uid === nextUser.uid ? prev : fallbackProfile));
        setAuthReady(true);

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          if (fallbackProfile.role === 'admin' && !autostart) {
            setAdminOpen(true);
          }
          return;
        }

        try {
          const synced = await syncSignedInUserProfile(nextUser);
          setUserProfile(synced);
          setBestScore((prev) => {
            const combined = Math.max(prev, synced.bestScore);
            saveBestScore(combined);
            return combined;
          });
          // Automatically land Admin users on Paparan Admin so Student View vs Admin View are distinct
          if (synced.role === 'admin' && !autostart) {
            setAdminOpen(true);
          } else {
            setAdminOpen(false);
          }
        } catch {
          // Keep the authenticated fallback profile active instead of trapping the user as signed-out
          if (fallbackProfile.role === 'admin' && !autostart) {
            setAdminOpen(true);
          }
        }
      } else {
        setUserProfile(null);
        setAdminOpen(false);
        setRecordsOpen(false);
        if (!autostart && gameStateRef.current.phase !== 'title') {
          worldRef.current?.resetWorld();
          setGameState(createInitialGameState('title'));
        }
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, [autostart]);

  const handleGoogleSignIn = useCallback(async (emailHint?: string) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setAuthError('Tiada sambungan internet untuk log masuk Google.');
      return;
    }

    if (isEmbeddedInAppBrowser()) {
      setAuthError(
        'Sila buka pautan ini dalam pelayar Chrome atau Safari (bukan di dalam WhatsApp/Telegram) untuk log masuk Google.',
      );
      return;
    }

    if (emailHint !== undefined) {
      const normalizedEmail = normalizeGoogleLoginHint(emailHint);
      if (!normalizedEmail) {
        setAuthError('Sila isi alamat emel Google yang sah dahulu (contoh: murid@gmail.com).');
        return;
      }
      googleProvider.setCustomParameters({
        prompt: 'select_account',
        login_hint: normalizedEmail,
      });
    } else {
      googleProvider.setCustomParameters({
        prompt: 'select_account',
      });
    }

    setAuthBusy(true);
    setAuthError(null);
    const inIframe = isInIframe();
    const preferRedirect = shouldPreferRedirectAuth({
      isStandalone: isStandalonePWA(),
      inIframe,
    });

    try {
      if (preferRedirect) {
        await signInWithRedirect(auth, googleProvider);
      } else {
        const credential = await signInWithPopup(auth, googleProvider);
        if (credential.user) {
          const signedInUser = credential.user;
          setAuthUser(signedInUser);
          setUserProfile((prev) =>
            prev && prev.uid === signedInUser.uid
              ? prev
              : buildFallbackProfileFromUser(signedInUser, readBestScore()),
          );
          setAuthReady(true);
        }
      }
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String(err.code) : '';
      if (canFallbackToRedirect(code, inIframe)) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const redirectCode =
            typeof redirectErr === 'object' && redirectErr !== null && 'code' in redirectErr
              ? String(redirectErr.code)
              : '';
          const msg = formatGoogleAuthError(redirectCode, window.location.hostname);
          if (msg) setAuthError(msg);
          return;
        }
      }
      const msg = formatGoogleAuthError(code, window.location.hostname);
      if (msg) setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setAdminOpen(false);
      setRecordsOpen(false);
      worldRef.current?.resetWorld();
      setGameState(createInitialGameState('title'));
    } catch {
      setAuthError('Log keluar gagal.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const flushOfflineQueueToFirebase = useCallback(async (): Promise<boolean> => {
    if (!isOnline || !authReady || !authUser) return false;
    if (getPendingSessions().length === 0) return true;
    if (flushingRef.current) return false;

    flushingRef.current = true;
    try {
      const { syncedCount, latestProfile } = await flushPendingSessionsToCloud({
        user: authUser,
        profile: userProfileRef.current,
        saveSession: saveCompletedGameSession,
      });
      const remaining = getPendingSessions().length;
      setPendingCount(remaining);
      if (syncedCount > 0 && latestProfile) {
        setUserProfile(latestProfile);
        setBestScore((prev) => {
          const combined = Math.max(prev, latestProfile.bestScore);
          saveBestScore(combined);
          return combined;
        });
      }
      return remaining === 0;
    } finally {
      flushingRef.current = false;
    }
  }, [authReady, authUser, isOnline]);

  // Flush any queued offline rounds to Firestore once connectivity and auth are active
  useEffect(() => {
    if (!isOnline || !authReady || !authUser) return;
    if (getPendingSessions().length === 0) return;
    void flushOfflineQueueToFirebase();
  }, [authReady, authUser, flushOfflineQueueToFirebase, isOnline]);

  const handleManualSaveToFirebase = useCallback(async (): Promise<boolean> => {
    if (!authUser || !authReady) return false;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncState('offline');
      return false;
    }
    setSyncState('saving');
    const syncedAll = await flushOfflineQueueToFirebase();
    setSyncState(syncedAll ? 'saved' : !navigator.onLine ? 'offline' : 'error');
    return syncedAll;
  }, [authReady, authUser, flushOfflineQueueToFirebase]);

  // Persist completed round locally first, then upload to Firestore or queue offline
  useEffect(() => {
    if (gameState.phase !== 'gameover') {
      sessionSavedRef.current = false;
      setSyncState('idle');
      return;
    }
    if (sessionSavedRef.current) return;

    sessionSavedRef.current = true;
    const activeProfile = userProfileRef.current;
    const offlineRecord = buildPendingSession({
      uid: authUser?.uid ?? null,
      studentName:
        activeProfile?.displayName ||
        authUser?.displayName ||
        authUser?.email?.split('@')[0] ||
        'Murid',
      score: gameState.score,
      mistakes: gameState.mistakes,
      bestStreak: gameState.bestStreak,
      elapsedSeconds: gameState.elapsedSeconds,
      foundCount: gameState.foundIds.length,
    });
    recordLocalSessionHistory(offlineRecord);

    if (!isOnline || !authReady || !authUser) {
      const nextQueue = enqueuePendingSession(offlineRecord);
      setPendingCount(nextQueue.length);
      setSyncState('offline');
      return;
    }

    let cancelled = false;
    setSyncState('saving');

    void saveCompletedGameSession({
      user: authUser,
      profile: activeProfile,
      score: gameState.score,
      mistakes: gameState.mistakes,
      bestStreak: gameState.bestStreak,
      elapsedSeconds: gameState.elapsedSeconds,
      foundCount: gameState.foundIds.length,
    })
      .then(({ updatedProfile }) => {
        if (cancelled) return;
        setUserProfile(updatedProfile);
        setBestScore((prev) => {
          const combined = Math.max(prev, updatedProfile.bestScore);
          saveBestScore(combined);
          return combined;
        });
        setSyncState('saved');
      })
      .catch(() => {
        if (!cancelled) {
          const nextQueue = enqueuePendingSession(offlineRecord);
          setPendingCount(nextQueue.length);
          setSyncState(!navigator.onLine ? 'offline' : 'error');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    authReady,
    authUser,
    gameState.bestStreak,
    gameState.elapsedSeconds,
    gameState.foundIds.length,
    gameState.mistakes,
    gameState.phase,
    gameState.score,
    isOnline,
  ]);

  // Sync body dataset state for testability and shell coherence
  useEffect(() => {
    document.body.dataset.state = adminOpen ? 'admin' : gameState.phase;
    document.body.dataset.role = isAdmin ? 'admin' : authUser ? 'murid' : 'guest';
  }, [adminOpen, authUser, gameState.phase, isAdmin]);

  // Track play duration in 1Hz ticks while playing
  useEffect(() => {
    if (gameState.phase !== 'playing' || studyOpen || recordsOpen || adminOpen) return;
    const interval = window.setInterval(() => {
      setGameState((prev) =>
        prev.phase === 'playing' ? { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 } : prev,
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, [adminOpen, gameState.phase, recordsOpen, studyOpen]);

  const showTransientFeedback = useCallback(
    (type: 'success' | 'error', message: string, durationMs = 2400) => {
      setFeedback({ type, message });
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        feedbackTimerRef.current = null;
      }, durationMs);
    },
    [],
  );

  const startGame = useCallback(() => {
    if (!canStartGame({ authReady, isSignedIn: Boolean(authUser) })) {
      setAuthError('Sila log masuk akaun Google terlebih dahulu sebelum mula bermain.');
      return;
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const startingFromTitle = gameStateRef.current.phase === 'title';
    setStudyOpen(false);
    setRecordsOpen(false);
    setAdminOpen(false);
    setFeedback(null);
    setNearbyId(null);
    sessionSavedRef.current = false;
    setSyncState('idle');
    const next = createInitialGameState('playing');
    setGameState(next);
    document.body.dataset.state = 'playing';
    worldRef.current?.resetWorld();
    soundEngine.unlock();
    soundEngine.playClick();
    const firstTarget = getTargetAnimal(next);
    if (startingFromTitle) {
      showTransientFeedback(
        'success',
        "Misi: Ihumo' hopod, tayam, id kinoyonon diti · Cari 10 haiwan di kawasan ini",
        4800,
      );
      soundEngine.speakMissionIntro(firstTarget);
    } else if (firstTarget) {
      soundEngine.speakTargetPrompt(firstTarget);
    }
  }, [authReady, authUser, showTransientFeedback]);

  const handleSelectAnimal = useCallback(
    (selectedId: AnimalId) => {
      const current = gameStateRef.current;
      if (current.phase !== 'playing') return;
      soundEngine.unlock();

      const outcome = evaluateAnimalSelection(current, selectedId);
      if (outcome.alreadyFound) {
        soundEngine.speakKadazandusun(outcome.clickedAnimal);
        showTransientFeedback(
          'success',
          `${outcome.clickedAnimal.kadazan} (${outcome.clickedAnimal.english}) · Noumbalan no!`,
        );
        return;
      }

      if (outcome.correct) {
        soundEngine.playCorrect();
        worldRef.current?.markAnimalFound(selectedId);
        worldRef.current?.triggerCelebration(selectedId);
        setGameState(outcome.nextState);

        if (outcome.nextState.score > bestScore) {
          setBestScore(outcome.nextState.score);
          saveBestScore(outcome.nextState.score);
        }

        if (outcome.nextState.phase === 'gameover') {
          soundEngine.playVictory();
          soundEngine.speakVictory();
        } else {
          showTransientFeedback(
            'success',
            `Otopot! +${outcome.pointsAwarded} · ${outcome.clickedAnimal.kadazan} (${outcome.clickedAnimal.english})`,
          );
          const nextTarget = getTargetAnimal(outcome.nextState);
          soundEngine.speakCorrect(outcome.clickedAnimal, nextTarget);
        }
      } else {
        soundEngine.playWrong();
        worldRef.current?.triggerWrongShake(selectedId);
        setGameState(outcome.nextState);
        showTransientFeedback(
          'error',
          `Au! Iti nopo nga ${outcome.clickedAnimal.kadazan}. Ihum ${outcome.targetAnimal?.kadazan ?? ''}!`,
        );
        soundEngine.speakWrong(outcome.clickedAnimal, outcome.targetAnimal);
      }
    },
    [bestScore, showTransientFeedback],
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      if (!next) soundEngine.unlock();
      return next;
    });
  }, []);

  // Global keyboard shortcuts (Enter/Space to start or select nearby, Esc/P to pause, M to mute, R to restart)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (adminOpen) {
        if (e.code === 'Escape') setAdminOpen(false);
        return;
      }
      if (recordsOpen) {
        if (e.code === 'Escape') setRecordsOpen(false);
        return;
      }
      if (studyOpen) {
        if (e.code === 'Escape') setStudyOpen(false);
        return;
      }

      const phase = gameStateRef.current.phase;
      if (phase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startGame();
        }
        return;
      }

      if (phase === 'playing') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setGameState((prev) => ({ ...prev, phase: 'paused' }));
        } else if (e.code === 'KeyM') {
          e.preventDefault();
          toggleMute();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          startGame();
        } else if ((e.code === 'Space' || e.code === 'Enter') && nearbyId) {
          e.preventDefault();
          handleSelectAnimal(nearbyId);
        }
        return;
      }

      if (phase === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setGameState((prev) => ({ ...prev, phase: 'playing' }));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [adminOpen, handleSelectAnimal, nearbyId, recordsOpen, startGame, studyOpen, toggleMute]);

  const worldCallbacks = useMemo(
    () => ({
      onApproachAnimal: (id: AnimalId | null) => setNearbyId(id),
      onSelectAnimal: handleSelectAnimal,
      onStepSound: () => soundEngine.playStep(),
    }),
    [handleSelectAnimal],
  );

  const handleWorldReady = useCallback((controller: WorldController) => {
    worldRef.current = controller;
  }, []);

  const handleSpeakAnimal = useCallback((animal: AnimalDef) => {
    soundEngine.speakKadazandusun(animal);
  }, []);

  const anyModalOpen = studyOpen || recordsOpen || adminOpen;

  return (
    <main className="relative w-full h-full overflow-hidden">
      <GameCanvas
        phase={anyModalOpen ? 'paused' : gameState.phase}
        callbacks={worldCallbacks}
        onWorldReady={handleWorldReady}
      />

      {gameState.phase === 'title' && !adminOpen && (
        <TitleOverlay
          onStart={startGame}
          onOpenStudy={() => setStudyOpen(true)}
          onSpeakMission={() => soundEngine.speakMissionIntro()}
          authReady={authReady}
          isSignedIn={Boolean(authUser)}
          isAdmin={isAdmin}
          authBusy={authBusy}
          authError={authError}
          profile={userProfile}
          isOnline={isOnline}
          pendingCount={pendingCount}
          onGoogleSignIn={(email) => void handleGoogleSignIn(email)}
          onSignOut={() => void handleSignOut()}
          onOpenRecords={() => setRecordsOpen(true)}
          onOpenAdmin={() => setAdminOpen(true)}
        />
      )}

      {(gameState.phase === 'playing' || gameState.phase === 'paused') && !adminOpen && (
        <GameHud
          score={gameState.score}
          foundCount={gameState.foundIds.length}
          totalCount={gameState.queue.length}
          streak={gameState.streak}
          targetAnimal={targetAnimal}
          nearbyAnimal={nearbyAnimal}
          nearbyAlreadyFound={nearbyAlreadyFound}
          muted={muted}
          feedback={feedback}
          onSpeakTarget={() => targetAnimal && soundEngine.speakKadazandusun(targetAnimal)}
          onSelectNearby={handleSelectAnimal}
          onJoystickMove={(x, y) => worldRef.current?.setJoystickVector(x, y)}
          onResetCamera={() => worldRef.current?.resetCamera()}
          onToggleMute={toggleMute}
          onPause={() => setGameState((prev) => ({ ...prev, phase: 'paused' }))}
          onOpenStudy={() => setStudyOpen(true)}
        />
      )}

      {gameState.phase === 'paused' && !anyModalOpen && (
        <PauseModal
          isSignedIn={Boolean(authUser)}
          authBusy={authBusy}
          onSignOut={() => void handleSignOut()}
          onResume={() => setGameState((prev) => ({ ...prev, phase: 'playing' }))}
          onRestart={startGame}
          onOpenStudy={() => setStudyOpen(true)}
          onBackToTitle={() => {
            worldRef.current?.resetWorld();
            setGameState(createInitialGameState('title'));
          }}
        />
      )}

      {gameState.phase === 'gameover' && !anyModalOpen && (
        <VictoryModal
          score={gameState.score}
          bestScore={Math.max(bestScore, gameState.score)}
          elapsedSeconds={gameState.elapsedSeconds}
          mistakes={gameState.mistakes}
          isSignedIn={Boolean(authUser)}
          isOnline={isOnline}
          syncState={syncState}
          authBusy={authBusy}
          authError={authError}
          onGoogleSignIn={() => void handleGoogleSignIn()}
          onSaveToFirebase={() => void handleManualSaveToFirebase()}
          onSignOut={() => void handleSignOut()}
          onBackToTitle={() => {
            worldRef.current?.resetWorld();
            setGameState(createInitialGameState('title'));
          }}
          onPlayAgain={startGame}
          onOpenStudy={() => setStudyOpen(true)}
        />
      )}

      {studyOpen && (
        <StudyModal onClose={() => setStudyOpen(false)} onSpeakAnimal={handleSpeakAnimal} />
      )}

      {recordsOpen && authUser && (
        <StudentRecordsModal
          uid={authUser.uid}
          profile={userProfile}
          isOnline={isOnline}
          pendingCount={pendingCount}
          authBusy={authBusy}
          onSaveToFirebase={() => handleManualSaveToFirebase()}
          onSignOut={() => void handleSignOut()}
          onClose={() => setRecordsOpen(false)}
        />
      )}

      {adminOpen && isAdmin && authUser && (
        <>
          <div className="fixed bottom-4 left-4 z-50 pointer-events-none">
            <OfflineIndicator pendingCount={pendingCount} />
          </div>
          <AdminDashboardModal
            adminUid={authUser.uid}
            adminName={userProfile?.displayName || authUser.displayName || 'Admin'}
            adminEmail={authUser.email}
            variant="workspace"
            onSwitchToGame={() => setAdminOpen(false)}
            onSignOut={() => void handleSignOut()}
          />
        </>
      )}
    </main>
  );
}
