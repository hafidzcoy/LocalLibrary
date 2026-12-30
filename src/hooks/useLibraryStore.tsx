import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Book,
  DueAlert,
  LibraryData,
  LibrarySettings,
  LoanRecord,
  Member,
  WhatsAppReminderKind,
} from '../types/library';
import type { ImportedBookDraft, ImportedMemberDraft } from '../utils/dataTransfer';
import { addDaysISO, daysUntilDue, formatRupiah, todayISO } from '../utils/dateUtils';
import { createSampleData } from '../utils/seedData';
import {
  generateId,
  generateNextBookCode,
  generateNextMemberCode,
  loadLibraryData,
  loadThemePreference,
  saveLibraryData,
  saveThemePreference,
} from '../utils/storage';
import {
  buildWhatsAppUrl,
  DEFAULT_WA_TEMPLATES,
  getLoanFineInfo,
  openExternalWhatsAppLink,
  renderWhatsAppMessage,
  resolveWhatsAppKind,
} from '../utils/whatsapp';
import {
  type AppNotificationStatus,
  clearNativeDueReminders,
  getAppNotificationStatus,
  requestAppNotificationPermission,
  sendTestAppNotification,
  showAppNotification,
  syncNativeDueReminders,
} from '../utils/notifications';

interface ActionResult {
  ok: boolean;
  message: string;
  loan?: LoanRecord;
}

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'warning' | 'error';
}

interface LibraryContextValue {
  data: LibraryData;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  alerts: DueAlert[];
  activeAlerts: DueAlert[]; // excluding dismissed for today
  toast: ToastState | null;
  notify: (message: string, tone?: 'success' | 'warning' | 'error') => void;
  clearToast: () => void;

  // Book actions
  addBook: (input: Omit<Book, 'id' | 'availableCopies' | 'createdAt' | 'code'> & { code?: string }) => Book;
  updateBook: (id: string, patch: Partial<Omit<Book, 'id'>>) => ActionResult;
  deleteBook: (id: string) => ActionResult;
  findBookByCode: (code: string) => Book | undefined;

  // Member actions
  addMember: (input: Omit<Member, 'id' | 'joinedAt' | 'validUntil' | 'memberCode'> & { memberCode?: string; validUntil?: string }) => Member;
  updateMember: (id: string, patch: Partial<Omit<Member, 'id'>>) => ActionResult;
  deleteMember: (id: string) => ActionResult;
  findMemberByCode: (code: string) => Member | undefined;

  // Circulation actions
  borrowBook: (bookId: string, memberId: string, dueDate?: string, notes?: string) => ActionResult;
  returnBook: (loanId: string, options?: { finePaid?: boolean }) => ActionResult;
  returnBookByCode: (bookCode: string) => ActionResult;
  requestReturnLoan: (loanId: string, onCompleted?: (res: ActionResult, lateDays: number) => void) => void;
  pendingReturnLoanId: string | null;
  confirmPendingReturn: (finePaid: boolean) => ActionResult | null;
  cancelPendingReturn: () => void;
  toggleFinePaid: (loanId: string) => ActionResult;
  renewLoan: (loanId: string, extraDays?: number) => ActionResult;
  deleteLoan: (loanId: string) => void;

  // WhatsApp reminder actions
  waPreview: { loanId: string; kind: WhatsAppReminderKind } | null;
  openWhatsAppPreview: (loanId: string, kind?: WhatsAppReminderKind) => void;
  closeWhatsAppPreview: () => void;
  sendWhatsAppDirect: (loanId: string, kind?: WhatsAppReminderKind) => void;
  markWaSent: (loanId: string, kind: WhatsAppReminderKind) => void;

  // Notification actions
  notificationStatus: AppNotificationStatus;
  notificationPlatform: 'native' | 'web';
  dismissAlert: (alertKey: string) => void;
  restoreDismissedAlerts: () => void;
  requestBrowserNotification: () => Promise<boolean>;
  disableNotifications: () => Promise<void>;
  sendTestNotification: () => Promise<void>;

  // Settings & Data backup
  updateSettings: (patch: Partial<LibrarySettings>) => void;
  importBooks: (items: ImportedBookDraft[]) => { added: number; updated: number };
  importMembers: (items: ImportedMemberDraft[]) => { added: number; updated: number };
  importBackup: (jsonString: string) => ActionResult;
  resetToSampleData: () => void;
  clearAllData: () => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

function normalizeCode(val: string): string {
  return val.trim().toLowerCase();
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<LibraryData>(() => loadLibraryData());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [toast, setToast] = useState<ToastState | null>(null);
  const [pendingReturnLoanId, setPendingReturnLoanId] = useState<string | null>(null);
  const [waPreview, setWaPreview] = useState<{ loanId: string; kind: WhatsAppReminderKind } | null>(null);
  const [notificationStatus, setNotificationStatus] = useState<AppNotificationStatus>('prompt');
  const [notificationPlatform, setNotificationPlatform] = useState<'native' | 'web'>('web');
  const returnCallbackRef = useRef<((res: ActionResult, lateDays: number) => void) | null>(null);

  useEffect(() => {
    saveLibraryData(data);
  }, [data]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const notify = useCallback((message: string, tone: 'success' | 'warning' | 'error' = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Derive real-time due-soon & overdue alerts
  const alerts = useMemo<DueAlert[]>(() => {
    const today = todayISO();
    const bookMap = new Map(data.books.map((b) => [b.id, b]));
    const memberMap = new Map(data.members.map((m) => [m.id, m]));
    const list: DueAlert[] = [];

    for (const loan of data.loans) {
      if (loan.status !== 'dipinjam') continue;
      const book = bookMap.get(loan.bookId);
      const member = memberMap.get(loan.memberId);
      if (!book || !member) continue;

      const diff = daysUntilDue(loan.dueDate);
      if (diff < 0) {
        const daysLate = Math.abs(diff);
        list.push({
          key: `${loan.id}:overdue:${today}`,
          loan,
          book,
          member,
          severity: 'overdue',
          daysDiff: diff,
          estimatedFine: daysLate * data.settings.finePerDay,
        });
      } else if (diff === 0) {
        list.push({
          key: `${loan.id}:due_today:${today}`,
          loan,
          book,
          member,
          severity: 'due_today',
          daysDiff: 0,
          estimatedFine: 0,
        });
      } else if (diff <= data.settings.dueSoonDays) {
        list.push({
          key: `${loan.id}:due_soon:${today}`,
          loan,
          book,
          member,
          severity: 'due_soon',
          daysDiff: diff,
          estimatedFine: 0,
        });
      }
    }

    // Sort: most overdue first, then due today, then due soonest
    list.sort((a, b) => a.daysDiff - b.daysDiff);
    return list;
  }, [data.loans, data.books, data.members, data.settings.dueSoonDays, data.settings.finePerDay]);

  const activeAlerts = useMemo(() => {
    const dismissed = new Set(data.dismissedAlertKeys);
    return alerts.filter((a) => !dismissed.has(a.key));
  }, [alerts, data.dismissedAlertKeys]);

  // Check real OS/browser notification permission on mount & reconcile local setting
  useEffect(() => {
    let active = true;
    void getAppNotificationStatus().then(({ status, platform }) => {
      if (!active) return;
      setNotificationStatus(status);
      setNotificationPlatform(platform);
      if (status !== 'granted') {
        setData((prev) =>
          prev.settings.notificationsEnabled
            ? { ...prev, settings: { ...prev.settings, notificationsEnabled: false } }
            : prev
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Trigger optional device/browser notification once per session when overdue/due-today/H-1 exists
  useEffect(() => {
    if (!data.settings.notificationsEnabled || notificationStatus !== 'granted') return;

    const overdueCount = alerts.filter((a) => a.severity === 'overdue').length;
    const dueTodayCount = alerts.filter((a) => a.severity === 'due_today').length;
    const dueSoonCount = alerts.filter((a) => a.severity === 'due_soon').length;
    if (overdueCount === 0 && dueTodayCount === 0 && dueSoonCount === 0) return;

    const sessionKey = `pustakaloka_notif_shown_${todayISO()}_${overdueCount}_${dueTodayCount}_${dueSoonCount}`;
    if (sessionStorage.getItem(sessionKey)) return;

    const parts: string[] = [];
    if (overdueCount > 0) parts.push(`${overdueCount} terlambat`);
    if (dueTodayCount > 0) parts.push(`${dueTodayCount} jatuh tempo hari ini`);
    if (dueSoonCount > 0) parts.push(`${dueSoonCount} segera jatuh tempo`);

    void showAppNotification({
      title: data.settings.libraryName,
      body: `Pengingat pengembalian: ${parts.join(', ')}.`,
      tag: 'pustakaloka-daily-summary',
    }).then((shown) => {
      if (shown) sessionStorage.setItem(sessionKey, '1');
    });
  }, [alerts, data.settings.notificationsEnabled, data.settings.libraryName, notificationStatus]);

  // Keep native Android scheduled H-1 & due-today notifications in sync with loan data
  useEffect(() => {
    if (notificationPlatform !== 'native') return;
    void syncNativeDueReminders(data.loans, data.books, data.members, data.settings);
  }, [notificationPlatform, data.loans, data.books, data.members, data.settings.notificationsEnabled, data.settings.dueSoonDays]);

  const findBookByCode = useCallback(
    (code: string) => {
      const target = normalizeCode(code);
      if (!target) return undefined;
      return data.books.find(
        (b) => normalizeCode(b.code) === target || normalizeCode(b.isbn.replace(/[-\s]/g, '')) === target.replace(/[-\s]/g, '')
      );
    },
    [data.books]
  );

  const findMemberByCode = useCallback(
    (code: string) => {
      const target = normalizeCode(code);
      if (!target) return undefined;
      return data.members.find((m) => normalizeCode(m.memberCode) === target);
    },
    [data.members]
  );

  const addBook = useCallback(
    (input: Omit<Book, 'id' | 'availableCopies' | 'createdAt' | 'code'> & { code?: string }) => {
      let createdBook!: Book;
      setData((prev) => {
        const code = input.code?.trim() || generateNextBookCode(prev.books);
        createdBook = {
          ...input,
          id: generateId('bk'),
          code,
          availableCopies: Math.max(0, input.totalCopies),
          createdAt: todayISO(),
        };
        return { ...prev, books: [createdBook, ...prev.books] };
      });
      notify('Buku berhasil ditambahkan ke katalog.');
      return createdBook;
    },
    [notify]
  );

  const updateBook = useCallback(
    (id: string, patch: Partial<Omit<Book, 'id'>>): ActionResult => {
      const existing = data.books.find((b) => b.id === id);
      if (!existing) return { ok: false, message: 'Buku tidak ditemukan.' };

      const activeLoansCount = data.loans.filter((l) => l.bookId === id && l.status === 'dipinjam').length;
      const newTotal = patch.totalCopies !== undefined ? patch.totalCopies : existing.totalCopies;
      if (newTotal < activeLoansCount) {
        return {
          ok: false,
          message: `Jumlah eksemplar tidak bisa kurang dari ${activeLoansCount} buku yang sedang dipinjam.`,
        };
      }

      setData((prev) => ({
        ...prev,
        books: prev.books.map((b) =>
          b.id === id
            ? {
                ...b,
                ...patch,
                totalCopies: newTotal,
                availableCopies: Math.max(0, newTotal - activeLoansCount),
              }
            : b
        ),
      }));
      notify('Data buku diperbarui.');
      return { ok: true, message: 'Data buku diperbarui.' };
    },
    [data.books, data.loans, notify]
  );

  const deleteBook = useCallback(
    (id: string): ActionResult => {
      const hasActive = data.loans.some((l) => l.bookId === id && l.status === 'dipinjam');
      if (hasActive) {
        return { ok: false, message: 'Buku sedang dipinjam dan belum dapat dihapus.' };
      }
      setData((prev) => ({
        ...prev,
        books: prev.books.filter((b) => b.id !== id),
      }));
      notify('Buku dihapus dari katalog.');
      return { ok: true, message: 'Buku dihapus.' };
    },
    [data.loans, notify]
  );

  const addMember = useCallback(
    (
      input: Omit<Member, 'id' | 'joinedAt' | 'validUntil' | 'memberCode'> & {
        memberCode?: string;
        validUntil?: string;
      }
    ) => {
      let createdMember!: Member;
      setData((prev) => {
        const joined = todayISO();
        const validUntil = input.validUntil || addDaysISO(joined, prev.settings.cardValidityYears * 365);
        createdMember = {
          ...input,
          id: generateId('mb'),
          memberCode: input.memberCode?.trim() || generateNextMemberCode(prev.members),
          joinedAt: joined,
          validUntil,
        };
        return { ...prev, members: [createdMember, ...prev.members] };
      });
      notify('Anggota baru berhasil dicatat.');
      return createdMember;
    },
    [notify]
  );

  const updateMember = useCallback(
    (id: string, patch: Partial<Omit<Member, 'id'>>): ActionResult => {
      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
      notify('Data anggota diperbarui.');
      return { ok: true, message: 'Data anggota diperbarui.' };
    },
    [notify]
  );

  const deleteMember = useCallback(
    (id: string): ActionResult => {
      const hasActive = data.loans.some((l) => l.memberId === id && l.status === 'dipinjam');
      if (hasActive) {
        return { ok: false, message: 'Anggota masih memiliki pinjaman aktif.' };
      }
      setData((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== id),
      }));
      notify('Data anggota dihapus.');
      return { ok: true, message: 'Data anggota dihapus.' };
    },
    [data.loans, notify]
  );

  const borrowBook = useCallback(
    (bookId: string, memberId: string, dueDate?: string, notes?: string): ActionResult => {
      const book = data.books.find((b) => b.id === bookId);
      const member = data.members.find((m) => m.id === memberId);
      if (!book) return { ok: false, message: 'Buku tidak ditemukan.' };
      if (!member) return { ok: false, message: 'Anggota tidak ditemukan.' };
      if (!member.active) return { ok: false, message: 'Status keanggotaan tidak aktif.' };
      if (book.availableCopies <= 0) return { ok: false, message: 'Stok buku ini sedang habis dipinjam.' };

      const memberActiveLoans = data.loans.filter((l) => l.memberId === memberId && l.status === 'dipinjam');
      if (memberActiveLoans.length >= data.settings.maxBooksPerMember) {
        return {
          ok: false,
          message: `${member.name} sudah mencapai batas maks. ${data.settings.maxBooksPerMember} pinjaman aktif.`,
        };
      }

      const duplicate = memberActiveLoans.some((l) => l.bookId === bookId);
      if (duplicate) {
        return { ok: false, message: `${member.name} masih meminjam buku "${book.title}".` };
      }

      const borrowedAt = todayISO();
      const targetDue = dueDate || addDaysISO(borrowedAt, data.settings.defaultLoanDays);
      const newLoan: LoanRecord = {
        id: generateId('ln'),
        bookId,
        memberId,
        borrowedAt,
        dueDate: targetDue,
        status: 'dipinjam',
        renewCount: 0,
        notes: notes?.trim() || undefined,
      };

      setData((prev) => ({
        ...prev,
        loans: [newLoan, ...prev.loans],
        books: prev.books.map((b) => (b.id === bookId ? { ...b, availableCopies: Math.max(0, b.availableCopies - 1) } : b)),
      }));
      notify(`Peminjaman "${book.title}" dicatat untuk ${member.name}.`);
      return { ok: true, message: `Peminjaman berhasil dicatat.`, loan: newLoan };
    },
    [data.books, data.members, data.loans, data.settings.defaultLoanDays, data.settings.maxBooksPerMember, notify]
  );

  const returnBook = useCallback(
    (loanId: string, options?: { finePaid?: boolean }): ActionResult => {
      const loan = data.loans.find((l) => l.id === loanId);
      if (!loan) return { ok: false, message: 'Data peminjaman tidak ditemukan.' };
      if (loan.status === 'dikembalikan') return { ok: false, message: 'Buku ini sudah dikembalikan sebelumnya.' };

      const book = data.books.find((b) => b.id === loan.bookId);
      const diff = daysUntilDue(loan.dueDate);
      const lateDays = diff < 0 ? Math.abs(diff) : 0;
      const fineAmount = lateDays * Math.max(0, data.settings.finePerDay || 0);
      const hasFine = fineAmount > 0;
      const isPaid = hasFine ? Boolean(options?.finePaid) : false;
      const today = todayISO();

      const updatedLoan: LoanRecord = {
        ...loan,
        status: 'dikembalikan',
        returnedAt: today,
        lateDays,
        fineAmount,
        finePaid: hasFine ? isPaid : undefined,
        finePaidAt: hasFine && isPaid ? today : undefined,
      };

      setData((prev) => ({
        ...prev,
        loans: prev.loans.map((l) => (l.id === loanId ? updatedLoan : l)),
        books: prev.books.map((b) =>
          b.id === loan.bookId ? { ...b, availableCopies: Math.min(b.totalCopies, b.availableCopies + 1) } : b
        ),
      }));

      let msg = `Buku "${book?.title ?? ''}" berhasil dikembalikan tepat waktu.`;
      if (lateDays > 0 && hasFine) {
        msg = `Buku "${book?.title ?? ''}" dikembalikan (telat ${lateDays} hr, denda ${formatRupiah(fineAmount)} — ${isPaid ? 'Lunas' : 'Belum Lunas'}).`;
      } else if (lateDays > 0) {
        msg = `Buku "${book?.title ?? ''}" dikembalikan (terlambat ${lateDays} hari).`;
      }
      notify(msg, lateDays > 0 ? 'warning' : 'success');
      return { ok: true, message: msg, loan: updatedLoan };
    },
    [data.loans, data.books, data.settings.finePerDay, notify]
  );

  const returnBookByCode = useCallback(
    (bookCode: string): ActionResult => {
      const book = findBookByCode(bookCode);
      if (!book) return { ok: false, message: `Kode buku "${bookCode}" tidak ditemukan di katalog.` };
      const activeLoan = data.loans.find((l) => l.bookId === book.id && l.status === 'dipinjam');
      if (!activeLoan) return { ok: false, message: `Tidak ada pinjaman aktif untuk "${book.title}".` };
      return returnBook(activeLoan.id);
    },
    [findBookByCode, data.loans, returnBook]
  );

  const requestReturnLoan = useCallback(
    (loanId: string, onCompleted?: (res: ActionResult, lateDays: number) => void) => {
      const loan = data.loans.find((l) => l.id === loanId);
      if (!loan || loan.status !== 'dipinjam') return;
      const diff = daysUntilDue(loan.dueDate);
      const lateDays = diff < 0 ? Math.abs(diff) : 0;
      const fineAmount = lateDays * Math.max(0, data.settings.finePerDay || 0);

      if (lateDays > 0 && fineAmount > 0) {
        returnCallbackRef.current = onCompleted ?? null;
        setPendingReturnLoanId(loanId);
        return;
      }

      const res = returnBook(loanId);
      onCompleted?.(res, lateDays);
    },
    [data.loans, data.settings.finePerDay, returnBook]
  );

  const confirmPendingReturn = useCallback(
    (finePaid: boolean): ActionResult | null => {
      if (!pendingReturnLoanId) return null;
      const loan = data.loans.find((l) => l.id === pendingReturnLoanId);
      const lateDays = loan && daysUntilDue(loan.dueDate) < 0 ? Math.abs(daysUntilDue(loan.dueDate)) : 0;
      const res = returnBook(pendingReturnLoanId, { finePaid });
      const cb = returnCallbackRef.current;
      returnCallbackRef.current = null;
      setPendingReturnLoanId(null);
      cb?.(res, lateDays);
      return res;
    },
    [pendingReturnLoanId, data.loans, returnBook]
  );

  const cancelPendingReturn = useCallback(() => {
    returnCallbackRef.current = null;
    setPendingReturnLoanId(null);
  }, []);

  const toggleFinePaid = useCallback(
    (loanId: string): ActionResult => {
      const loan = data.loans.find((l) => l.id === loanId);
      if (!loan || loan.status !== 'dikembalikan') {
        return { ok: false, message: 'Transaksi pengembalian tidak ditemukan.' };
      }
      const fineInfo = getLoanFineInfo(loan, data.settings.finePerDay);
      if (!fineInfo.hasFine) {
        return { ok: false, message: 'Transaksi ini tidak memiliki denda.' };
      }
      const nextPaid = !fineInfo.finePaid;
      const paidDate = nextPaid ? todayISO() : undefined;

      setData((prev) => ({
        ...prev,
        loans: prev.loans.map((l) =>
          l.id === loanId
            ? {
                ...l,
                lateDays: fineInfo.lateDays,
                fineAmount: fineInfo.fineAmount,
                finePaid: nextPaid,
                finePaidAt: paidDate,
              }
            : l
        ),
      }));

      const msg = nextPaid
        ? `Denda ${formatRupiah(fineInfo.fineAmount)} ditandai Lunas.`
        : `Status denda diubah menjadi Belum Lunas.`;
      notify(msg, nextPaid ? 'success' : 'warning');
      return { ok: true, message: msg };
    },
    [data.loans, data.settings.finePerDay, notify]
  );

  const markWaSent = useCallback((loanId: string, kind: WhatsAppReminderKind) => {
    const today = todayISO();
    setData((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => (l.id === loanId ? { ...l, lastWaSentAt: today, lastWaKind: kind } : l)),
    }));
  }, []);

  const openWhatsAppPreview = useCallback(
    (loanId: string, kind?: WhatsAppReminderKind) => {
      const loan = data.loans.find((l) => l.id === loanId);
      if (!loan) return;
      setWaPreview({ loanId, kind: kind ?? resolveWhatsAppKind(loan) });
    },
    [data.loans]
  );

  const closeWhatsAppPreview = useCallback(() => {
    setWaPreview(null);
  }, []);

  const sendWhatsAppDirect = useCallback(
    (loanId: string, kind?: WhatsAppReminderKind) => {
      const loan = data.loans.find((l) => l.id === loanId);
      if (!loan) return;
      const book = data.books.find((b) => b.id === loan.bookId);
      const member = data.members.find((m) => m.id === loan.memberId);
      const resolvedKind = kind ?? resolveWhatsAppKind(loan);
      const message = renderWhatsAppMessage({
        kind: resolvedKind,
        book,
        member,
        loan,
        settings: data.settings,
      });
      const url = buildWhatsAppUrl(member?.phone, message);
      if (!url) {
        notify('Nomor WhatsApp anggota belum valid. Anda dapat menyalin pesan dari pratinjau.', 'warning');
        setWaPreview({ loanId, kind: resolvedKind });
        return;
      }

      markWaSent(loanId, resolvedKind);
      openExternalWhatsAppLink(url);
      notify(`Membuka WhatsApp untuk ${member?.name ?? 'anggota'}...`);
    },
    [data.loans, data.books, data.members, data.settings, markWaSent, notify]
  );

  const renewLoan = useCallback(
    (loanId: string, extraDays?: number): ActionResult => {
      const loan = data.loans.find((l) => l.id === loanId);
      if (!loan || loan.status !== 'dipinjam') return { ok: false, message: 'Pinjaman aktif tidak ditemukan.' };
      const add = extraDays ?? data.settings.defaultLoanDays;
      const baseDate = daysUntilDue(loan.dueDate) < 0 ? todayISO() : loan.dueDate;
      const newDue = addDaysISO(baseDate, add);

      setData((prev) => ({
        ...prev,
        loans: prev.loans.map((l) =>
          l.id === loanId ? { ...l, dueDate: newDue, renewCount: l.renewCount + 1 } : l
        ),
      }));
      notify(`Masa pinjam diperpanjang hingga ${newDue}.`);
      return { ok: true, message: `Masa pinjam diperpanjang ${add} hari.` };
    },
    [data.loans, data.settings.defaultLoanDays, notify]
  );

  const deleteLoan = useCallback(
    (loanId: string) => {
      setData((prev) => {
        const loan = prev.loans.find((l) => l.id === loanId);
        const nextBooks =
          loan && loan.status === 'dipinjam'
            ? prev.books.map((b) =>
                b.id === loan.bookId ? { ...b, availableCopies: Math.min(b.totalCopies, b.availableCopies + 1) } : b
              )
            : prev.books;
        return {
          ...prev,
          loans: prev.loans.filter((l) => l.id !== loanId),
          books: nextBooks,
        };
      });
      notify('Riwayat transaksi dihapus.');
    },
    [notify]
  );

  const dismissAlert = useCallback((alertKey: string) => {
    setData((prev) => ({
      ...prev,
      dismissedAlertKeys: prev.dismissedAlertKeys.includes(alertKey)
        ? prev.dismissedAlertKeys
        : [...prev.dismissedAlertKeys, alertKey],
    }));
  }, []);

  const restoreDismissedAlerts = useCallback(() => {
    setData((prev) => ({ ...prev, dismissedAlertKeys: [] }));
  }, []);

  const requestBrowserNotification = useCallback(async () => {
    const res = await requestAppNotificationPermission();
    setNotificationStatus(res.status);
    setNotificationPlatform(res.platform);
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, notificationsEnabled: res.granted },
    }));

    if (res.granted) {
      notify(res.message, 'success');
      if (res.platform === 'native') {
        void syncNativeDueReminders(data.loans, data.books, data.members, {
          ...data.settings,
          notificationsEnabled: true,
        });
      }
      void sendTestAppNotification(data.settings.libraryName);
    } else {
      notify(res.message, 'warning');
    }
    return res.granted;
  }, [data.loans, data.books, data.members, data.settings, notify]);

  const disableNotifications = useCallback(async () => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, notificationsEnabled: false },
    }));
    await clearNativeDueReminders();
    notify('Notifikasi pengingat dinonaktifkan.');
  }, [notify]);

  const sendTestNotification = useCallback(async () => {
    const shown = await showAppNotification({
      id: 1002,
      title: data.settings.libraryName || 'PustakaLoka',
      body: 'Tes notifikasi berhasil! Pengingat pengembalian siap digunakan.',
      tag: 'pustakaloka-test',
    });
    if (shown) {
      notify('Notifikasi tes dikirim ke perangkat.');
    } else {
      notify('Tidak dapat menampilkan notifikasi tes. Periksa izin notifikasi perangkat.', 'warning');
    }
  }, [data.settings.libraryName, notify]);

  const updateSettings = useCallback(
    (patch: Partial<LibrarySettings>) => {
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      notify('Pengaturan perpustakaan disimpan.');
    },
    [notify]
  );

  const importBooks = useCallback(
    (items: ImportedBookDraft[]): { added: number; updated: number } => {
      let added = 0;
      let updated = 0;

      setData((prev) => {
        const nextBooks = [...prev.books];
        const codeIndex = new Map<string, number>();
        nextBooks.forEach((b, idx) => codeIndex.set(normalizeCode(b.code), idx));

        const activeCountByBook = new Map<string, number>();
        for (const loan of prev.loans) {
          if (loan.status === 'dipinjam') {
            activeCountByBook.set(loan.bookId, (activeCountByBook.get(loan.bookId) ?? 0) + 1);
          }
        }

        for (const item of items) {
          const cleanCode = item.code.trim();
          const key = cleanCode ? normalizeCode(cleanCode) : '';

          if (key && codeIndex.has(key)) {
            const idx = codeIndex.get(key)!;
            const existing = nextBooks[idx];
            const activeCount = activeCountByBook.get(existing.id) ?? 0;
            const totalCopies = Math.max(item.totalCopies, activeCount, 1);
            nextBooks[idx] = {
              ...existing,
              isbn: item.isbn || existing.isbn,
              title: item.title,
              author: item.author,
              publisher: item.publisher,
              year: item.year,
              category: item.category,
              rackLocation: item.rackLocation,
              totalCopies,
              availableCopies: Math.max(0, totalCopies - activeCount),
              description: item.description ?? existing.description,
            };
            updated++;
          } else {
            const generatedCode = cleanCode || generateNextBookCode(nextBooks);
            const newBook: Book = {
              id: generateId('bk'),
              code: generatedCode,
              isbn: item.isbn || '-',
              title: item.title,
              author: item.author,
              publisher: item.publisher,
              year: item.year,
              category: item.category,
              rackLocation: item.rackLocation,
              totalCopies: Math.max(1, item.totalCopies),
              availableCopies: Math.max(1, item.totalCopies),
              description: item.description,
              createdAt: item.createdAt || todayISO(),
            };
            nextBooks.unshift(newBook);
            codeIndex.clear();
            nextBooks.forEach((b, idx) => codeIndex.set(normalizeCode(b.code), idx));
            added++;
          }
        }

        return { ...prev, books: nextBooks };
      });

      notify(`Impor buku selesai: ${added} ditambahkan, ${updated} diperbarui.`);
      return { added, updated };
    },
    [notify]
  );

  const importMembers = useCallback(
    (items: ImportedMemberDraft[]): { added: number; updated: number } => {
      let added = 0;
      let updated = 0;

      setData((prev) => {
        const nextMembers = [...prev.members];
        const codeIndex = new Map<string, number>();
        nextMembers.forEach((m, idx) => codeIndex.set(normalizeCode(m.memberCode), idx));

        for (const item of items) {
          const cleanCode = item.memberCode.trim();
          const key = cleanCode ? normalizeCode(cleanCode) : '';

          if (key && codeIndex.has(key)) {
            const idx = codeIndex.get(key)!;
            const existing = nextMembers[idx];
            nextMembers[idx] = {
              ...existing,
              name: item.name,
              group: item.group,
              phone: item.phone,
              email: item.email ?? existing.email,
              address: item.address ?? existing.address,
              validUntil: item.validUntil || existing.validUntil,
              active: item.active,
            };
            updated++;
          } else {
            const generatedCode = cleanCode || generateNextMemberCode(nextMembers);
            const joinedAt = item.joinedAt || todayISO();
            const validUntil =
              item.validUntil || addDaysISO(joinedAt, prev.settings.cardValidityYears * 365);
            const newMember: Member = {
              id: generateId('mb'),
              memberCode: generatedCode,
              name: item.name,
              group: item.group,
              phone: item.phone,
              email: item.email,
              address: item.address,
              joinedAt,
              validUntil,
              active: item.active,
            };
            nextMembers.unshift(newMember);
            codeIndex.clear();
            nextMembers.forEach((m, idx) => codeIndex.set(normalizeCode(m.memberCode), idx));
            added++;
          }
        }

        return { ...prev, members: nextMembers };
      });

      notify(`Impor anggota selesai: ${added} ditambahkan, ${updated} diperbarui.`);
      return { added, updated };
    },
    [notify]
  );

  const importBackup = useCallback(
    (jsonString: string): ActionResult => {
      try {
        const parsed = JSON.parse(jsonString) as Partial<LibraryData>;
        if (!Array.isArray(parsed.books) || !Array.isArray(parsed.members) || !Array.isArray(parsed.loans)) {
          return { ok: false, message: 'Format file cadangan tidak sesuai.' };
        }
        setData((prev) => ({
          version: 1,
          books: parsed.books!,
          members: parsed.members!,
          loans: parsed.loans!,
          settings: {
            ...prev.settings,
            ...(parsed.settings ?? {}),
            waTemplates: {
              ...DEFAULT_WA_TEMPLATES,
              ...(prev.settings.waTemplates ?? {}),
              ...(parsed.settings?.waTemplates ?? {}),
            },
          },
          dismissedAlertKeys: [],
          updatedAt: new Date().toISOString(),
        }));
        notify('Data cadangan berhasil dipulihkan.');
        return { ok: true, message: 'Data cadangan berhasil dipulihkan.' };
      } catch {
        return { ok: false, message: 'File JSON tidak dapat dibaca.' };
      }
    },
    [notify]
  );

  const resetToSampleData = useCallback(() => {
    setData(createSampleData());
    notify('Data contoh perpustakaan dimuat ulang.');
  }, [notify]);

  const clearAllData = useCallback(() => {
    setData((prev) => ({
      version: 1,
      books: [],
      members: [],
      loans: [],
      settings: prev.settings,
      dismissedAlertKeys: [],
      updatedAt: new Date().toISOString(),
    }));
    notify('Seluruh data buku, anggota, dan pinjaman dikosongkan.', 'warning');
  }, [notify]);

  const value: LibraryContextValue = {
    data,
    theme,
    toggleTheme,
    alerts,
    activeAlerts,
    toast,
    notify,
    clearToast,
    addBook,
    updateBook,
    deleteBook,
    findBookByCode,
    addMember,
    updateMember,
    deleteMember,
    findMemberByCode,
    borrowBook,
    returnBook,
    returnBookByCode,
    requestReturnLoan,
    pendingReturnLoanId,
    confirmPendingReturn,
    cancelPendingReturn,
    toggleFinePaid,
    renewLoan,
    deleteLoan,
    waPreview,
    openWhatsAppPreview,
    closeWhatsAppPreview,
    sendWhatsAppDirect,
    markWaSent,
    notificationStatus,
    notificationPlatform,
    dismissAlert,
    restoreDismissedAlerts,
    requestBrowserNotification,
    disableNotifications,
    sendTestNotification,
    updateSettings,
    importBooks,
    importMembers,
    importBackup,
    resetToSampleData,
    clearAllData,
  };

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibraryStore(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibraryStore harus digunakan di dalam LibraryProvider');
  return ctx;
}
