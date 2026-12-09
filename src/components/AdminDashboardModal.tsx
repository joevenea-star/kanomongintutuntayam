import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  Gamepad2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  deleteAdminGameSession,
  loadAdminSessions,
  loadAdminStudents,
  loadStudentPrivateEmailForAdmin,
  resetStudentStatsForAdmin,
  type GameSessionRecord,
  type StudentProfileRecord,
} from '../services/gameRecords';

interface AdminDashboardModalProps {
  adminUid: string;
  adminName: string;
  adminEmail: string | null | undefined;
  variant?: 'workspace' | 'modal';
  onSwitchToGame?: () => void;
  onSignOut?: () => void;
  onClose?: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatDateTime(ms: number | undefined): string {
  if (!ms) return '-';
  try {
    return new Date(ms).toLocaleDateString('ms-MY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

export function AdminDashboardModal({
  adminUid,
  adminName,
  adminEmail,
  variant = 'workspace',
  onSwitchToGame,
  onSignOut,
  onClose,
}: AdminDashboardModalProps) {
  const [tab, setTab] = useState<'students' | 'sessions'>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [students, setStudents] = useState<StudentProfileRecord[]>([]);
  const [sessions, setSessions] = useState<GameSessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Selected user inspection drawer
  const [inspectedUser, setInspectedUser] = useState<StudentProfileRecord | null>(null);
  const [inspectedEmail, setInspectedEmail] = useState<string | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [studentRows, sessionRows] = await Promise.all([
        loadAdminStudents(),
        loadAdminSessions(),
      ]);
      setStudents(studentRows);
      setSessions(sessionRows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? 'Gagal memuatkan data Firebase Admin.' : 'Ralat memuatkan data.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboardData();
  }, [fetchDashboardData]);

  const handleInspectUser = async (student: StudentProfileRecord) => {
    setInspectedUser(student);
    setInspectedEmail(null);
    setInspectLoading(true);
    try {
      const email = await loadStudentPrivateEmailForAdmin(student.uid);
      setInspectedEmail(email ?? 'Tiada emel direkodkan');
    } catch {
      setInspectedEmail('Gagal membaca emel pengguna');
    } finally {
      setInspectLoading(false);
    }
  };

  const handleResetStudent = async (student: StudentProfileRecord) => {
    setResetBusy(true);
    setErrorMsg(null);
    try {
      await resetStudentStatsForAdmin(student.uid);
      setStudents((prev) =>
        prev.map((row) =>
          row.uid === student.uid ? { ...row, bestScore: 0, gamesCompleted: 0 } : row,
        ),
      );
      setInspectedUser((prev) =>
        prev && prev.uid === student.uid ? { ...prev, bestScore: 0, gamesCompleted: 0 } : prev,
      );
    } catch {
      setErrorMsg('Gagal menetapkan semula skor pengguna.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleDeleteSession = async (session: GameSessionRecord) => {
    setDeletingId(session.id);
    try {
      await deleteAdminGameSession(session.id);
      setSessions((prev) => prev.filter((item) => item.id !== session.id));
    } catch {
      setErrorMsg('Gagal memadam rekod sesi.');
    } finally {
      setDeletingId(null);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredStudents = useMemo(() => {
    if (!normalizedQuery) return students;
    return students.filter(
      (s) =>
        s.displayName.toLowerCase().includes(normalizedQuery) ||
        s.uid.toLowerCase().includes(normalizedQuery) ||
        s.role.toLowerCase().includes(normalizedQuery),
    );
  }, [normalizedQuery, students]);

  const filteredSessions = useMemo(() => {
    if (!normalizedQuery) return sessions;
    return sessions.filter(
      (s) =>
        s.studentName.toLowerCase().includes(normalizedQuery) ||
        s.uid.toLowerCase().includes(normalizedQuery),
    );
  }, [normalizedQuery, sessions]);

  const inspectedUserSessions = useMemo(() => {
    if (!inspectedUser) return [];
    return sessions.filter((s) => s.uid === inspectedUser.uid);
  }, [inspectedUser, sessions]);

  const highestScore = students.reduce((max, s) => Math.max(max, s.bestScore), 0);
  const averageScore =
    sessions.length > 0
      ? Math.round(sessions.reduce((sum, s) => sum + s.score, 0) / sessions.length)
      : 0;

  return (
    <div
      role={variant === 'modal' ? 'dialog' : 'region'}
      aria-modal={variant === 'modal' ? 'true' : undefined}
      aria-labelledby="admin-dashboard-title"
      data-testid="admin-view"
      className="fixed inset-0 z-40 bg-[#0F172A]/90 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-6xl max-h-[94vh] bg-[#FFFDF7] border-4 border-[#EAB308] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Distinct Administrative Header */}
        <div className="bg-[#14532D] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b-4 border-[#EAB308]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#F59E0B] text-[#1C2B1E] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#FDE68A]">
                Paparan Admin · Kawalan Penuh Data Pengguna
              </div>
              <h2
                id="admin-dashboard-title"
                className="font-display text-xl sm:text-2xl font-bold truncate"
              >
                {adminName || 'Pentadbir'} ({adminEmail || 'Admin'})
              </h2>
              <div className="text-xs text-[#BBF7D0] font-mono truncate">
                UID: {adminUid}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onSwitchToGame && (
              <button
                type="button"
                data-testid="admin-preview-game-btn"
                onClick={onSwitchToGame}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FDE047] hover:bg-[#FACC15] text-[#1C2B1E] text-xs sm:text-sm font-bold cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" aria-hidden="true" />
                <span>Pratonton Mod Murid</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void fetchDashboardData()}
              disabled={loading}
              aria-label="Muat semula data admin"
              className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>

            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Log Keluar</span>
              </button>
            )}

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel admin"
                className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-6 space-y-5 flex-1">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-2xl p-3 sm:p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D] uppercase">
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>Pengguna</span>
              </div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#14532D] tabular-nums mt-1">
                {students.length}
              </div>
            </div>

            <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-3 sm:p-4">
              <div className="text-xs font-semibold text-[#1D4ED8] uppercase">Rekod Permainan</div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#1E3A8A] tabular-nums mt-1">
                {sessions.length}
              </div>
            </div>

            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-3 sm:p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B45309] uppercase">
                <Trophy className="w-4 h-4" aria-hidden="true" />
                <span>Skor Tertinggi</span>
              </div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#92400E] tabular-nums mt-1">
                {highestScore}
              </div>
            </div>

            <div className="bg-[#F5F3FF] border border-[#DDD6FE] rounded-2xl p-3 sm:p-4">
              <div className="text-xs font-semibold text-[#6D28D9] uppercase">Purata Skor</div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#4C1D95] tabular-nums mt-1">
                {averageScore}
              </div>
            </div>
          </div>

          {/* Search & Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
            <div className="flex items-center gap-2" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'students'}
                onClick={() => setTab('students')}
                className={`px-4 py-2 rounded-xl font-display text-sm font-bold cursor-pointer transition-colors ${
                  tab === 'students'
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                }`}
              >
                Semua Pengguna ({filteredStudents.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'sessions'}
                onClick={() => setTab('sessions')}
                className={`px-4 py-2 rounded-xl font-display text-sm font-bold cursor-pointer transition-colors ${
                  tab === 'sessions'
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                }`}
              >
                Semua Rekod Permainan ({filteredSessions.length})
              </button>
            </div>

            <label className="relative flex items-center w-full sm:w-72">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau UID..."
                aria-label="Cari nama atau UID pengguna"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#D1D5DB] text-sm text-[#1C2B1E] focus:outline-2 focus:outline-[#16A34A]"
              />
            </label>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] px-4 py-3 text-sm font-medium"
            >
              {errorMsg}
            </div>
          )}

          {/* Selected User Complete Data Panel */}
          {inspectedUser && (
            <div
              data-testid="admin-user-detail"
              className="bg-[#FFFBEB] border-2 border-[#F59E0B] rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase text-[#B45309]">
                    Semua Data Pengguna
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#1C2B1E]">
                    {inspectedUser.displayName}
                  </h3>
                  <div className="text-xs text-[#4B5563] mt-1 space-y-0.5">
                    <div>
                      <span className="font-semibold">UID:</span>{' '}
                      <span className="font-mono">{inspectedUser.uid}</span>
                    </div>
                    <div>
                      <span className="font-semibold">Emel Google:</span>{' '}
                      {inspectLoading ? 'Memuatkan emel...' : inspectedEmail}
                    </div>
                    <div>
                      <span className="font-semibold">Peranan:</span>{' '}
                      {inspectedUser.role === 'admin' ? 'Admin' : 'Murid'} ·{' '}
                      <span className="font-semibold">Daftar:</span>{' '}
                      {formatDateTime(inspectedUser.createdAtMs)} ·{' '}
                      <span className="font-semibold">Aktif Terakhir:</span>{' '}
                      {formatDateTime(inspectedUser.lastPlayedAtMs)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={resetBusy}
                    onClick={() => void handleResetStudent(inspectedUser)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FEF2F2] border border-[#FCA5A5] text-[#DC2626] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Skor Murid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectedUser(null)}
                    aria-label="Tutup butiran pengguna"
                    className="w-8 h-8 rounded-lg bg-white border border-[#D1D5DB] text-[#374151] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#FDE68A] p-3">
                <div className="text-xs font-bold text-[#92400E] uppercase mb-2">
                  Sejarah Sesi Dihantar ({inspectedUserSessions.length})
                </div>
                {inspectedUserSessions.length === 0 ? (
                  <p className="text-xs text-[#6B7280]">
                    Pengguna ini belum melengkapkan sebarang pusingan permainan.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {inspectedUserSessions.map((sess) => (
                      <div
                        key={sess.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FFFDF7] border border-[#E5E7EB] text-xs"
                      >
                        <div>
                          <div className="font-bold text-[#15803D] tabular-nums">
                            {sess.score} mata · {sess.stars}/3 bintang
                          </div>
                          <div className="text-[#4B5563] tabular-nums">
                            {sess.foundCount}/10 haiwan · {sess.mistakes} salah · Streak {sess.bestStreak} · Masa {formatDuration(sess.elapsedSeconds)}
                          </div>
                        </div>
                        <div className="text-[11px] text-[#6B7280] text-right">
                          {formatDateTime(sess.createdAtMs)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-sm text-[#4B5563]">
              Memuatkan semua data pengguna daripada Firebase...
            </div>
          ) : tab === 'students' ? (
            filteredStudents.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#4B5563] bg-white rounded-2xl border border-[#E5E7EB]">
                Tiada data pengguna dijumpai.
              </div>
            ) : (
              <div className="overflow-x-auto bg-white rounded-2xl border border-[#E5E7EB]">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F9FAFB] text-xs uppercase text-[#4B5563] border-b border-[#E5E7EB]">
                    <tr>
                      <th className="px-4 py-3">Nama Pengguna</th>
                      <th className="px-4 py-3">UID</th>
                      <th className="px-4 py-3">Peranan</th>
                      <th className="px-4 py-3 text-right">Skor Terbaik</th>
                      <th className="px-4 py-3 text-right">Selesai</th>
                      <th className="px-4 py-3 text-right">Aktif Terakhir</th>
                      <th className="px-4 py-3 text-right">Butiran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {filteredStudents.map((student) => (
                      <tr key={student.uid} className="hover:bg-[#FFFBEB]/60">
                        <td className="px-4 py-3 font-semibold text-[#1C2B1E]">
                          {student.displayName}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#4B5563]">
                          {student.uid}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          <span
                            className={
                              student.role === 'admin' ? 'text-[#B45309]' : 'text-[#15803D]'
                            }
                          >
                            {student.role === 'admin' ? 'Admin' : 'Murid'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-display font-bold text-[#15803D] tabular-nums">
                          {student.bestScore}
                        </td>
                        <td className="px-4 py-3 text-right text-[#374151] tabular-nums">
                          {student.gamesCompleted}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-[#6B7280]">
                          {formatDateTime(student.lastPlayedAtMs)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleInspectUser(student)}
                            aria-label={`Lihat semua data ${student.displayName}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-bold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Lihat Data</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredSessions.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#4B5563] bg-white rounded-2xl border border-[#E5E7EB]">
              Tiada rekod permainan dijumpai.
            </div>
          ) : (
            <div className="overflow-x-auto bg-white rounded-2xl border border-[#E5E7EB]">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F9FAFB] text-xs uppercase text-[#4B5563] border-b border-[#E5E7EB]">
                  <tr>
                    <th className="px-4 py-3">Nama Murid</th>
                    <th className="px-4 py-3">UID</th>
                    <th className="px-4 py-3 text-right">Skor</th>
                    <th className="px-4 py-3 text-right">Bintang</th>
                    <th className="px-4 py-3 text-right">Salah</th>
                    <th className="px-4 py-3 text-right">Streak</th>
                    <th className="px-4 py-3 text-right">Haiwan</th>
                    <th className="px-4 py-3 text-right">Masa</th>
                    <th className="px-4 py-3 text-right">Tarikh</th>
                    <th className="px-4 py-3 text-right">Padam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {filteredSessions.map((session) => (
                    <tr key={session.id} className="hover:bg-[#FFFBEB]/60">
                      <td className="px-4 py-3 font-semibold text-[#1C2B1E]">
                        {session.studentName}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#6B7280]">
                        {session.uid}
                      </td>
                      <td className="px-4 py-3 text-right font-display font-bold text-[#15803D] tabular-nums">
                        {session.score}
                      </td>
                      <td className="px-4 py-3 text-right text-[#D97706] tabular-nums">
                        {session.stars}/3
                      </td>
                      <td className="px-4 py-3 text-right text-[#4B5563] tabular-nums">
                        {session.mistakes}
                      </td>
                      <td className="px-4 py-3 text-right text-[#4B5563] tabular-nums">
                        {session.bestStreak}
                      </td>
                      <td className="px-4 py-3 text-right text-[#4B5563] tabular-nums">
                        {session.foundCount}/10
                      </td>
                      <td className="px-4 py-3 text-right text-[#4B5563] tabular-nums">
                        {formatDuration(session.elapsedSeconds)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-[#6B7280]">
                        {formatDateTime(session.createdAtMs)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={deletingId === session.id}
                          onClick={() => void handleDeleteSession(session)}
                          aria-label={`Padam rekod ${session.studentName} skor ${session.score}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
