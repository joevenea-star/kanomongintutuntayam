import { useEffect, useState } from 'react';
import { Award, X } from 'lucide-react';
import {
  loadMyGameSessions,
  type GameSessionRecord,
  type StudentProfileRecord,
} from '../services/gameRecords';

interface StudentRecordsModalProps {
  uid: string;
  profile: StudentProfileRecord | null;
  onClose: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function StudentRecordsModal({ uid, profile, onClose }: StudentRecordsModalProps) {
  const [sessions, setSessions] = useState<GameSessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const rows = await loadMyGameSessions(uid);
        if (active) setSessions(rows);
      } catch {
        if (active) setErrorMsg('Gagal memuatkan rekod permainan.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [uid]);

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
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rekod saya"
            className="w-10 h-10 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F2937] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6">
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
              Memuatkan rekod daripada Firebase...
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#4B5563] bg-white rounded-2xl border border-[#E5E7EB]">
              Belum ada pusingan lengkap direkodkan lagi. Selesaikan kesemua 10 haiwan untuk menyimpan skor anda!
            </div>
          ) : (
            <div className="space-y-2.5">
              {sessions.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 bg-white border border-[#E5E7EB] rounded-2xl px-4 py-3"
                >
                  <div>
                    <div className="font-display text-lg font-bold text-[#15803D] tabular-nums">
                      {item.score} mata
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
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
