import { useEffect, useState } from 'react';
import { Award, LogOut, X } from 'lucide-react';
import {
  loadMyGameSessions,
  type GameSessionRecord,
  type StudentProfileRecord,
} from '../services/gameRecords';
import { getLocalSessionHistory, getPendingSessions } from '../services/offlineQueue';

interface StudentRecordsModalProps {
  uid: string;
  profile: StudentProfileRecord | null;
  isOnline?: boolean;
  pendingCount?: number;
  authBusy?: boolean;
  onSaveToFirebase?: () => Promise<boolean | void>;
  onSignOut?: () => void;
  onClose: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function StudentRecordsModal({
  uid,
  profile,
  isOnline = true,
  pendingCount = 0,
  authBusy = false,
  onSaveToFirebase,
  onSignOut,
  onClose,
}: StudentRecordsModalProps) {
  const [sessions, setSessions] = useState<GameSessionRecord[]>([]);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOfflineFallback, setIsOfflineFallback] = useState(false);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      setErrorMsg(null);
      const pending = getPendingSessions();
      if (active) {
        setPendingIds(new Set(pending.map((item) => item.id)));
      }
      const localRows = getLocalSessionHistory(uid);

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (active) {
          setSessions(localRows);
          setIsOfflineFallback(true);
          setLoading(false);
        }
        return;
      }

      try {
        const cloudRows = await loadMyGameSessions(uid);
        const pendingLocal = pending
          .filter((item) => item.uid === uid || item.uid === null)
          .map((item) => ({
            id: item.id,
            uid: item.uid || uid,
            studentName: item.studentName,
            score: item.score,
            mistakes: item.mistakes,
            bestStreak: item.bestStreak,
            elapsedSeconds: item.elapsedSeconds,
            foundCount: item.foundCount,
            stars: item.stars,
            createdAtMs: item.createdAtMs,
          }));
        const merged = [...pendingLocal, ...cloudRows].sort(
          (a, b) => b.createdAtMs - a.createdAtMs,
        );
        if (active) {
          setSessions(merged);
          setIsOfflineFallback(false);
        }
      } catch {
        if (active) {
          if (localRows.length > 0) {
            setSessions(localRows);
            setIsOfflineFallback(true);
          } else {
            setErrorMsg('Gagal memuatkan rekod permainan.');
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [pendingCount, uid]);

  const handleSyncPending = async () => {
    if (!onSaveToFirebase || syncing) return;
    setSyncing(true);
    setErrorMsg(null);
    try {
      const result = await onSaveToFirebase();
      const pending = getPendingSessions();
      const userPending = pending.filter((item) => item.uid === uid || item.uid === null);
      setPendingIds(new Set(pending.map((item) => item.id)));
      const cloudRows = await loadMyGameSessions(uid);
      const pendingLocal: GameSessionRecord[] = userPending.map((item) => ({
        id: item.id,
        uid: item.uid || uid,
        studentName: item.studentName,
        score: item.score,
        mistakes: item.mistakes,
        bestStreak: item.bestStreak,
        elapsedSeconds: item.elapsedSeconds,
        foundCount: item.foundCount,
        stars: item.stars,
        createdAtMs: item.createdAtMs,
      }));
      setSessions([...pendingLocal, ...cloudRows].sort((a, b) => b.createdAtMs - a.createdAtMs));
      setIsOfflineFallback(false);
      if (result === false || userPending.length > 0) {
        setErrorMsg('Gagal menyimpan rekod ke Firebase. Sila pastikan sambungan internet stabil dan cuba lagi.');
      }
    } catch {
      setErrorMsg('Gagal menyimpan rekod ke Firebase.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-records-title"
      className="fixed inset-0 z-40 bg-[#0F172A]/85 flex items-center justify-center p-3 sm:p-6"
    >
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#FFFDF7] border-4 border-[#EAB308] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] border border-[#16A34A] text-[#15803D] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="student-records-title"
                className="font-display text-xl sm:text-2xl font-bold text-[#1C2B1E] truncate"
              >
                Rekod Saya · {profile?.displayName || 'Murid'}
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5563]">
                Skor terbaik: <span className="font-bold tabular-nums">{profile?.bestScore ?? 0}</span> · Selesai:{' '}
                <span className="font-bold tabular-nums">{profile?.gamesCompleted ?? 0}</span> pusingan
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FCA5A5] text-[#DC2626] text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Keluar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup rekod saya"
              className="w-10 h-10 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F2937] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6">
          {pendingIds.size > 0 && isOnline && onSaveToFirebase && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#14532D] px-4 py-2.5 text-xs font-medium mb-4">
              <span>{pendingIds.size} rekod belum disegerak ke Firebase.</span>
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleSyncPending()}
                className="px-3 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {syncing ? 'Menyimpan...' : 'Simpan ke Firebase'}
              </button>
            </div>
          )}

          {isOfflineFallback && (
            <div className="rounded-xl bg-[#FFFBEB] border border-[#F59E0B] text-[#92400E] px-4 py-2.5 text-xs font-medium mb-4">
              Menunjukkan rekod luar talian yang disimpan di peranti ini.
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] px-4 py-3 text-sm font-medium mb-4"
            >
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center text-sm text-[#4B5563]">
              Memuatkan rekod permainan...
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#4B5563] bg-white rounded-2xl border border-[#E5E7EB]">
              Belum ada pusingan lengkap direkodkan lagi. Selesaikan kesemua 10 haiwan untuk menyimpan skor anda!
            </div>
          ) : (
            <div className="space-y-2.5">
              {sessions.map((item) => {
                const isPending = pendingIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 bg-white border border-[#E5E7EB] rounded-2xl px-4 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-lg font-bold text-[#15803D] tabular-nums">
                          {item.score} mata
                        </span>
                        {isPending && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]">
                            Menanti internet
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#4B5563] tabular-nums">
                        {item.stars}/3 bintang · {item.mistakes} kesilapan · Masa {formatDuration(item.elapsedSeconds)}
                      </div>
                    </div>
                    <div className="text-xs text-[#6B7280] text-right">
                      {item.createdAtMs
                        ? new Date(item.createdAtMs).toLocaleDateString('ms-MY', {
                            day: '2-digit',
                            month: 'short',
                          })
                        : 'Baru'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
