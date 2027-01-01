import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { Book, LibraryData, Member } from '../types/library';
import { createSampleData, DEFAULT_SETTINGS } from './seedData';
import { DEFAULT_WA_TEMPLATES } from './whatsapp';

const STORAGE_KEY = 'pustakaloka_data_v1';
const THEME_KEY = 'pustakaloka_theme';

export function loadLibraryData(): LibraryData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const sample = createSampleData();
      saveLibraryData(sample);
      return sample;
    }
    const parsed = JSON.parse(raw) as Partial<LibraryData>;
    if (!parsed || !Array.isArray(parsed.books) || !Array.isArray(parsed.members) || !Array.isArray(parsed.loans)) {
      const sample = createSampleData();
      saveLibraryData(sample);
      return sample;
    }
    return {
      version: 1,
      books: parsed.books,
      members: parsed.members,
      loans: parsed.loans,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        waTemplates: {
          ...DEFAULT_WA_TEMPLATES,
          ...(parsed.settings?.waTemplates ?? {}),
        },
      },
      dismissedAlertKeys: Array.isArray(parsed.dismissedAlertKeys) ? parsed.dismissedAlertKeys : [],
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return createSampleData();
  }
}

export function saveLibraryData(data: LibraryData): void {
  try {
    const payload: LibraryData = {
      ...data,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error('Gagal menyimpan data lokal:', err);
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function generateNextBookCode(books: Book[]): string {
  let maxNum = 0;
  for (const b of books) {
    const match = b.code.match(/BK-(\d+)/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `BK-${String(maxNum + 1).padStart(4, '0')}`;
}

export function generateNextMemberCode(members: Member[]): string {
  const year = new Date().getFullYear();
  let maxNum = 0;
  for (const m of members) {
    const match = m.memberCode.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `ANG-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}

export function resizeImageToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/png', 0.92));
      };
      img.onerror = () => reject(new Error('File gambar tidak valid'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.readAsDataURL(file);
  });
}

export async function downloadTextFile(filename: string, content: string, mimeType: string): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const saved = await Filesystem.writeFile({
        path: filename,
        data: content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });

      await Share.share({
        title: filename,
        url: saved.uri,
        dialogTitle: `Simpan atau bagikan ${filename}`,
      });
      return true;
    } catch (err) {
      // Fallback: save directly into app Documents folder if share sheet is dismissed/unavailable
      try {
        await Filesystem.writeFile({
          path: filename,
          data: content,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
        });
        return true;
      } catch (fallbackErr) {
        console.error('Gagal menyimpan file di Android:', err, fallbackErr);
        return false;
      }
    }
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}

export async function saveBinaryBase64File(
  filename: string,
  base64Data: string,
  mimeType = 'application/pdf'
): Promise<boolean> {
  const commaIdx = base64Data.indexOf(',');
  const cleanBase64 = commaIdx >= 0 ? base64Data.slice(commaIdx + 1) : base64Data;

  if (Capacitor.isNativePlatform()) {
    try {
      const saved = await Filesystem.writeFile({
        path: filename,
        data: cleanBase64,
        directory: Directory.Cache,
      });

      await Share.share({
        title: filename,
        url: saved.uri,
        dialogTitle: `Simpan atau bagikan ${filename}`,
      });
      return true;
    } catch (err) {
      // Fallback: write straight to app Documents directory if share sheet is dismissed/unavailable
      try {
        await Filesystem.writeFile({
          path: filename,
          data: cleanBase64,
          directory: Directory.Documents,
        });
        return true;
      } catch (fallbackErr) {
        console.error('Gagal menyimpan PDF di Android:', err, fallbackErr);
        return false;
      }
    }
  }

  try {
    const byteChars = atob(cleanBase64);
    const bytes = new Uint8Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) {
      bytes[i] = byteChars.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  } catch (err) {
    console.error('Gagal mengunduh file:', err);
    return false;
  }
}
