import React, { useMemo, useState } from 'react';
import { addMonths, subMonths } from 'date-fns';
import { Check, ChevronLeft, ChevronRight, Download, MessageCircle, Printer, RotateCcw } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useLibraryStore } from '../hooks/useLibraryStore';
import {
  daysUntilDue,
  formatDateID,
  formatMonthYearID,
  formatRupiah,
  formatShortMonthID,
  isInMonth,
  wasReturnedLate,
} from '../utils/dateUtils';
import { downloadTextFile } from '../utils/storage';
import { getLoanFineInfo } from '../utils/whatsapp';

export function ReportsView() {
  const { data, theme, requestReturnLoan, toggleFinePaid, sendWhatsAppDirect, notify } = useLibraryStore();

  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [statusFilter, setStatusFilter] = useState<'semua' | 'dipinjam' | 'dikembalikan' | 'terlambat' | 'denda'>('semua');

  const selectedYear = cursorDate.getFullYear();
  const selectedMonth = cursorDate.getMonth();

  const bookMap = useMemo(() => new Map(data.books.map((b) => [b.id, b])), [data.books]);
  const memberMap = useMemo(() => new Map(data.members.map((m) => [m.id, m])), [data.members]);

  const monthlyLoans = useMemo(() => {
    return data.loans
      .filter((l) => isInMonth(l.borrowedAt, selectedYear, selectedMonth))
      .sort((a, b) => b.borrowedAt.localeCompare(a.borrowedAt));
  }, [data.loans, selectedYear, selectedMonth]);

  const stats = useMemo(() => {
    const total = monthlyLoans.length;
    const returned = monthlyLoans.filter((l) => l.status === 'dikembalikan').length;
    const active = monthlyLoans.filter((l) => l.status === 'dipinjam').length;
    const lateReturns = monthlyLoans.filter((l) => l.status === 'dikembalikan' && wasReturnedLate(l.dueDate, l.returnedAt) > 0).length;
    const activeOverdue = monthlyLoans.filter((l) => l.status === 'dipinjam' && daysUntilDue(l.dueDate) < 0).length;

    let totalFine = 0;
    let paidFine = 0;
    let unpaidFine = 0;
    let fineCount = 0;

    for (const loan of monthlyLoans) {
      const info = getLoanFineInfo(loan, data.settings.finePerDay);
      if (!info.hasFine) continue;
      fineCount += 1;
      totalFine += info.fineAmount;
      if (loan.status === 'dikembalikan' && info.finePaid) {
        paidFine += info.fineAmount;
      } else {
        unpaidFine += info.fineAmount;
      }
    }

    return { total, returned, active, lateTotal: lateReturns + activeOverdue, totalFine, paidFine, unpaidFine, fineCount };
  }, [monthlyLoans, data.settings.finePerDay]);

  // 6-month trend ending at selected month
  const trendData = useMemo(() => {
    const points = [];
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(new Date(selectedYear, selectedMonth, 1), i);
      const y = d.getFullYear();
      const m = d.getMonth();
      const loansInM = data.loans.filter((l) => isInMonth(l.borrowedAt, y, m));
      points.push({
        label: formatShortMonthID(y, m),
        Peminjaman: loansInM.length,
        Dikembalikan: loansInM.filter((l) => l.status === 'dikembalikan').length,
      });
    }
    return points;
  }, [data.loans, selectedYear, selectedMonth]);

  const topBooks = useMemo(() => {
    const count = new Map<string, number>();
    for (const l of monthlyLoans) {
      count.set(l.bookId, (count.get(l.bookId) ?? 0) + 1);
    }
    return Array.from(count.entries())
      .map(([bookId, total]) => ({ book: bookMap.get(bookId), total }))
      .filter((x) => Boolean(x.book))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [monthlyLoans, bookMap]);

  const filteredTransactions = useMemo(() => {
    return monthlyLoans.filter((l) => {
      if (statusFilter === 'dipinjam') return l.status === 'dipinjam';
      if (statusFilter === 'dikembalikan') return l.status === 'dikembalikan';
      if (statusFilter === 'terlambat') {
        if (l.status === 'dipinjam') return daysUntilDue(l.dueDate) < 0;
        return wasReturnedLate(l.dueDate, l.returnedAt) > 0;
      }
      if (statusFilter === 'denda') {
        return getLoanFineInfo(l, data.settings.finePerDay).hasFine;
      }
      return true;
    });
  }, [monthlyLoans, statusFilter, data.settings.finePerDay]);

  const handleExportCSV = async () => {
    const headers = [
      'Tanggal Pinjam',
      'Tenggat',
      'Tanggal Kembali',
      'Kode Buku',
      'Judul Buku',
      'ID Anggota',
      'Nama Anggota',
      'Status',
      'Keterlambatan (hari)',
      'Denda (Rp)',
      'Status Denda',
    ];
    const rows = monthlyLoans.map((l) => {
      const book = bookMap.get(l.bookId);
      const member = memberMap.get(l.memberId);
      const fineInfo = getLoanFineInfo(l, data.settings.finePerDay);
      const fineStatusLabel = !fineInfo.hasFine
        ? '-'
        : l.status === 'dipinjam'
          ? 'Berjalan'
          : fineInfo.finePaid
            ? 'Lunas'
            : 'Belum Lunas';

      return [
        l.borrowedAt,
        l.dueDate,
        l.returnedAt ?? '',
        book?.code ?? '',
        `"${(book?.title ?? '').replace(/"/g, '""')}"`,
        member?.memberCode ?? '',
        `"${(member?.name ?? '').replace(/"/g, '""')}"`,
        l.status === 'dikembalikan' ? 'Dikembalikan' : 'Dipinjam',
        String(fineInfo.lateDays),
        String(fineInfo.fineAmount),
        fineStatusLabel,
      ].join(',');
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const filename = `laporan-peminjaman-${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}.csv`;
    const ok = await downloadTextFile(filename, csv, 'text/csv;charset=utf-8;');
    if (ok) {
      notify('Laporan CSV berhasil diekspor.');
    } else {
      notify('Gagal menyimpan laporan CSV.', 'error');
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Header Month Switcher & Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-1 self-start">
          <button
            type="button"
            onClick={() => setCursorDate((d) => subMonths(d, 1))}
            aria-label="Bulan sebelumnya"
            className="h-9 w-9 rounded-lg flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-3 text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC] min-w-[140px] text-center whitespace-nowrap">
            {formatMonthYearID(selectedYear, selectedMonth)}
          </span>
          <button
            type="button"
            onClick={() => setCursorDate((d) => addMonths(d, 1))}
            aria-label="Bulan berikutnya"
            className="h-9 w-9 rounded-lg flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={monthlyLoans.length === 0}
            className="min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-white dark:bg-[#151D1B] text-[#1A2623] dark:text-[#E7EFEC] px-4 text-xs font-semibold hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center gap-2 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-4 text-xs font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak Laporan
          </button>
        </div>
      </div>

      {/* Print-only Letterhead */}
      <div className="print-only border-b border-gray-300 pb-3 mb-4">
        <h1 className="text-xl font-bold">{data.settings.libraryName}</h1>
        <p className="text-xs text-gray-600">{data.settings.address}</p>
        <p className="text-sm font-semibold mt-2">
          Laporan Peminjaman Bulanan — {formatMonthYearID(selectedYear, selectedMonth)}
        </p>
      </div>

      {/* Monthly KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-4 sm:p-5">
          <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Total Peminjaman</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#1A2623] dark:text-[#E7EFEC] tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-4 sm:p-5">
          <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Telah Dikembalikan</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#2E6B62] dark:text-[#5EB0A2] tabular-nums">
            {stats.returned}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-4 sm:p-5">
          <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Masih Dipinjam</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#1A2623] dark:text-[#E7EFEC] tabular-nums">
            {stats.active}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-4 sm:p-5">
          <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Riwayat Terlambat</p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#A6423D] dark:text-[#DF7872] tabular-nums">
            {stats.lateTotal}
          </p>
        </div>
      </div>

      {/* Ringkasan Denda Bulan Ini */}
      <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-3.5">
          <h2 className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
            Ringkasan Denda Bulan Ini
          </h2>
          <p className="text-xs text-[#52645F] dark:text-[#96AAA4] tabular-nums">
            Tarif aktif: {data.settings.finePerDay > 0 ? `${formatRupiah(data.settings.finePerDay)} / buku / hari` : 'Nonaktif'}
            {stats.fineCount > 0 ? ` · ${stats.fineCount} transaksi berdenda` : ''}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pt-3 border-t border-[#EDF1EF] dark:border-[#263330]">
          <div>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Total Denda</p>
            <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-[#1A2623] dark:text-[#E7EFEC] tabular-nums">
              {formatRupiah(stats.totalFine)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Sudah Lunas</p>
            <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-[#2E6B62] dark:text-[#5EB0A2] tabular-nums">
              {formatRupiah(stats.paidFine)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Belum Lunas / Berjalan</p>
            <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-[#A6423D] dark:text-[#DF7872] tabular-nums">
              {formatRupiah(stats.unpaidFine)}
            </p>
          </div>
        </div>
      </section>

      {/* Chart + Top Books */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Tren Sirkulasi 6 Bulan Terakhir
            </h2>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
              Perbandingan jumlah buku dipinjam dan dikembalikan
            </p>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} barGap={6} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#263330' : '#E6ECE9'} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: theme === 'dark' ? '#96AAA4' : '#52645F', fontSize: 12 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: theme === 'dark' ? '#96AAA4' : '#52645F', fontSize: 12 }}
                />
                <Tooltip
                  cursor={{ fill: theme === 'dark' ? 'rgba(94,176,162,0.08)' : 'rgba(46,107,98,0.06)' }}
                  contentStyle={{
                    borderRadius: 12,
                    border: theme === 'dark' ? '1px solid #263330' : '1px solid #DFE5E2',
                    backgroundColor: theme === 'dark' ? '#151D1B' : '#FFFFFF',
                    color: theme === 'dark' ? '#E7EFEC' : '#1A2623',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="Peminjaman" fill={theme === 'dark' ? '#5EB0A2' : '#2E6B62'} radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="Dikembalikan" fill={theme === 'dark' ? '#36544F' : '#B8CEC9'} radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5">
          <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
            Buku Paling Diminati
          </h2>
          <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
            Berdasarkan {formatMonthYearID(selectedYear, selectedMonth)}
          </p>

          {topBooks.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#879893]">Belum ada peminjaman di bulan ini.</p>
          ) : (
            <ol className="mt-4 divide-y divide-[#EDF1EF] dark:divide-[#263330]">
              {topBooks.map(({ book, total }, idx) => (
                <li key={book!.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-[#879893] w-4 shrink-0 tabular-nums">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC] truncate">
                        {book!.title}
                      </p>
                      <p className="text-xs text-[#52645F] dark:text-[#96AAA4] truncate">{book!.author}</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#2E6B62] dark:text-[#5EB0A2] shrink-0 tabular-nums">
                    {total}×
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {/* Transaction Ledger */}
      <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EDF1EF] dark:border-[#263330] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Rincian Transaksi ({filteredTransactions.length})
            </h2>
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-[#E8EEEC] dark:bg-[#1A2422] self-start overflow-x-auto max-w-full no-print">
            {(
              [
                ['semua', 'Semua'],
                ['dipinjam', 'Dipinjam'],
                ['dikembalikan', 'Kembali'],
                ['terlambat', 'Terlambat'],
                ['denda', 'Denda'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  statusFilter === val
                    ? 'bg-white dark:bg-[#2E6B62] text-[#1A2623] dark:text-white shadow-xs'
                    : 'text-[#52645F] dark:text-[#96AAA4]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="py-12 px-5 text-center text-sm text-[#52645F] dark:text-[#96AAA4]">
            Tidak ada transaksi untuk filter dan bulan ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EDF1EF] dark:border-[#263330] text-xs font-medium text-[#52645F] dark:text-[#96AAA4]">
                  <th className="py-3 px-5 whitespace-nowrap">Buku</th>
                  <th className="py-3 px-4 whitespace-nowrap">Anggota</th>
                  <th className="py-3 px-4 whitespace-nowrap">Pinjam</th>
                  <th className="py-3 px-4 whitespace-nowrap">Tenggat</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">Denda</th>
                  <th className="py-3 px-5 text-right whitespace-nowrap no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EF] dark:divide-[#263330]">
                {filteredTransactions.map((loan) => {
                  const book = bookMap.get(loan.bookId);
                  const member = memberMap.get(loan.memberId);
                  const fineInfo = getLoanFineInfo(loan, data.settings.finePerDay);
                  const lateActive = loan.status === 'dipinjam' ? fineInfo.lateDays : 0;
                  const lateReturned = loan.status === 'dikembalikan' ? fineInfo.lateDays : 0;

                  let statusText = 'Dipinjam';
                  let statusClass = 'text-[#1A2623] dark:text-[#CFE0DC]';
                  if (loan.status === 'dikembalikan') {
                    statusText = lateReturned > 0 ? `Kembali (+${lateReturned} hr)` : 'Dikembalikan';
                    statusClass = lateReturned > 0 ? 'text-[#9A6017] dark:text-[#E0A44B]' : 'text-[#2E6B62] dark:text-[#5EB0A2]';
                  } else if (lateActive > 0) {
                    statusText = `Terlambat ${lateActive} hr`;
                    statusClass = 'text-[#A6423D] dark:text-[#DF7872] font-semibold';
                  }

                  return (
                    <tr key={loan.id} className="hover:bg-[#F9FBFA] dark:hover:bg-[#192321]">
                      <td className="py-3 px-5 min-w-[180px]">
                        <p className="font-medium text-[#1A2623] dark:text-[#E7EFEC] truncate max-w-[240px]">
                          {book?.title ?? 'Buku dihapus'}
                        </p>
                        <p className="text-xs font-mono text-[#879893]">{book?.code ?? '-'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="text-[#1A2623] dark:text-[#E7EFEC]">{member?.name ?? '-'}</p>
                        <p className="text-xs font-mono text-[#879893]">{member?.memberCode ?? '-'}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#52645F] dark:text-[#96AAA4] whitespace-nowrap tabular-nums">
                        {formatDateID(loan.borrowedAt)}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#52645F] dark:text-[#96AAA4] whitespace-nowrap tabular-nums">
                        {formatDateID(loan.dueDate)}
                      </td>
                      <td className={`py-3 px-4 text-xs whitespace-nowrap tabular-nums ${statusClass}`}>
                        {statusText}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap tabular-nums">
                        {!fineInfo.hasFine ? (
                          <span className="text-[#879893]">-</span>
                        ) : (
                          <div>
                            <p
                              className={`font-semibold ${
                                loan.status === 'dikembalikan' && fineInfo.finePaid
                                  ? 'text-[#2E6B62] dark:text-[#5EB0A2]'
                                  : 'text-[#A6423D] dark:text-[#DF7872]'
                              }`}
                            >
                              {formatRupiah(fineInfo.fineAmount)}
                            </p>
                            <p className="text-[11px] text-[#52645F] dark:text-[#96AAA4]">
                              {loan.status === 'dipinjam'
                                ? 'Berjalan'
                                : fineInfo.finePaid
                                  ? 'Lunas'
                                  : 'Belum Lunas'}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap no-print">
                        {loan.status === 'dipinjam' ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => sendWhatsAppDirect(loan.id)}
                              title="Kirim pengingat WhatsApp"
                              aria-label={`Kirim pengingat WhatsApp ke ${member?.name ?? 'anggota'}`}
                              className="h-8 w-8 rounded-lg border border-[#DFE5E2] dark:border-[#263330] text-[#2E6B62] dark:text-[#5EB0A2] hover:bg-[#EBF4F2] dark:hover:bg-[#192825] inline-flex items-center justify-center"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestReturnLoan(loan.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#E3EEEC] dark:bg-[#1D322E] text-[#1F4F48] dark:text-[#84CBC0] px-2.5 py-1.5 text-xs font-semibold hover:bg-[#D2E4E1] dark:hover:bg-[#26423D]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Kembali
                            </button>
                          </div>
                        ) : fineInfo.hasFine ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {!fineInfo.finePaid && (
                              <button
                                type="button"
                                onClick={() => sendWhatsAppDirect(loan.id, 'overdue')}
                                title="Kirim tagihan denda lewat WhatsApp"
                                aria-label={`Kirim tagihan WhatsApp ke ${member?.name ?? 'anggota'}`}
                                className="h-8 w-8 rounded-lg border border-[#DFE5E2] dark:border-[#263330] text-[#2E6B62] dark:text-[#5EB0A2] hover:bg-[#EBF4F2] dark:hover:bg-[#192825] inline-flex items-center justify-center"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleFinePaid(loan.id)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                                fineInfo.finePaid
                                  ? 'border border-[#DFE5E2] dark:border-[#2F3F3B] text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#263330]'
                                  : 'bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] hover:bg-[#24554E] dark:hover:bg-[#74C1B4]'
                              }`}
                            >
                              {fineInfo.finePaid ? (
                                'Batal Lunas'
                              ) : (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  Lunas
                                </>
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#879893] tabular-nums">
                            {formatDateID(loan.returnedAt)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
