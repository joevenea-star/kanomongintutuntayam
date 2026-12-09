import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  compact?: boolean;
  pendingCount?: number;
}

export function OfflineIndicator({ compact = false, pendingCount = 0 }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      data-testid="offline-indicator"
      className={`pointer-events-auto inline-flex items-center gap-2 rounded-xl bg-[#FEF3C7] border-2 border-[#D97706] text-[#92400E] shadow-md font-semibold ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
      }`}
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0 text-[#B45309]" aria-hidden="true" />
      <span>
        {compact
          ? 'Luar Talian'
          : pendingCount > 0
            ? `Mod Luar Talian · ${pendingCount} skor menanti segerak`
            : 'Mod Luar Talian · Permainan & skor disimpan di peranti'}
      </span>
    </div>
  );
}
