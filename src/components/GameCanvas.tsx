import { useEffect, useRef } from 'react';
import type { AnimalId } from '../game/animalsData';
import type { GamePhase } from '../game/gameLogic';
import { createMeadowWorld, type WorldCallbacks, type WorldController } from '../game/threeWorld';

interface GameCanvasProps {
  phase: GamePhase;
  callbacks: WorldCallbacks;
  onWorldReady: (controller: WorldController) => void;
}

export function GameCanvas({ phase, callbacks, onWorldReady }: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const callbacksRef = useRef<WorldCallbacks>(callbacks);
  const controllerRef = useRef<WorldController | null>(null);
  const onWorldReadyRef = useRef(onWorldReady);

  callbacksRef.current = callbacks;
  onWorldReadyRef.current = onWorldReady;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = createMeadowWorld(el, callbacksRef);
    controllerRef.current = controller;
    onWorldReadyRef.current(controller);

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setPhase(phase);
  }, [phase]);

  return (
    <div
      ref={mountRef}
      data-testid="meadow-canvas-container"
      className="fixed inset-0 z-0 w-full h-full overflow-hidden"
    />
  );
}
