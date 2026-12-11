import test from 'node:test';
import assert from 'node:assert/strict';
import { ANIMALS } from './animalsData';
import {
  calculateStarRating,
  clampPlayerToMeadow,
  computeCameraRelativeMovement,
  computeOrbitCameraOffset,
  createInitialGameState,
  createRoundQueue,
  evaluateAnimalSelection,
  findNearestAnimal,
  getTargetAnimal,
  groundHeightAt,
  MEADOW_RADIUS,
} from './gameLogic';

test('createRoundQueue includes all 10 unique Year 1 Kadazandusun animals', () => {
  const queue = createRoundQueue(() => 0.42);
  assert.equal(queue.length, 10);
  assert.equal(new Set(queue).size, 10);
  for (const animal of ANIMALS) {
    assert.ok(queue.includes(animal.id));
  }
});

test('evaluateAnimalSelection awards combo points and advances through victory', () => {
  let state = createInitialGameState('playing', () => 0.5);
  assert.equal(state.score, 0);
  assert.equal(state.foundIds.length, 0);

  // Wrong pick resets streak and increments mistakes
  const firstTarget = getTargetAnimal(state)!;
  const wrongId = ANIMALS.find((a) => a.id !== firstTarget.id)!.id;
  const wrongOutcome = evaluateAnimalSelection(state, wrongId);
  assert.equal(wrongOutcome.correct, false);
  assert.equal(wrongOutcome.pointsAwarded, 0);
  assert.equal(wrongOutcome.nextState.mistakes, 1);
  assert.equal(wrongOutcome.nextState.streak, 0);
  state = wrongOutcome.nextState;

  // Complete all 10 targets in order
  for (let i = 0; i < 10; i++) {
    const target = getTargetAnimal(state)!;
    const outcome = evaluateAnimalSelection(state, target.id);
    assert.equal(outcome.correct, true);
    assert.equal(outcome.pointsAwarded, 100 + i * 20);
    state = outcome.nextState;
  }

  assert.equal(state.phase, 'gameover');
  assert.equal(state.foundIds.length, 10);
  assert.equal(state.bestStreak, 10);
  assert.equal(state.score, 1900);
});

test('selecting an already-found animal does not penalize mistakes', () => {
  let state = createInitialGameState('playing', () => 0.1);
  const first = getTargetAnimal(state)!;
  state = evaluateAnimalSelection(state, first.id).nextState;

  const repeat = evaluateAnimalSelection(state, first.id);
  assert.equal(repeat.alreadyFound, true);
  assert.equal(repeat.nextState.mistakes, 0);
  assert.equal(repeat.nextState.score, state.score);
});

test('clampPlayerToMeadow keeps coordinates inside playable boundary', () => {
  const inside = clampPlayerToMeadow(5, -5);
  assert.equal(inside.x, 5);
  assert.equal(inside.z, -5);

  const outside = clampPlayerToMeadow(100, 0);
  assert.ok(Math.abs(outside.x - MEADOW_RADIUS) < 0.001);
  assert.equal(outside.z, 0);
});

test('findNearestAnimal detects proximity accurately', () => {
  const tingau = ANIMALS.find((a) => a.id === 'tingau')!;
  const near = findNearestAnimal(tingau.position.x + 1, tingau.position.z + 1, 3.2);
  assert.ok(near !== null);
  assert.equal(near.animal.id, 'tingau');

  const center = findNearestAnimal(0, 0, 3.2);
  assert.equal(center, null);
});

test('groundHeightAt forms pond basin near Sada and stays finite', () => {
  const pondCenter = groundHeightAt(16, 2);
  assert.ok(pondCenter < -0.2);
  const spawn = groundHeightAt(0, 0);
  assert.ok(Number.isFinite(spawn));
  assert.equal(calculateStarRating(0), 3);
  assert.equal(calculateStarRating(3), 2);
  assert.equal(calculateStarRating(6), 1);
});

test('computeCameraRelativeMovement aligns forward and right across 360-degree orbit angles', () => {
  const north = computeCameraRelativeMovement(0, 1, 0);
  assert.ok(Math.abs(north.x) < 1e-6);
  assert.ok(Math.abs(north.z - -1) < 1e-6);

  const west = computeCameraRelativeMovement(0, 1, Math.PI / 2);
  assert.ok(Math.abs(west.x - -1) < 1e-6);
  assert.ok(Math.abs(west.z) < 1e-6);

  const south = computeCameraRelativeMovement(1, 0, Math.PI);
  assert.ok(Math.abs(south.x - -1) < 1e-6);
  assert.ok(Math.abs(south.z) < 1e-6);

  const orbit90 = computeOrbitCameraOffset(Math.PI / 2, 0.48, 11.5);
  assert.ok(orbit90.dx > 9);
  assert.ok(Math.abs(orbit90.dz) < 1e-6);
  assert.ok(orbit90.lookX < -1);
});
