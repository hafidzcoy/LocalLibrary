import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Camera,
  CheckCircle2,
  MessageCircle,
  RotateCcw,
  ScanLine,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { CameraScanner } from '../components/CameraScanner';
import { useLibraryStore } from '../hooks/useLibraryStore';
import type { Book, Member } from '../types/library';
import { addDaysISO, daysUntilDue, formatDateID, formatRupiah, todayISO } from '../utils/dateUtils';
import { playScanBeep } from '../utils/sound';

interface ScanViewProps {
  initialMode?: 'pinjam' | 'kembali';
}

interface SessionEvent {
  id: string;
  time: string;
  text: string;
  tone: 'success' | 'warning' | 'error';
}

export function ScanView({ initialMode = 'pinjam' }: ScanViewProps) {
  const {
    data,
    findBookByCode,
    findMemberByCode,
    borrowBook,
    requestReturnLoan,
    sendWhatsAppDirect,
  } = useLibraryStore();

  const [mode, setMode] = useState<'pinjam' | 'kembali'>(initialMode);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');

  // Borrow state
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [dueDate, setDueDate] = useState(() => addDaysISO(todayISO(), data.settings.defaultLoanDays));
  const [notes, setNotes] = useState('');

  // Manual search helpers
  const [memberQuery, setMemberQuery] = useState('');
  const [bookQuery, setBookQuery] = useState('');

  // Last feedback & session log
  const [feedback, setFeedback] = useState<{ text: string; tone: 'success' | 'warning' | 'error' } | null>(null);
  const [history, setHistory] = useState<SessionEvent[]>([]);

  const pushHistory = (text: string, tone: 'success' | 'warning' | 'error') => {
    const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    setHistory((prev) => [{ id: `${Date.now()}-${Math.random()}`, time, text, tone }, ...prev].slice(0, 8));
    setFeedback({ text, tone });
    if (data.settings.soundEnabled) playScanBeep(tone);
  };

  const handleScannedCode = (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;

    if (mode === 'kembali') {
      const book = findBookByCode(code);
      if (!book) {
        pushHistory(`Kode "${code}" tidak dikenali sebagai buku di katalog.`, 'error');
        return;
      }
      const activeLoan = data.loans.find((l) => l.bookId === book.id && l.status === 'dipinjam');
      if (!activeLoan) {
        pushHistory(`Tidak ada pinjaman aktif untuk "${book.title}".`, 'warning');
        return;
      }
      requestReturnLoan(activeLoan.id, (res, lateDays) => {
        if (res.ok) {
          pushHistory(res.message, lateDays > 0 ? 'warning' : 'success');
        } else {
          pushHistory(res.message, 'warning');
        }
      });
      return;
    }

    // Borrow mode: auto-detect whether code is a Member ID or Book Barcode/ISBN
    const member = findMemberByCode(code);
    if (member) {
      setSelectedMember(member);
      pushHistory(`Anggota dipilih: ${member.name} (${member.memberCode}).`, 'success');
      return;
    }

    const book = findBookByCode(code);
    if (book) {
      setSelectedBook(book);
      if (book.availableCopies <= 0) {
        pushHistory(`Buku "${book.title}" ditemukan, tetapi stok tersedia sedang kosong.`, 'warning');
      } else {
        pushHistory(`Buku dipilih: ${book.title} (${book.code}).`, 'success');
      }
      return;
    }

    pushHistory(`Kode "${code}" tidak ditemukan di data anggota maupun katalog buku.`, 'error');
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleScannedCode(manualCode);
    setManualCode('');
  };

  const handleConfirmBorrow = () => {
    if (!selectedMember || !selectedBook) return;
    const res = borrowBook(selectedBook.id, selectedMember.id, dueDate, notes);
    if (res.ok) {
      pushHistory(`Pinjam dicatat: "${selectedBook.title}" oleh ${selectedMember.name}.`, 'success');
      setSelectedBook(null);
      setNotes('');
    } else {
      pushHistory(res.message, 'error');
    }
  };

  const memberActiveLoans = useMemo(() => {
    if (!selectedMember) return [];
    return data.loans.filter((l) => l.memberId === selectedMember.id && l.status === 'dipinjam');
  }, [selectedMember, data.loans]);

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return data.members.slice(0, 5);
    return data.members.filter(
      (m) => m.name.toLowerCase().includes(q) || m.memberCode.toLowerCase().includes(q) || m.group.toLowerCase().includes(q)
    );
  }, [data.members, memberQuery]);

  const filteredBooks = useMemo(() => {
    const q = bookQuery.trim().toLowerCase();
    if (!q) return data.books.slice(0, 5);
    return data.books.filter(
      (b) => b.title.toLowerCase().includes(q) || b.code.toLowerCase().includes(q) || b.isbn.toLowerCase().includes(q)
    );
  }, [data.books, bookQuery]);

  const activeReturnLoans = useMemo(() => {
    const bookMap = new Map(data.books.map((b) => [b.id, b]));
    const memberMap = new Map(data.members.map((m) => [m.id, m]));
    return data.loans
      .filter((l) => l.status === 'dipinjam')
      .map((loan) => ({ loan, book: bookMap.get(loan.bookId), member: memberMap.get(loan.memberId) }))
      .sort((a, b) => a.loan.dueDate.localeCompare(b.loan.dueDate));
  }, [data.loans, data.books, data.members]);

  return (
    <div className="space-y-5 pb-8">
      {/* Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-[#E8EEEC] dark:bg-[#1A2422] self-start">
          <button
            type="button"
            onClick={() => {
              setMode('pinjam');
              setFeedback(null);
            }}
            className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
              mode === 'pinjam'
                ? 'bg-white dark:bg-[#2E6B62] text-[#1A2623] dark:text-white shadow-xs'
                : 'text-[#52645F] dark:text-[#96AAA4] hover:text-[#1A2623] dark:hover:text-[#E7EFEC]'
            }`}
          >
            Pinjam Buku
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('kembali');
              setFeedback(null);
            }}
            className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
              mode === 'kembali'
                ? 'bg-white dark:bg-[#2E6B62] text-[#1A2623] dark:text-white shadow-xs'
                : 'text-[#52645F] dark:text-[#96AAA4] hover:text-[#1A2623] dark:hover:text-[#E7EFEC]'
            }`}
          >
            Kembalikan Buku
          </button>
        </div>

        <button
          type="button"
          onClick={() => setCameraOpen((v) => !v)}
          className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            cameraOpen
              ? 'bg-[#1A2623] text-white dark:bg-[#E7EFEC] dark:text-[#121A18]'
              : 'bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] hover:bg-[#24554E] dark:hover:bg-[#74C1B4]'
          }`}
        >
          <Camera className="h-4 w-4" />
          {cameraOpen ? 'Tutup Kamera' : 'Buka Scanner Kamera'}
        </button>
      </div>

      {/* Camera Scanner Box */}
      {cameraOpen && (
        <CameraScanner
          active={cameraOpen}
          onScan={handleScannedCode}
          onClose={() => setCameraOpen(false)}
          hintText={
            mode === 'pinjam'
              ? 'Pindai kartu anggota (ANG-...) atau barcode/QR buku (BK-...)'
              : 'Pindai barcode atau QR code buku untuk pengembalian'
          }
        />
      )}

      {/* Manual / USB Barcode Scanner Input */}
      <form
        onSubmit={handleManualSubmit}
        className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-4 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <ScanLine className="h-4 w-4 text-[#52645F] dark:text-[#96AAA4] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder={
              mode === 'pinjam'
                ? 'Ketik / scan barcode anggota atau buku (contoh: ANG-2026-001, BK-0001)'
                : 'Ketik / scan barcode atau ISBN buku untuk dikembalikan'
            }
            className="w-full min-h-[44px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] pl-10 pr-4 text-sm font-mono text-[#1A2623] dark:text-[#E7EFEC] placeholder:font-sans placeholder:text-[#879893] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/30 dark:focus:ring-[#5EB0A2]/30"
          />
        </div>
        <button
          type="submit"
          className="min-h-[44px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-5 text-sm font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] whitespace-nowrap transition-colors"
        >
          Proses Kode
        </button>
      </form>

      {/* Live Scan Feedback */}
      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 flex items-center gap-3 text-sm ${
            feedback.tone === 'success'
              ? 'bg-[#EBF4F2] dark:bg-[#172B27] border-[#C5DBD7] dark:border-[#2C524B] text-[#1D433E] dark:text-[#9CD3CA]'
              : feedback.tone === 'warning'
                ? 'bg-[#FDF6EA] dark:bg-[#262015] border-[#EBD8B7] dark:border-[#4A3B22] text-[#7D4D12] dark:text-[#E8BC76]'
                : 'bg-[#FCEFEE] dark:bg-[#2B1A19] border-[#ECC8C5] dark:border-[#522D2B] text-[#8E3530] dark:text-[#E79590]'
          }`}
        >
          {feedback.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="h-7 w-7 rounded-lg flex items-center justify-center opacity-70 hover:opacity-100"
            aria-label="Tutup pesan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Content Area by Mode */}
      {mode === 'pinjam' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Step 1: Select Member */}
          <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                1. Pilih Anggota
              </h2>
              {selectedMember && (
                <button
                  type="button"
                  onClick={() => setSelectedMember(null)}
                  className="text-xs text-[#52645F] dark:text-[#96AAA4] hover:text-[#1A2623] dark:hover:text-[#E7EFEC]"
                >
                  Ganti
                </button>
              )}
            </div>

            {selectedMember ? (
              <div className="rounded-xl bg-[#F2F7F6] dark:bg-[#192825] border border-[#C5DBD7] dark:border-[#2A443E] p-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] flex items-center justify-center shrink-0">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC] truncate">
                      {selectedMember.name}
                    </p>
                    <p className="text-xs font-mono text-[#2E6B62] dark:text-[#74C1B4]">
                      {selectedMember.memberCode}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#52645F] dark:text-[#96AAA4] tabular-nums">
                  {selectedMember.group} · Pinjaman aktif: {memberActiveLoans.length} / {data.settings.maxBooksPerMember}
                </p>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="h-4 w-4 text-[#879893] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={memberQuery}
                    onChange={(e) => setMemberQuery(e.target.value)}
                    placeholder="Cari nama atau ID anggota..."
                    className="w-full min-h-[40px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] pl-9 pr-3 text-xs text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
                <ul className="divide-y divide-[#EDF1EF] dark:divide-[#263330] max-h-60 overflow-y-auto">
                  {filteredMembers.map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedMember(m)}
                        className="w-full py-2.5 px-1 text-left flex items-center justify-between gap-2 hover:bg-[#F5F7F6] dark:hover:bg-[#1A2422] rounded-lg transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC] truncate">{m.name}</p>
                          <p className="text-xs text-[#52645F] dark:text-[#96AAA4] font-mono">{m.memberCode}</p>
                        </div>
                        <span className="text-xs text-[#2E6B62] dark:text-[#5EB0A2] shrink-0">Pilih</span>
                      </button>
                    </li>
                  ))}
                  {filteredMembers.length === 0 && (
                    <li className="py-6 text-center text-xs text-[#879893]">Anggota tidak ditemukan.</li>
                  )}
                </ul>
              </>
            )}
          </section>

          {/* Step 2: Select Book */}
          <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                2. Pilih Buku
              </h2>
              {selectedBook && (
                <button
                  type="button"
                  onClick={() => setSelectedBook(null)}
                  className="text-xs text-[#52645F] dark:text-[#96AAA4] hover:text-[#1A2623] dark:hover:text-[#E7EFEC]"
                >
                  Ganti
                </button>
              )}
            </div>

            {selectedBook ? (
              <div className="rounded-xl bg-[#F2F7F6] dark:bg-[#192825] border border-[#C5DBD7] dark:border-[#2A443E] p-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] flex items-center justify-center shrink-0">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC] truncate">
                      {selectedBook.title}
                    </p>
                    <p className="text-xs font-mono text-[#2E6B62] dark:text-[#74C1B4]">
                      {selectedBook.code}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#52645F] dark:text-[#96AAA4] tabular-nums">
                  {selectedBook.author} · Tersedia {selectedBook.availableCopies}/{selectedBook.totalCopies} eksemplar
                </p>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="h-4 w-4 text-[#879893] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={bookQuery}
                    onChange={(e) => setBookQuery(e.target.value)}
                    placeholder="Cari judul, kode, atau ISBN..."
                    className="w-full min-h-[40px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] pl-9 pr-3 text-xs text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
                <ul className="divide-y divide-[#EDF1EF] dark:divide-[#263330] max-h-60 overflow-y-auto">
                  {filteredBooks.map((b) => (
                    <li key={b.id}>
                      <button
                        type="button"
                        disabled={b.availableCopies <= 0}
                        onClick={() => setSelectedBook(b)}
                        className="w-full py-2.5 px-1 text-left flex items-center justify-between gap-2 hover:bg-[#F5F7F6] dark:hover:bg-[#1A2422] rounded-lg transition-colors disabled:opacity-45"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC] truncate">{b.title}</p>
                          <p className="text-xs text-[#52645F] dark:text-[#96AAA4] font-mono tabular-nums">
                            {b.code} · Sisa {b.availableCopies}
                          </p>
                        </div>
                        <span className="text-xs text-[#2E6B62] dark:text-[#5EB0A2] shrink-0">
                          {b.availableCopies > 0 ? 'Pilih' : 'Habis'}
                        </span>
                      </button>
                    </li>
                  ))}
                  {filteredBooks.length === 0 && (
                    <li className="py-6 text-center text-xs text-[#879893]">Buku tidak ditemukan.</li>
                  )}
                </ul>
              </>
            )}
          </section>

          {/* Step 3: Confirm Borrow */}
          <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                3. Konfirmasi Pinjaman
              </h2>

              <div>
                <label className="block text-xs text-[#52645F] dark:text-[#96AAA4] mb-1.5">
                  Tanggal Tenggat Pengembalian
                </label>
                <input
                  type="date"
                  value={dueDate}
                  min={todayISO()}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                />
              </div>

              <div>
                <label className="block text-xs text-[#52645F] dark:text-[#96AAA4] mb-1.5">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Kondisi sampul baik"
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] placeholder:text-[#879893] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={!selectedMember || !selectedBook || selectedBook.availableCopies <= 0}
              onClick={handleConfirmBorrow}
              className="w-full min-h-[46px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] text-sm font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Simpan Peminjaman
            </button>
          </section>
        </div>
      ) : (
        /* Return Mode List */
        <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EDF1EF] dark:border-[#263330]">
            <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Daftar Pinjaman Aktif ({activeReturnLoans.length})
            </h2>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
              Pindai barcode buku di atas atau klik tombol Kembalikan pada daftar di bawah
            </p>
          </div>
          {activeReturnLoans.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-[#52645F] dark:text-[#96AAA4]">
              Semua buku telah dikembalikan.
            </div>
          ) : (
            <ul className="divide-y divide-[#EDF1EF] dark:divide-[#263330]">
              {activeReturnLoans.map(({ loan, book, member }) => {
                const diff = daysUntilDue(loan.dueDate);
                const lateDays = diff < 0 ? Math.abs(diff) : 0;
                const fine = lateDays * data.settings.finePerDay;
                return (
                  <li
                    key={loan.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC] truncate">
                        {book?.title ?? 'Buku'}
                      </p>
                      <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
                        {member?.name ?? 'Anggota'} · <span className="font-mono">{book?.code}</span> · Batas {formatDateID(loan.dueDate)}
                      </p>
                      {lateDays > 0 && (
                        <p className="text-xs font-medium text-[#A6423D] dark:text-[#DF7872] mt-0.5 tabular-nums">
                          Terlambat {lateDays} hari
                          {fine > 0 ? ` · Estimasi denda ${formatRupiah(fine)}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => sendWhatsAppDirect(loan.id)}
                        title="Kirim pengingat WhatsApp"
                        aria-label={`Kirim WhatsApp ke ${member?.name ?? 'anggota'}`}
                        className="h-[40px] w-[40px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] text-[#2E6B62] dark:text-[#5EB0A2] hover:bg-[#EBF4F2] dark:hover:bg-[#192825] inline-flex items-center justify-center transition-colors"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          requestReturnLoan(loan.id, (res, lateDays) => {
                            if (res.ok) pushHistory(res.message, lateDays > 0 ? 'warning' : 'success');
                          })
                        }
                        className="min-h-[40px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-4 text-xs font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Kembalikan
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Session Activity Log */}
      {history.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5">
          <h3 className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
            Aktivitas Sesi Ini
          </h3>
          <ul className="mt-3 divide-y divide-[#EDF1EF] dark:divide-[#263330]">
            {history.map((item) => (
              <li key={item.id} className="py-2 flex items-start justify-between gap-3 text-xs">
                <span
                  className={
                    item.tone === 'error'
                      ? 'text-[#A6423D] dark:text-[#DF7872]'
                      : item.tone === 'warning'
                        ? 'text-[#9A6017] dark:text-[#E0A44B]'
                        : 'text-[#1A2623] dark:text-[#CFE0DC]'
                  }
                >
                  {item.text}
                </span>
                <span className="font-mono text-[#879893] shrink-0 tabular-nums">{item.time}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
