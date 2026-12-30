import React, { useEffect, useState } from 'react';
import { LibraryLogo } from './LibraryLogo';
import type { LibrarySettings } from '../types/library';

interface SplashScreenProps {
  settings: LibrarySettings;
  onFinish?: () => void;
}

export function SplashScreen({ settings, onFinish }: SplashScreenProps) {
  const [progress, setProgress] = useState(12);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setProgress(58), 140);
    const t2 = window.setTimeout(() => setProgress(92), 480);
    const t3 = window.setTimeout(() => setProgress(100), 780);
    const t4 = window.setTimeout(() => setFading(true), 920);
    const t5 = window.setTimeout(() => onFinish?.(), 1260);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(t5);
    };
  }, [onFinish]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Memuat ${settings.libraryName}`}
      className={`fixed inset-0 z-[100] bg-[#F5F7F6] dark:bg-[#0E1413] text-[#1A2623] dark:text-[#E7EFEC] flex flex-col items-center justify-center px-6 pt-safe pb-safe transition-opacity duration-300 ease-out ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center text-center max-w-xs w-full">
        <div
          className={`transition-transform duration-500 ease-out ${
            fading ? 'scale-95' : 'scale-100'
          }`}
        >
          <LibraryLogo
            logoDataUrl={settings.logoDataUrl}
            logoPreset={settings.logoPreset}
            size="xl"
            alt={settings.libraryName}
          />
        </div>

        <h1 className="mt-5 font-display text-2xl font-semibold tracking-tight text-[#1A2623] dark:text-[#E7EFEC] text-balance">
          {settings.libraryName}
        </h1>

        <p className="mt-1.5 text-sm text-[#52645F] dark:text-[#96AAA4] leading-relaxed">
          {settings.tagline || 'Ruang baca tenang untuk semua kalangan'}
        </p>

        {/* Minimal calming progress bar */}
        <div className="mt-8 w-44 h-1 rounded-full bg-[#DCE4E1] dark:bg-[#1F2B28] overflow-hidden">
          <div
            className="h-full w-full origin-left rounded-full bg-[#2E6B62] dark:bg-[#5EB0A2] transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${progress / 100})` }}
          />
        </div>

        <p className="mt-3 text-xs text-[#879893]">
          Menyiapkan katalog offline...
        </p>
      </div>
    </div>
  );
}
