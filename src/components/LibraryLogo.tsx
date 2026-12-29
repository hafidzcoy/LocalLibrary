import React from 'react';
import { Bookmark, BookOpen, Layers, Leaf, Library } from 'lucide-react';
import type { LogoPreset } from '../types/library';

interface LibraryLogoProps {
  logoDataUrl: string | null;
  logoPreset: LogoPreset;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  inverted?: boolean;
  alt?: string;
}

const sizeClasses: Record<NonNullable<LibraryLogoProps['size']>, { box: string; icon: string }> = {
  sm: { box: 'h-8 w-8 rounded-lg', icon: 'h-4 w-4' },
  md: { box: 'h-9 w-9 rounded-xl', icon: 'h-5 w-5' },
  lg: { box: 'h-12 w-12 rounded-2xl', icon: 'h-6 w-6' },
  xl: { box: 'h-16 w-16 rounded-2xl', icon: 'h-8 w-8' },
};

export function LibraryLogo({ logoDataUrl, logoPreset, size = 'md', inverted = false, alt = 'Logo perpustakaan' }: LibraryLogoProps) {
  const s = sizeClasses[size];

  if (logoDataUrl) {
    return (
      <div className={`${s.box} shrink-0 overflow-hidden bg-white dark:bg-[#1D2725] border border-[#DFE5E2] dark:border-[#263330] flex items-center justify-center`}>
        <img src={logoDataUrl} alt={alt} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
      </div>
    );
  }

  const Icon =
    logoPreset === 'library'
      ? Library
      : logoPreset === 'bookmark'
        ? Bookmark
        : logoPreset === 'layers'
          ? Layers
          : logoPreset === 'leaf'
            ? Leaf
            : BookOpen;

  return (
    <div
      className={`${s.box} shrink-0 flex items-center justify-center ${
        inverted
          ? 'bg-white/20 text-white border border-white/25'
          : 'bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413]'
      }`}
    >
      <Icon className={s.icon} strokeWidth={1.85} />
    </div>
  );
}
