import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  Compass,
  HelpCircle,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AnimalDef, AnimalId } from '../game/animalsData';
import { OfflineIndicator } from './OfflineIndicator';

interface GameHudProps {
  score: number;
  foundCount: number;
  totalCount: number;
  streak: number;
  targetAnimal: AnimalDef | null;
  nearbyAnimal: AnimalDef | null;
  nearbyAlreadyFound: boolean;
  muted: boolean;
  feedback: { type: 'success' | 'error'; message: string } | null;
  onSpeakTarget: () => void;
  onSelectNearby: (id: AnimalId) => void;
  onJoystickMove: (x: number, y: number) => void;
  onResetCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenStudy: () => void;
}

export function GameHud({
  score,
  foundCount,
  totalCount,
  streak,
  targetAnimal,
  nearbyAnimal,
  nearbyAlreadyFound,
  muted,
  feedback,
  onSpeakTarget,
  onSelectNearby,
  onJoystickMove,
  onResetCamera,
  onToggleMute,
  onPause,
  onOpenStudy,
}: GameHudProps) {
  const [showHint, setShowHint] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const joyRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: kx, y: ky });
    onJoystickMove(kx / maxR, ky / maxR);
  };

  const resetJoystick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar: Score Cluster (Left) | Target Word Prompt (Center) | Utility Icons (Right) */}
      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left Score & Progress Cluster */}
        <div className="flex flex-col items-start gap-1.5">
          <div
            data-testid="hud-scoreboard"
            className="pointer-events-auto bg-[#FFFDF7]/95 border-2 border-[#EAB308] rounded-2xl px-4 py-2.5 shadow-lg min-w-[148px]"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#92400E]">
              Skor · Tayam
            </div>
            <div className="flex items-baseline gap-2.5">
              <span data-testid="hud-score" className="font-display text-2xl sm:text-3xl font-bold text-[#15803D] tabular-nums">
                {Math.round(score)}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-[#374151] tabular-nums">
                {foundCount}/{totalCount}
              </span>
            </div>
            <div className="text-xs text-[#6B7280] tabular-nums">
              Streak {streak}
            </div>
          </div>
          <OfflineIndicator compact />
        </div>

        {/* Top-Center Target Word Prompt */}
        {targetAnimal && (
          <div
            data-testid="hud-target-card"
            className="pointer-events-auto order-3 sm:order-2 w-full sm:w-auto max-w-md mx-auto bg-[#FFFDF7]/95 border-2 border-[#16A34A] rounded-2xl px-4 py-2.5 sm:px-6 sm:py-3 shadow-lg flex items-center justify-between gap-3"
          >
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onSpeakTarget();
              }}
              aria-label={`Sebut boros ${targetAnimal.kadazan}`}
              className="w-11 h-11 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-white flex items-center justify-center shadow-sm cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#D97706]"
            >
              <Volume2 className="w-6 h-6" aria-hidden="true" />
            </button>

            <div className="text-center min-w-0 flex-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-[#15803D]">
                Ihumo&apos; Tayam · Find Animal
              </div>
              <div
                data-testid="hud-target-word"
                className="font-display text-2xl sm:text-3xl font-bold text-[#1E3A8A] leading-tight truncate"
              >
                {targetAnimal.kadazan}
              </div>
              {showHint ? (
                <div className="text-xs text-[#4B5563] mt-0.5 leading-snug">
                  “{targetAnimal.phonetic}” · {targetAnimal.hintEnglish}
                </div>
              ) : (
                <div className="text-xs text-[#6B7280]">
                  Sebut: {targetAnimal.phonetic} · {targetAnimal.soundCue}
                </div>
              )}
            </div>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setShowHint((prev) => !prev);
              }}
              aria-label="Toggle hint"
              aria-pressed={showHint}
              className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                showHint
                  ? 'bg-[#DCFCE7] border-[#16A34A] text-[#15803D]'
                  : 'bg-[#F3F4F6] border-[#D1D5DB] text-[#4B5563] hover:bg-[#E5E7EB]'
              }`}
            >
              <HelpCircle className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Top-Right Compact Utility Icons */}
        <div className="pointer-events-auto order-2 sm:order-3 flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="reset-camera-360-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onResetCamera();
            }}
            aria-label="Reset paparan 360 darjah"
            title="Seret skrin atau tekan Q/E untuk lihat 360° · Klik untuk set semula"
            className="h-11 px-2.5 rounded-xl bg-[#FFFDF7]/95 border border-[#E5E7EB] text-[#15803D] hover:bg-[#DCFCE7] flex items-center gap-1 shadow-md cursor-pointer font-display text-xs font-bold"
          >
            <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>360°</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenStudy();
            }}
            aria-label="Open study chart"
            className="w-11 h-11 rounded-xl bg-[#FFFDF7]/95 border border-[#E5E7EB] text-[#92400E] hover:bg-[#FEF3C7] flex items-center justify-center shadow-md cursor-pointer"
          >
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="w-11 h-11 rounded-xl bg-[#FFFDF7]/95 border border-[#E5E7EB] text-[#1F2937] hover:bg-[#F3F4F6] flex items-center justify-center shadow-md cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" aria-hidden="true" /> : <Volume2 className="w-5 h-5" aria-hidden="true" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game"
            className="w-11 h-11 rounded-xl bg-[#FFFDF7]/95 border border-[#E5E7EB] text-[#1F2937] hover:bg-[#F3F4F6] flex items-center justify-center shadow-md cursor-pointer"
          >
            <Pause className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Transient Feedback Banner */}
      {feedback && (
        <div className="mx-auto pointer-events-none">
          <div
            role="status"
            data-testid="hud-feedback"
            className={`px-5 py-2.5 rounded-2xl font-display text-base sm:text-lg font-bold shadow-xl border-2 ${
              feedback.type === 'success'
                ? 'bg-[#DCFCE7] border-[#16A34A] text-[#14532D]'
                : 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
            }`}
          >
            {feedback.message}
          </div>
        </div>
      )}

      {/* Bottom Controls: Virtual Joystick (Left) | Nearby Action Prompt (Center) | D-Pad (Right) */}
      <div className="flex items-end justify-between gap-3 w-full">
        {/* Virtual Joystick */}
        <div
          ref={joyRef}
          aria-label="Movement joystick"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            activePointerId.current = e.pointerId;
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activePointerId.current === e.pointerId) {
              updateJoystick(e.clientX, e.clientY);
            }
          }}
          onPointerUp={resetJoystick}
          onPointerCancel={resetJoystick}
          className="pointer-events-auto relative w-20 h-20 sm:w-28 sm:h-28 rounded-full bg-white/55 border-2 border-white/90 shadow-lg flex items-center justify-center touch-none shrink-0"
        >
          <div
            style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#EA580C] border-2 border-white shadow-md pointer-events-none"
          />
        </div>

        {/* Center Contextual Select Action when standing near an animal */}
        <div className="flex-1 flex justify-center pb-1">
          {nearbyAnimal && (
            <button
              type="button"
              data-testid="hud-select-nearby"
              onClick={() => onSelectNearby(nearbyAnimal.id)}
              className={`pointer-events-auto inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl font-display text-sm sm:text-lg font-bold shadow-xl border-2 transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${
                nearbyAlreadyFound
                  ? 'bg-[#DCFCE7] border-[#16A34A] text-[#14532D]'
                  : 'bg-[#F59E0B] hover:bg-[#D97706] border-white text-white'
              }`}
            >
              {nearbyAlreadyFound ? (
                <>
                  <Check className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  <span>{nearbyAnimal.kadazan} · {nearbyAnimal.english}</span>
                </>
              ) : (
                <span>Pilio&apos; tayam diti</span>
              )}
            </button>
          )}
        </div>

        {/* Tactile D-Pad */}
        <div className="pointer-events-auto grid grid-cols-3 grid-rows-3 gap-1 w-24 h-24 sm:w-32 sm:h-32 shrink-0">
          <div />
          <button
            type="button"
            aria-label="Move forward"
            onPointerDown={() => onJoystickMove(0, -1)}
            onPointerUp={() => onJoystickMove(0, 0)}
            onPointerLeave={() => onJoystickMove(0, 0)}
            onPointerCancel={() => onJoystickMove(0, 0)}
            className="rounded-lg bg-white/90 active:bg-[#FDE047] border border-[#374151]/30 flex items-center justify-center text-[#1F2937] shadow-sm cursor-pointer touch-none"
          >
            <ArrowUp className="w-5 h-5" aria-hidden="true" />
          </button>
          <div />

          <button
            type="button"
            aria-label="Move left"
            onPointerDown={() => onJoystickMove(-1, 0)}
            onPointerUp={() => onJoystickMove(0, 0)}
            onPointerLeave={() => onJoystickMove(0, 0)}
            onPointerCancel={() => onJoystickMove(0, 0)}
            className="rounded-lg bg-white/90 active:bg-[#FDE047] border border-[#374151]/30 flex items-center justify-center text-[#1F2937] shadow-sm cursor-pointer touch-none"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Move right"
            onPointerDown={() => onJoystickMove(1, 0)}
            onPointerUp={() => onJoystickMove(0, 0)}
            onPointerLeave={() => onJoystickMove(0, 0)}
            onPointerCancel={() => onJoystickMove(0, 0)}
            className="rounded-lg bg-white/90 active:bg-[#FDE047] border border-[#374151]/30 flex items-center justify-center text-[#1F2937] shadow-sm cursor-pointer touch-none"
          >
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </button>

          <div />
          <button
            type="button"
            aria-label="Move backward"
            onPointerDown={() => onJoystickMove(0, 1)}
            onPointerUp={() => onJoystickMove(0, 0)}
            onPointerLeave={() => onJoystickMove(0, 0)}
            onPointerCancel={() => onJoystickMove(0, 0)}
            className="rounded-lg bg-white/90 active:bg-[#FDE047] border border-[#374151]/30 flex items-center justify-center text-[#1F2937] shadow-sm cursor-pointer touch-none"
          >
            <ArrowDown className="w-5 h-5" aria-hidden="true" />
          </button>
          <div />
        </div>
      </div>
    </div>
  );
}
