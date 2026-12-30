export type TabId = 'beranda' | 'buku' | 'pindai' | 'anggota' | 'laporan' | 'pengaturan';

export type LogoPreset = 'open-book' | 'library' | 'bookmark' | 'layers' | 'leaf';

export type LoanStatus = 'dipinjam' | 'dikembalikan';

export interface Book {
  id: string;
  code: string; // Barcode / QR unique code (e.g. BK-0001 or ISBN)
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  year: number;
  category: string;
  rackLocation: string;
  totalCopies: number;
  availableCopies: number;
  description?: string;
  createdAt: string;
}

export interface Member {
  id: string;
  memberCode: string; // Unique ID printed as barcode on member card (e.g. ANG-2026-001)
  name: string;
  group: string; // Class / Department / Community group
  phone: string;
  email?: string;
  address?: string;
  joinedAt: string;
  validUntil: string;
  active: boolean;
}

export type WhatsAppReminderKind = 'h_minus_1' | 'due_today' | 'overdue';

export interface WhatsAppTemplates {
  hMinus1: string;
  dueToday: string;
  overdue: string;
}

export interface LoanRecord {
  id: string;
  bookId: string;
  memberId: string;
  borrowedAt: string; // ISO date string
  dueDate: string; // ISO date string (YYYY-MM-DD)
  returnedAt?: string; // ISO date string
  status: LoanStatus;
  renewCount: number;
  notes?: string;
  // Locked fine & payment tracking
  lateDays?: number;
  fineAmount?: number;
  finePaid?: boolean;
  finePaidAt?: string;
  // Last WhatsApp reminder tap metadata
  lastWaSentAt?: string;
  lastWaKind?: WhatsAppReminderKind;
}

export interface LibrarySettings {
  libraryName: string;
  tagline: string;
  address: string;
  librarianName: string;
  logoDataUrl: string | null; // Custom uploaded image (base64 resized PNG/JPEG)
  logoPreset: LogoPreset;
  defaultLoanDays: number;
  dueSoonDays: number; // Days before due date to trigger reminder notification (default 1 = H-1)
  maxBooksPerMember: number;
  cardValidityYears: number;
  finePerDay: number; // Late fee per book per day in Rupiah (0 to disable)
  waTemplates?: WhatsAppTemplates;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
}

export interface LibraryData {
  version: number;
  books: Book[];
  members: Member[];
  loans: LoanRecord[];
  settings: LibrarySettings;
  dismissedAlertKeys: string[];
  updatedAt: string;
}

export type AlertSeverity = 'overdue' | 'due_today' | 'due_soon';

export interface DueAlert {
  key: string; // `${loan.id}:${severity}:${todayStr}`
  loan: LoanRecord;
  book: Book;
  member: Member;
  severity: AlertSeverity;
  daysDiff: number; // negative = overdue days, 0 = today, positive = days left
  estimatedFine: number;
}
