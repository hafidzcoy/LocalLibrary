import type {
  Book,
  LibrarySettings,
  LoanRecord,
  Member,
  WhatsAppReminderKind,
  WhatsAppTemplates,
} from '../types/library';
import { daysUntilDue, formatDateID, formatRupiah, wasReturnedLate } from './dateUtils';

export const DEFAULT_WA_TEMPLATES: WhatsAppTemplates = {
  hMinus1:
    'Halo {nama}, ini pengingat ramah dari {perpustakaan}. Buku "{judul}" ({kode_buku}) yang Anda pinjam akan jatuh tempo besok, {tenggat}. Mohon dikembalikan tepat waktu agar tidak dikenakan denda keterlambatan. Terima kasih!',
  dueToday:
    'Halo {nama}, hari ini ({tenggat}) adalah batas pengembalian buku "{judul}" ({kode_buku}) di {perpustakaan}. Mohon segera dikembalikan hari ini agar tidak terkena denda keterlambatan. Terima kasih!',
  overdue:
    'Halo {nama}, menurut catatan {perpustakaan}, buku "{judul}" ({kode_buku}) telah melewati batas pengembalian ({tenggat}) selama {hari_terlambat} hari. Estimasi denda saat ini adalah {denda}. Mohon segera mengembalikan buku dan menyelesaikan administrasi. Terima kasih.',
};

export const WA_PLACEHOLDERS: { token: string; label: string }[] = [
  { token: '{nama}', label: 'Nama Anggota' },
  { token: '{judul}', label: 'Judul Buku' },
  { token: '{kode_buku}', label: 'Kode Buku' },
  { token: '{tenggat}', label: 'Tanggal Tenggat' },
  { token: '{hari_terlambat}', label: 'Hari Telat' },
  { token: '{denda}', label: 'Total Denda' },
  { token: '{perpustakaan}', label: 'Nama Perpustakaan' },
];

export const WA_KIND_LABELS: Record<WhatsAppReminderKind, string> = {
  h_minus_1: 'H-1',
  due_today: 'Hari Ini',
  overdue: 'Terlambat',
};

/**
 * Normalizes an Indonesian phone number to wa.me international format (e.g. 6281234567890).
 * Returns null if missing or too short to be a valid WhatsApp number.
 */
export function normalizeIndonesianPhone(rawPhone?: string): string | null {
  if (!rawPhone) return null;
  let digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith('8')) {
    digits = `62${digits}`;
  }

  if (digits.length < 9 || digits.length > 15) return null;
  return digits;
}

export interface LoanFineInfo {
  lateDays: number;
  fineAmount: number;
  isLocked: boolean;
  finePaid: boolean;
  finePaidAt?: string;
  hasFine: boolean;
  isOverdueActive: boolean;
}

/**
 * Computes consistent fine information for both active and returned loans.
 * Newly returned late loans store locked `lateDays` and `fineAmount`.
 * Legacy returned late loans (without stored `fineAmount`) fall back to current `finePerDay`.
 */
export function getLoanFineInfo(loan: LoanRecord, finePerDay: number): LoanFineInfo {
  const safeRate = Math.max(0, finePerDay || 0);

  if (loan.status === 'dikembalikan') {
    const isLocked = typeof loan.fineAmount === 'number';
    const computedLateDays = wasReturnedLate(loan.dueDate, loan.returnedAt);
    const lateDays = typeof loan.lateDays === 'number' ? loan.lateDays : computedLateDays;
    const fineAmount = isLocked ? Math.max(0, loan.fineAmount!) : lateDays * safeRate;
    return {
      lateDays,
      fineAmount,
      isLocked,
      finePaid: Boolean(loan.finePaid),
      finePaidAt: loan.finePaidAt,
      hasFine: fineAmount > 0,
      isOverdueActive: false,
    };
  }

  const diff = daysUntilDue(loan.dueDate);
  const lateDays = diff < 0 ? Math.abs(diff) : 0;
  const fineAmount = lateDays * safeRate;
  return {
    lateDays,
    fineAmount,
    isLocked: false,
    finePaid: false,
    hasFine: fineAmount > 0,
    isOverdueActive: lateDays > 0,
  };
}

export function resolveWhatsAppKind(loan: LoanRecord): WhatsAppReminderKind {
  if (loan.status === 'dikembalikan') return 'overdue';
  const diff = daysUntilDue(loan.dueDate);
  if (diff < 0) return 'overdue';
  if (diff === 0) return 'due_today';
  return 'h_minus_1';
}

export function getActiveWaTemplates(settings: LibrarySettings): WhatsAppTemplates {
  return {
    hMinus1: settings.waTemplates?.hMinus1?.trim() || DEFAULT_WA_TEMPLATES.hMinus1,
    dueToday: settings.waTemplates?.dueToday?.trim() || DEFAULT_WA_TEMPLATES.dueToday,
    overdue: settings.waTemplates?.overdue?.trim() || DEFAULT_WA_TEMPLATES.overdue,
  };
}

export function renderWhatsAppMessage(params: {
  kind: WhatsAppReminderKind;
  book?: Book;
  member?: Member;
  loan: LoanRecord;
  settings: LibrarySettings;
}): string {
  const { kind, book, member, loan, settings } = params;
  const templates = getActiveWaTemplates(settings);
  const template =
    kind === 'overdue'
      ? templates.overdue
      : kind === 'due_today'
        ? templates.dueToday
        : templates.hMinus1;

  const fineInfo = getLoanFineInfo(loan, settings.finePerDay);
  const dueFormatted = formatDateID(loan.dueDate, 'd MMMM yyyy');

  const vars: Record<string, string> = {
    '{nama}': member?.name ?? 'Anggota',
    '{judul}': book?.title ?? 'Buku perpustakaan',
    '{kode_buku}': book?.code ?? '-',
    '{tenggat}': dueFormatted,
    '{hari_terlambat}': String(Math.max(0, fineInfo.lateDays)),
    '{denda}': formatRupiah(fineInfo.fineAmount),
    '{perpustakaan}': settings.libraryName || 'Perpustakaan',
  };

  let output = template;
  for (const [token, value] of Object.entries(vars)) {
    output = output.split(token).join(value);
  }
  return output;
}

export function buildWhatsAppUrl(rawPhone: string | undefined, message: string): string | null {
  const normalized = normalizeIndonesianPhone(rawPhone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function openExternalWhatsAppLink(url: string): boolean {
  try {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch {
    return false;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
