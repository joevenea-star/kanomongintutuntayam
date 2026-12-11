import { BookOpen, Home, LogOut, Play, RotateCcw, Star, Volume2, X } from 'lucide-react';
import { ANIMALS, type AnimalDef } from '../game/animalsData';
import { calculateStarRating } from '../game/gameLogic';

interface PauseModalProps {
  isSignedIn?: boolean;
  authBusy?: boolean;
  onSignOut?: () => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenStudy: () => void;
  onBackToTitle: () => void;
}

export function PauseModal({
  isSignedIn = false,
  authBusy = false,
  onSignOut,
  onResume,
  onRestart,
  onOpenStudy,
  onBackToTitle,
}: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-30 bg-[#0F172A]/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm bg-[#FFFDF7] border-4 border-[#EAB308] rounded-3xl p-6 shadow-2xl text-center">
        <h2 id="pause-title" className="font-display text-2xl font-bold text-[#1C2B1E] mb-1">
          Nokotingkod · Paused
        </h2>
        <p className="text-sm text-[#4B5563] mb-5">Take a quick breather before continuing.</p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-display text-base font-bold cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>Toruson · Resume</span>
          </button>

          <button
            type="button"
            onClick={onOpenStudy}
            className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] font-display text-base font-semibold border border-[#F59E0B] cursor-pointer"
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>Kaad Boros · Study Poster</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F2937] font-display text-base font-semibold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Ulang · Restart</span>
          </button>

          <button
            type="button"
            onClick={onBackToTitle}
            className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-[#4B5563] hover:text-[#111827] text-sm font-semibold cursor-pointer"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Main Menu</span>
          </button>

          {isSignedIn && onSignOut && (
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignOut}
              className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FCA5A5] text-[#DC2626] text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Log Keluar</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  score: number;
  bestScore: number;
  elapsedSeconds: number;
  mistakes: number;
  isSignedIn: boolean;
  isOnline: boolean;
  syncState: 'idle' | 'saving' | 'saved' | 'offline' | 'error';
  authBusy?: boolean;
  authError?: string | null;
  onGoogleSignIn: () => void;
  onSaveToFirebase?: () => void;
  onSignOut?: () => void;
  onBackToTitle?: () => void;
  onPlayAgain: () => void;
  onOpenStudy: () => void;
}

export function VictoryModal({
  score,
  bestScore,
  elapsedSeconds,
  mistakes,
  isSignedIn,
  isOnline,
  syncState,
  authBusy = false,
  authError = null,
  onGoogleSignIn,
  onSaveToFirebase,
  onSignOut,
  onBackToTitle,
  onPlayAgain,
  onOpenStudy,
}: VictoryModalProps) {
  const stars = calculateStarRating(mistakes);
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = Math.floor(elapsedSeconds % 60);
  const timeText = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-title"
      className="fixed inset-0 z-30 bg-[#0F172A]/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#FFFDF7] border-4 border-[#EAB308] rounded-3xl p-7 shadow-2xl text-center">
        <div className="flex items-center justify-center gap-2 mb-3">
          {[1, 2, 3].map((idx) => (
            <Star
              key={idx}
              className={`w-9 h-9 ${
                idx <= stars ? 'text-[#F59E0B] fill-[#F59E0B]' : 'text-[#D1D5DB]'
              }`}
              aria-hidden="true"
            />
          ))}
        </div>

        <h2 id="victory-title" className="font-display text-3xl font-bold text-[#15803D] mb-1">
          Bayahan! Abaal ko!
        </h2>
        <p className="text-sm text-[#4B5563] mb-5">
          You found all 10 Kadazandusun Year 1 animal words.
        </p>

        <div className="grid grid-cols-3 gap-2.5 mb-4 text-center">
          <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-3">
            <div className="text-[11px] font-semibold uppercase text-[#15803D]">Skor</div>
            <div className="font-display text-2xl font-bold text-[#14532D] tabular-nums">
              {Math.round(score)}
            </div>
          </div>
          <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3">
            <div className="text-[11px] font-semibold uppercase text-[#B45309]">Rekod</div>
            <div className="font-display text-2xl font-bold text-[#92400E] tabular-nums">
              {Math.round(bestScore)}
            </div>
          </div>
          <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-3">
            <div className="text-[11px] font-semibold uppercase text-[#1D4ED8]">Masa</div>
            <div className="font-display text-2xl font-bold text-[#1E3A8A] tabular-nums">
              {timeText}
            </div>
          </div>
        </div>

        <div className="mb-5 text-xs font-medium space-y-2">
          {isSignedIn ? (
            <>
              <div
                className={`rounded-xl px-3 py-2 border ${
                  syncState === 'saved'
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                    : syncState === 'offline'
                      ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#92400E]'
                      : syncState === 'error'
                        ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                        : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                }`}
              >
                {syncState === 'saving'
                  ? 'Menyimpan rekod ke Firebase...'
                  : syncState === 'saved'
                    ? 'Skor berjaya disimpan ke Firebase.'
                    : syncState === 'offline'
                      ? 'Skor disimpan luar talian (akan disegerak apabila ada internet).'
                      : syncState === 'error'
                        ? 'Gagal menyimpan rekod ke Firebase.'
                        : 'Sedia untuk menyimpan rekod.'}
              </div>
              {onSaveToFirebase && isOnline && (syncState === 'error' || syncState === 'offline') && (
                <button
                  type="button"
                  onClick={onSaveToFirebase}
                  className="w-full rounded-xl px-3 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold cursor-pointer"
                >
                  Simpan ke Firebase Sekarang
                </button>
              )}
            </>
          ) : !isOnline ? (
            <div className="rounded-xl px-3 py-2 bg-[#FFFBEB] border border-[#F59E0B] text-[#92400E]">
              Skor disimpan secara tempatan pada peranti ini (Mod Luar Talian).
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                disabled={authBusy}
                onClick={onGoogleSignIn}
                className="w-full rounded-xl px-3 py-2 bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#1D4ED8] font-semibold cursor-pointer disabled:opacity-60"
              >
                {authBusy ? 'Sedang log masuk...' : 'Log Masuk Google untuk Simpan Skor ke Firebase'}
              </button>
              {authError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] px-3 py-1.5 text-xs font-medium"
                >
                  {authError}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white font-display text-lg font-bold shadow-md cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" aria-hidden="true" />
            <span>Mamain Kawagu · Play Again</span>
          </button>

          <button
            type="button"
            onClick={onOpenStudy}
            className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] font-display text-base font-semibold border border-[#F59E0B] cursor-pointer"
          >
            <BookOpen className="w-5 h-5" aria-hidden="true" />
            <span>Kaad Boros</span>
          </button>
        </div>

        {(onBackToTitle || (isSignedIn && onSignOut)) && (
          <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex items-center justify-center gap-3">
            {onBackToTitle && (
              <button
                type="button"
                onClick={onBackToTitle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] text-xs font-semibold cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Menu Utama</span>
              </button>
            )}
            {isSignedIn && onSignOut && (
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FCA5A5] text-[#DC2626] text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Keluar</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface StudyModalProps {
  onClose: () => void;
  onSpeakAnimal: (animal: AnimalDef) => void;
}

export function StudyModal({ onClose, onSpeakAnimal }: StudyModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-title"
      className="fixed inset-0 z-40 bg-[#0F172A]/85 flex items-center justify-center p-3 sm:p-6"
    >
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#FFFDF7] border-4 border-[#EAB308] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E7EB]">
          <div>
            <h2 id="study-title" className="font-display text-xl sm:text-2xl font-bold text-[#1C2B1E]">
              Kaad Boros Tayam · Year 1 Study Chart
            </h2>
            <p className="text-xs sm:text-sm text-[#4B5563]">
              Tap any animal card to hear its Kadazandusun pronunciation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close study chart"
            className="w-10 h-10 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F2937] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Reference Poster from Year 1 Curriculum */}
          <div className="lg:col-span-5 bg-[#F0F9FF] border border-[#BAE6FD] rounded-2xl p-3">
            <img
              src="/assets/aistudio/Ngaran_Tayam_b6e4d194.png"
              alt="Learning Animal Names Bahasa Kadazandusun Year 1 chart showing Tingau, Tasu, Tombolog, Sada', Labit, Godingan, Mondou, Kara', Sapi, and Manuk"
              referrerPolicy="no-referrer"
              className="w-full h-auto rounded-xl object-contain"
            />
          </div>

          {/* Interactive Click-to-Pronounce Flashcards */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-2 gap-2.5">
            {ANIMALS.map((animal) => (
              <button
                key={animal.id}
                type="button"
                onClick={() => onSpeakAnimal(animal)}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white hover:bg-[#FEF9C3] border border-[#E5E7EB] hover:border-[#F59E0B] text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold text-[#1C2B1E] truncate">
                    {animal.kadazan}
                  </div>
                  <div className="text-xs text-[#4B5563] truncate">
                    {animal.english} · {animal.malay}
                  </div>
                  <div className="text-[11px] font-medium text-[#B45309]">
                    “{animal.phonetic}”
                  </div>
                </div>
                <span
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: animal.accentColor }}
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
