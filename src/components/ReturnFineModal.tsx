import React from 'react';
import { AlertTriangle, Check, MessageCircle, X } from 'lucide-react';
import { useLibraryStore } from '../hooks/useLibraryStore';
import { daysUntilDue, formatDateID, formatRupiah } from '../utils/dateUtils';

export function ReturnFineModal() {
  const {
    data,
    pendingReturnLoanId,
    confirmPendingReturn,
    cancelPendingReturn,
    sendWhatsAppDirect,
  } = useLibraryStore();

  if (!pendingReturnLoanId) return null;

  const loan = data.loans.find((l) => l.id === pendingReturnLoanId);
  if (!loan) return null;

  const book = data.books.find((b) => b.id === loan.bookId);
  const member = data.members.find((m) => m.id === loan.memberId);
  const lateDays = Math.max(0, -daysUntilDue(loan.dueDate));
  const rate = Math.max(0, data.settings.finePerDay || 0);
  const totalFine = lateDays * rate;

  const handleConfirm = (paid: boolean, sendWaAfter = false) => {
    const res = confirmPendingReturn(paid);
    if (res?.ok && sendWaAfter) {
      sendWhatsAppDirect(loan.id, 'overdue');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4 no-print"
      onClick={cancelPendingReturn}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 sm:p-6 pb-safe space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-[#DFE5E2] dark:bg-[#2F3F3B] mx-auto sm:hidden -mt-1" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#FCEFEE] dark:bg-[#2B1A19] text-[#A6423D] dark:text-[#DF7872] flex items-center justify-center shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                Konfirmasi Pengembalian & Denda
              </h2>
              <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
                Buku dikembalikan melewati batas waktu peminjaman.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={cancelPendingReturn}
            aria-label="Tutup dialog"
            className="h-9 w-9 rounded-xl flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F5F7F6] dark:bg-[#1A2321] p-4 space-y-2.5 text-sm">
          <div>
            <p className="font-semibold text-[#1A2623] dark:text-[#E7EFEC]">{book?.title ?? 'Buku'}</p>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
              {member?.name ?? 'Anggota'} · Batas {formatDateID(loan.dueDate)}
            </p>
          </div>
          <div className="pt-2.5 border-t border-[#DFE5E2] dark:border-[#263330] flex items-baseline justify-between gap-3">
            <span className="text-xs text-[#52645F] dark:text-[#96AAA4] tabular-nums">
              {lateDays} hari × {formatRupiah(rate)}
            </span>
            <span className="font-display text-xl font-semibold text-[#A6423D] dark:text-[#DF7872] tabular-nums">
              {formatRupiah(totalFine)}
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => handleConfirm(true)}
            className="w-full min-h-[46px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] text-sm font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Check className="h-4 w-4" />
            Kembali & Tandai Lunas
          </button>

          <button
            type="button"
            onClick={() => handleConfirm(false)}
            className="w-full min-h-[44px] rounded-xl border border-[#DFE5E2] dark:border-[#2F3F3B] text-[#1A2623] dark:text-[#E7EFEC] text-sm font-semibold hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] transition-colors"
          >
            Kembali (Catat Belum Lunas)
          </button>

          <button
            type="button"
            onClick={() => handleConfirm(false, true)}
            className="w-full min-h-[42px] rounded-xl text-xs font-semibold text-[#2E6B62] dark:text-[#5EB0A2] hover:bg-[#EBF4F2] dark:hover:bg-[#192825] inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Simpan Belum Lunas & Kirim WA Tagihan
          </button>
        </div>
      </div>
    </div>
  );
}
