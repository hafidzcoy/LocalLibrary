import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  BookOpen,
  CalendarClock,
  MessageCircle,
  RotateCcw,
  ScanLine,
  UserPlus,
} from 'lucide-react';
import { useLibraryStore } from '../hooks/useLibraryStore';
import type { TabId } from '../types/library';
import { formatDateID, formatMonthYearID, formatRupiah, isInMonth, todayISO } from '../utils/dateUtils';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface DashboardViewProps {
  onNavigate: (tab: TabId) => void;
  onOpenScanMode: (mode: 'pinjam' | 'kembali') => void;
  onOpenNotifications: () => void;
}

export function DashboardView({ onNavigate, onOpenScanMode, onOpenNotifications }: DashboardViewProps) {
  const { data, alerts, requestReturnLoan, renewLoan, sendWhatsAppDirect } = useLibraryStore();
  const today = todayISO();

  const now = new Date();
  const totalCopies = data.books.reduce((acc, b) => acc + b.totalCopies, 0);
  const availableCopies = data.books.reduce((acc, b) => acc + b.availableCopies, 0);
  const activeLoans = data.loans.filter((l) => l.status === 'dipinjam');
  const overdueCount = alerts.filter((a) => a.severity === 'overdue').length;
  const dueTodayCount = alerts.filter((a) => a.severity === 'due_today').length;
  const thisMonthLoans = data.loans.filter((l) => isInMonth(l.borrowedAt, now.getFullYear(), now.getMonth())).length;

  const bookMap = new Map(data.books.map((b) => [b.id, b]));
  const memberMap = new Map(data.members.map((m) => [m.id, m]));

  const recentLoans = [...activeLoans]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 6);

  return (
    <div className="space-y-6 pb-8">
      {/* Serene Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#DFE5E2] dark:border-[#263330] min-h-[188px] sm:min-h-[210px] flex items-end bg-[#1D3531]">
        <img
          src="/src/assets/images/calm_library_hero_1798585207777.jpg"
          alt="Ruang baca perpustakaan yang tenang"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F211E]/90 via-[#142B27]/55 to-[#142B27]/15" />

        <div className="relative z-10 w-full p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#CFE3DF]">
              {data.settings.libraryName} · {formatMonthYearID(now.getFullYear(), now.getMonth())}
            </p>
            <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight text-balance">
              {data.settings.tagline || 'Kelola sirkulasi buku dengan tenang dan rapi'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenScanMode('pinjam')}
              className="min-h-[44px] rounded-xl bg-white text-[#1A2623] px-4 py-2.5 text-sm font-semibold hover:bg-[#EDF1EF] flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <ScanLine className="h-4 w-4 text-[#2E6B62]" />
              Pindai Pinjam
            </button>
            <button
              type="button"
              onClick={() => onOpenScanMode('kembali')}
              className="min-h-[44px] rounded-xl bg-white/15 text-white border border-white/25 backdrop-blur-sm px-4 py-2.5 text-sm font-medium hover:bg-white/25 flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
              Kembalikan
            </button>
            <PWAInstallButton compact />
          </div>
        </div>
      </section>

      {/* Overdue / Due-Today Calm Alert Strip */}
      {(overdueCount > 0 || dueTodayCount > 0) && (
        <section className="rounded-2xl bg-[#FDF6EA] dark:bg-[#231E15] border border-[#EBD8B7] dark:border-[#4A3B22] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#A6423D]/10 dark:bg-[#DF7872]/15 text-[#A6423D] dark:text-[#DF7872] flex items-center justify-center shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#1A2623] dark:text-[#F4E7D1]">
                Perlu tindak lanjut pengembalian
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#5C492B] dark:text-[#D5B98A]">
                {overdueCount > 0 ? `${overdueCount} buku terlambat dikembalikan` : ''}
                {overdueCount > 0 && dueTodayCount > 0 ? ' dan ' : ''}
                {dueTodayCount > 0 ? `${dueTodayCount} buku mencapai tenggat hari ini` : ''}
                . Hubungi anggota atau catat pengembaliannya.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenNotifications}
            className="min-h-[42px] rounded-xl bg-[#1A2623] text-white dark:bg-[#E7EFEC] dark:text-[#121A18] px-4 text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 transition-opacity"
          >
            Lihat Pengingat ({alerts.length})
          </button>
        </section>
      )}

      {/* 4 Clean KPI Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-4 sm:p-5">
          <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Total Koleksi</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#1A2623] dark:text-[#E7EFEC] tabular-nums">
            {totalCopies}
          </p>
          <p className="mt-1 text-xs text-[#52645F] dark:text-[#96AAA4] tabular-nums">
            {data.books.length} judul · {availableCopies} tersedia
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-4 sm:p-5">
          <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Sedang Dipinjam</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#1A2623] dark:text-[#E7EFEC] tabular-nums">
            {activeLoans.length}
          </p>
          <p className="mt-1 text-xs text-[#52645F] dark:text-[#96AAA4] tabular-nums">
            {overdueCount > 0 ? `${overdueCount} melewati tenggat` : 'Semua tepat waktu'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-4 sm:p-5">
          <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Peminjaman Bulan Ini</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#2E6B62] dark:text-[#5EB0A2] tabular-nums">
            {thisMonthLoans}
          </p>
          <p className="mt-1 text-xs text-[#52645F] dark:text-[#96AAA4]">
            {formatMonthYearID(now.getFullYear(), now.getMonth())}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-4 sm:p-5">
          <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Anggota Terdaftar</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#1A2623] dark:text-[#E7EFEC] tabular-nums">
            {data.members.length}
          </p>
          <p className="mt-1 text-xs text-[#52645F] dark:text-[#96AAA4] tabular-nums">
            {data.members.filter((m) => m.active).length} aktif
          </p>
        </div>
      </section>

      {/* Main 2-Column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Active loans nearing due date */}
        <section className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EDF1EF] dark:border-[#263330] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                Pinjaman Aktif Terdekat
              </h2>
              <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
                Diurutkan berdasarkan tenggat pengembalian paling dekat
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="text-xs font-medium text-[#2E6B62] dark:text-[#5EB0A2] hover:underline underline-offset-4 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Semua <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentLoans.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <BookOpen className="h-8 w-8 mx-auto text-[#96AAA4]" />
              <p className="mt-3 text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC]">
                Belum ada peminjaman aktif
              </p>
              <p className="mt-1 text-xs text-[#52645F] dark:text-[#96AAA4]">
                Pindai kartu anggota dan barcode buku untuk mencatat peminjaman baru.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EDF1EF] dark:divide-[#263330]">
              {recentLoans.map((loan) => {
                const book = bookMap.get(loan.bookId);
                const member = memberMap.get(loan.memberId);
                const alert = alerts.find((a) => a.loan.id === loan.id);
                const isOverdue = alert?.severity === 'overdue';
                const isToday = alert?.severity === 'due_today';
                const isSoon = alert?.severity === 'due_soon';

                const statusLabel = isOverdue
                  ? `Terlambat ${Math.abs(alert.daysDiff)} hr`
                  : isToday
                    ? 'Tenggat hari ini'
                    : isSoon
                      ? alert.daysDiff === 1
                        ? 'H-1 · Besok'
                        : `${alert.daysDiff} hr lagi`
                      : `Batas ${formatDateID(loan.dueDate)}`;
                const waKind = isOverdue ? 'overdue' : isToday ? 'due_today' : 'h_minus_1';
                const sentToday = loan.lastWaSentAt === today;

                return (
                  <li
                    key={loan.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F9FBFA] dark:hover:bg-[#192321] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC] truncate">
                        {book?.title ?? 'Buku dihapus'}
                      </p>
                      <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5 truncate tabular-nums">
                        {member?.name ?? 'Anggota'} · <span className="font-mono">{book?.code ?? '-'}</span>
                        {isOverdue && alert.estimatedFine > 0 ? (
                          <span className="text-[#A6423D] dark:text-[#DF7872]"> · Denda {formatRupiah(alert.estimatedFine)}</span>
                        ) : null}
                        {sentToday ? <span className="text-[#2E6B62] dark:text-[#5EB0A2]"> · WA dikirim</span> : null}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <span
                        className={`text-xs font-medium tabular-nums whitespace-nowrap ${
                          isOverdue
                            ? 'text-[#A6423D] dark:text-[#DF7872]'
                            : isToday
                              ? 'text-[#9A6017] dark:text-[#E0A44B]'
                              : isSoon
                                ? 'text-[#2E6B62] dark:text-[#5EB0A2]'
                                : 'text-[#52645F] dark:text-[#96AAA4]'
                        }`}
                      >
                        {statusLabel}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => sendWhatsAppDirect(loan.id, waKind)}
                          title="Kirim pengingat WhatsApp"
                          aria-label={`Kirim pengingat WhatsApp ke ${member?.name ?? 'anggota'}`}
                          className="h-9 w-9 rounded-lg border border-[#DFE5E2] dark:border-[#263330] text-[#2E6B62] dark:text-[#5EB0A2] hover:bg-[#EBF4F2] dark:hover:bg-[#192825] flex items-center justify-center transition-colors"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => renewLoan(loan.id)}
                          title="Perpanjang masa pinjam"
                          aria-label="Perpanjang masa pinjam"
                          className="h-9 w-9 rounded-lg border border-[#DFE5E2] dark:border-[#263330] text-[#52645F] dark:text-[#96AAA4] hover:text-[#1A2623] dark:hover:text-[#E7EFEC] hover:bg-[#EDF1EF] dark:hover:bg-[#263330] flex items-center justify-center transition-colors"
                        >
                          <CalendarClock className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => requestReturnLoan(loan.id)}
                          className="min-h-[36px] rounded-lg bg-[#E3EEEC] dark:bg-[#1D322E] text-[#1F4F48] dark:text-[#84CBC0] px-3 text-xs font-semibold hover:bg-[#D2E4E1] dark:hover:bg-[#26423D] whitespace-nowrap transition-colors"
                        >
                          Kembali
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Quick Actions Panel */}
        <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Pintasan Cepat
            </h2>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
              Aksi harian petugas perpustakaan
            </p>

            <div className="mt-4 divide-y divide-[#EDF1EF] dark:divide-[#263330]">
              <button
                type="button"
                onClick={() => onOpenScanMode('pinjam')}
                className="w-full py-3 flex items-center justify-between gap-3 text-left group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-[#E3EEEC] dark:bg-[#1A2E2B] text-[#2E6B62] dark:text-[#5EB0A2] flex items-center justify-center shrink-0">
                    <ScanLine className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC]">Catat Peminjaman</p>
                    <p className="text-xs text-[#52645F] dark:text-[#96AAA4] truncate">Scan kartu & barcode buku</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#96AAA4] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('buku')}
                className="w-full py-3 flex items-center justify-between gap-3 text-left group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-[#EDF1EF] dark:bg-[#1D2725] text-[#1A2623] dark:text-[#CFE0DC] flex items-center justify-center shrink-0">
                    <BookMarked className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC]">Katalog & Label Buku</p>
                    <p className="text-xs text-[#52645F] dark:text-[#96AAA4] truncate">Tambah buku & cetak barcode</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#96AAA4] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('anggota')}
                className="w-full py-3 flex items-center justify-between gap-3 text-left group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-[#EDF1EF] dark:bg-[#1D2725] text-[#1A2623] dark:text-[#CFE0DC] flex items-center justify-center shrink-0">
                    <UserPlus className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC]">Anggota & Cetak Kartu</p>
                    <p className="text-xs text-[#52645F] dark:text-[#96AAA4] truncate">ID unik & barcode anggota</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#96AAA4] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#F5F7F6] dark:bg-[#1A2321] p-3.5 text-xs text-[#52645F] dark:text-[#96AAA4] leading-relaxed">
            Data tersimpan langsung di perangkat Anda. Gunakan menu <button type="button" onClick={() => onNavigate('pengaturan')} className="font-medium text-[#2E6B62] dark:text-[#5EB0A2] underline underline-offset-2">Pengaturan</button> untuk ekspor cadangan berkala.
          </div>
        </section>
      </div>
    </div>
  );
}
