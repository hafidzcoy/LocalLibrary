import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export function PWAInstallButton({ compact = false, className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 min-h-[40px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-4 py-2 text-xs font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] transition-colors whitespace-nowrap shrink-0 ${className}`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{compact ? 'Pasang App' : 'Pasang Aplikasi Offline'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 min-h-[40px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-white dark:bg-[#1D2725] text-[#1A2623] dark:text-[#E7EFEC] px-3.5 py-2 text-xs font-medium hover:bg-[#EDF1EF] dark:hover:bg-[#263330] transition-colors whitespace-nowrap shrink-0 ${className}`}
        >
          <Share className="h-3.5 w-3.5 shrink-0" />
          <span>{compact ? 'Pasang iOS' : 'Pasang di iPhone / iPad'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 no-print">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-6">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                  Pasang di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]"
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm text-[#52645F] dark:text-[#B4C4BF] leading-relaxed list-decimal list-inside">
                <li>Ketuk tombol <strong className="text-[#1A2623] dark:text-[#E7EFEC]">Bagikan (Share)</strong> di bilah bawah Safari.</li>
                <li>Gulir lalu pilih <strong className="text-[#1A2623] dark:text-[#E7EFEC]">Tambahkan ke Layar Utama</strong>.</li>
                <li>Ketuk <strong className="text-[#1A2623] dark:text-[#E7EFEC]">Tambah</strong> untuk membuka aplikasi secara offline.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] text-sm font-medium hover:bg-[#24554E] dark:hover:bg-[#74C1B4] transition-colors"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
