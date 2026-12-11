import { ANIMALS, ANIMAL_BY_ID, type AnimalDef, type AnimalId } from './animalsData';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export interface GameProgressState {
  phase: GamePhase;
  queue: AnimalId[];
  currentIndex: number;
  foundIds: AnimalId[];
  score: number;
  streak: number;
  bestStreak: number;
  mistakes: number;
  elapsedSeconds: number;
}

export interface MatchOutcome {
  correct: boolean;
  alreadyFound: boolean;
  pointsAwarded: number;
  nextState: GameProgressState;
  clickedAnimal: AnimalDef;
  targetAnimal: AnimalDef | null;
}

export const MEADOW_RADIUS = 24.5;
export const COLLECT_RADIUS = 3.2;

/**
 * Gentle undulating height function for the outdoor Sabah meadow.
 * Keeps central spawn and animal clearings smooth and grounded while
 * adding natural rolling hills toward the outer rim.
 */
export function groundHeightAt(x: number, z: number): number {
  const distSq = x * x + z * z;
  const dist = Math.sqrt(distSq);
  // Keep pond area around (16, 2) gently depressed into a shallow basin
  const pondDx = x - 16;
  const pondDz = z - 2;
  const pondDist = Math.sqrt(pondDx * pondDx + pondDz * pondDz);
  if (pondDist < 4.4) {
    const t = 1 - pondDist / 4.4;
    return -0.35 * t * t;
  }
  if (dist < 22) {
    return Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.08;
  }
  const rimT = Math.min((dist - 22) / 28, 1);
  return Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.18 + rimT * rimT * 2.8;
}

/** Deterministic Fisher-Yates shuffle when passed a custom rng, or random by default. */
export function createRoundQueue(rng: () => number = Math.random): AnimalId[] {
  const ids = ANIMALS.map((a) => a.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = ids[i];
    ids[i] = ids[j];
    ids[j] = tmp;
  }
  return ids;
}

export function createInitialGameState(
  phase: GamePhase = 'title',
  rng: () => number = Math.random,
): GameProgressState {
  return {
    phase,
    queue: createRoundQueue(rng),
    currentIndex: 0,
    foundIds: [],
    score: 0,
    streak: 0,
    bestStreak: 0,
    mistakes: 0,
    elapsedSeconds: 0,
  };
}

export function getTargetAnimal(state: GameProgressState): AnimalDef | null {
  if (state.currentIndex >= state.queue.length) {
    return null;
  }
  return ANIMAL_BY_ID[state.queue[state.currentIndex]] ?? null;
}

export function evaluateAnimalSelection(
  state: GameProgressState,
  selectedId: AnimalId,
): MatchOutcome {
  const clickedAnimal = ANIMAL_BY_ID[selectedId];
  const targetAnimal = getTargetAnimal(state);

  if (state.phase !== 'playing' || !targetAnimal) {
    return {
      correct: false,
      alreadyFound: false,
      pointsAwarded: 0,
      nextState: state,
      clickedAnimal,
      targetAnimal,
    };
  }

  if (state.foundIds.includes(selectedId)) {
    return {
      correct: false,
      alreadyFound: true,
      pointsAwarded: 0,
      nextState: state,
      clickedAnimal,
      targetAnimal,
    };
  }

  if (selectedId === targetAnimal.id) {
    const nextStreak = state.streak + 1;
    const pointsAwarded = 100 + (nextStreak - 1) * 20;
    const nextFoundIds = [...state.foundIds, selectedId];
    const nextIndex = state.currentIndex + 1;
    const isComplete = nextIndex >= state.queue.length;

    return {
      correct: true,
      alreadyFound: false,
      pointsAwarded,
      clickedAnimal,
      targetAnimal,
      nextState: {
        ...state,
        foundIds: nextFoundIds,
        currentIndex: nextIndex,
        score: state.score + pointsAwarded,
        streak: nextStreak,
        bestStreak: Math.max(state.bestStreak, nextStreak),
        phase: isComplete ? 'gameover' : 'playing',
      },
    };
  }

  return {
    correct: false,
    alreadyFound: false,
    pointsAwarded: 0,
    clickedAnimal,
    targetAnimal,
    nextState: {
      ...state,
      streak: 0,
      mistakes: state.mistakes + 1,
    },
  };
}

export function clampPlayerToMeadow(x: number, z: number): { x: number; z: number } {
  const dist = Math.sqrt(x * x + z * z);
  if (dist <= MEADOW_RADIUS) {
    return { x, z };
  }
  const scale = MEADOW_RADIUS / dist;
  return { x: x * scale, z: z * scale };
}

export function findNearestAnimal(
  playerX: number,
  playerZ: number,
  maxDistance: number = COLLECT_RADIUS,
): { animal: AnimalDef; distance: number } | null {
  let closest: { animal: AnimalDef; distance: number } | null = null;
  for (const animal of ANIMALS) {
    const dx = playerX - animal.position.x;
    const dz = playerZ - animal.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist <= maxDistance && (!closest || dist < closest.distance)) {
      closest = { animal, distance: dist };
    }
  }
  return closest;
}

export function calculateStarRating(mistakes: number): 1 | 2 | 3 {
  if (mistakes <= 1) return 3;
  if (mistakes <= 4) return 2;
  return 1;
}

/**
 * Converts screen/joystick/WASD input (right: +X, forward: +up) into world XZ movement
 * relative to the current 360-degree camera orbit yaw.
 */
export function computeCameraRelativeMovement(
  inputRight: number,
  inputForward: number,
  orbitYaw: number,
): { x: number; z: number } {
  const sinYaw = Math.sin(orbitYaw);
  const cosYaw = Math.cos(orbitYaw);
  const forwardX = -sinYaw;
  const forwardZ = -cosYaw;
  const rightX = cosYaw;
  const rightZ = -sinYaw;
  return {
    x: forwardX * inputForward + rightX * inputRight,
    z: forwardZ * inputForward + rightZ * inputRight,
  };
}

/**
 * Computes 360-degree spherical camera offset and forward look offset around the player.
 */
export function computeOrbitCameraOffset(
  orbitYaw: number,
  orbitPitch: number,
  distance: number,
): { dx: number; dy: number; dz: number; lookX: number; lookZ: number } {
  const clampedPitch = Math.max(0.2, Math.min(0.88, orbitPitch));
  const clampedDist = Math.max(6, Math.min(16, distance));
  const horiz = clampedDist * Math.cos(clampedPitch);
  const sinYaw = Math.sin(orbitYaw);
  const cosYaw = Math.cos(orbitYaw);
  return {
    dx: sinYaw * horiz,
    dy: clampedDist * Math.sin(clampedPitch) + 1.1,
    dz: cosYaw * horiz,
    lookX: -sinYaw * 1.8,
    lookZ: -cosYaw * 1.8,
  };
}
