import { Download, Share, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={() => void install()}
        className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] border-2 border-[#EAB308] text-white text-xs sm:text-sm font-display font-bold shadow-md cursor-pointer whitespace-nowrap"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Pasang Aplikasi (Offline)</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          data-testid="pwa-ios-install-btn"
          onClick={() => setShowIOSGuide(true)}
          className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFDF7]/95 hover:bg-[#FEF3C7] border-2 border-[#EAB308] text-[#14532D] text-xs sm:text-sm font-display font-bold shadow-md cursor-pointer whitespace-nowrap"
        >
          <Smartphone className="w-4 h-4 shrink-0 text-[#15803D]" aria-hidden="true" />
          <span>Pasang di iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 bg-[#0F172A]/80 flex items-center justify-center p-4 pointer-events-auto"
          >
            <div className="w-full max-w-sm bg-[#FFFDF7] border-4 border-[#EAB308] rounded-3xl p-6 shadow-2xl text-left">
              <div className="flex items-start justify-between gap-2 mb-3">
                <h3 id="ios-install-title" className="font-display text-xl font-bold text-[#1C2B1E]">
                  Pasang untuk Main Offline
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan pasang"
                  className="w-8 h-8 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F2937] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <p className="text-sm text-[#374151] mb-3 leading-relaxed">
                Pasang <strong>Mongintutun Tayam</strong> ke skrin utama iPhone atau iPad supaya
                murid boleh terus bermain tanpa sambungan internet:
              </p>

              <ol className="space-y-2 text-sm text-[#1F2937] bg-[#F0FDF4] border border-[#BBF7D0] rounded-2xl p-3.5 mb-4">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#15803D]">1.</span>
                  <span>
                    Buka dalam <strong>Safari</strong> dan tekan butang <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" aria-hidden="true" /> Kongsi (Share)</strong> di bar bawah.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#15803D]">2.</span>
                  <span>
                    Skrol ke bawah dan pilih <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#15803D]">3.</span>
                  <span>
                    Tekan <strong>Add</strong> — ikon permainan akan muncul dan sedia dimainkan secara luar talian.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-display text-base font-bold cursor-pointer"
              >
                Faham
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
