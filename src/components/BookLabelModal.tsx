import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileDown, Printer, X } from 'lucide-react';
import type { Book, LibrarySettings } from '../types/library';
import { exportBookLabelsPdf } from '../utils/pdfExport';
import { BarcodeSvg } from './BarcodeSvg';
import { QrCodeImage } from './QrCodeImage';

interface BookLabelModalProps {
  books: Book[];
  settings: LibrarySettings;
  onClose: () => void;
}

const PREVIEW_PER_PAGE = 21; // Matches 1 A4 page (3 cols x 7 rows) to keep Android WebView memory low

export function BookLabelModal({ books, settings, onClose }: BookLabelModalProps) {
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<{ page: number; total: number } | null>(null);
  const [page, setPage] = useState(0);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const totalPages = Math.max(1, Math.ceil(books.length / PREVIEW_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);

  const visibleBooks = useMemo(() => {
    const start = safePage * PREVIEW_PER_PAGE;
    return books.slice(start, start + PREVIEW_PER_PAGE);
  }, [books, safePage]);

  if (books.length === 0) return null;

  const handleSavePdf = async () => {
    if (exporting) return;
    setExporting(true);
    setProgress({ page: 1, total: totalPages });
    setStatusMsg(null);
    try {
      const ok = await exportBookLabelsPdf(books, settings, (currentPage, total) => {
        setProgress({ page: currentPage, total });
      });
      if (ok) {
        setStatusMsg({
          text:
            books.length === 1
              ? 'PDF label buku siap disimpan atau dibagikan.'
              : `PDF ${books.length} label buku (${totalPages} halaman A4) siap disimpan atau dibagikan.`,
        });
      } else {
        setStatusMsg({ text: 'Gagal membuat file PDF label buku.', isError: true });
      }
    } catch {
      setStatusMsg({ text: 'Gagal membuat file PDF label buku.', isError: true });
    } finally {
      setExporting(false);
      setProgress(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 no-print-bg">
      <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFE5E2] dark:border-[#263330] flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Label Barcode & QR Buku
            </h2>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5 tabular-nums">
              {books.length} label · {totalPages} halaman A4 (21 label/halaman)
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={exporting}
              onClick={handleSavePdf}
              className="min-h-[40px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-4 text-xs font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] flex items-center gap-2 disabled:opacity-50 whitespace-nowrap transition-colors tabular-nums"
            >
              <FileDown className="h-4 w-4" />
              {exporting
                ? progress && progress.total > 1
                  ? `PDF ${progress.page}/${progress.total}...`
                  : 'Membuat PDF...'
                : 'Simpan PDF'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] text-[#1A2623] dark:text-[#E7EFEC] px-3.5 text-xs font-medium hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Printer className="h-4 w-4" />
              Cetak
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="h-10 w-10 rounded-xl flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`no-print px-5 py-2.5 text-xs border-b border-[#DFE5E2] dark:border-[#263330] ${
              statusMsg.isError
                ? 'bg-[#FCEFEE] dark:bg-[#2B1A19] text-[#8E3530] dark:text-[#E79590]'
                : 'bg-[#EBF4F2] dark:bg-[#172B27] text-[#1D433E] dark:text-[#9CD3CA]'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 bg-[#F5F7F6] dark:bg-[#0E1413]">
          <div className="book-label-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleBooks.map((book) => (
              <div
                key={book.id}
                className="book-label-print rounded-xl bg-white border border-dashed border-[#BFCBC6] p-3 text-[#1A2623] flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium text-[#2E6B62] truncate">{settings.libraryName}</p>
                    <p className="text-xs font-semibold text-[#1A2623] line-clamp-1 mt-0.5">{book.title}</p>
                    <p className="text-[10px] text-[#52645F] truncate">{book.rackLocation} · {book.author}</p>
                  </div>
                  <QrCodeImage value={book.code} size={42} className="shrink-0" />
                </div>
                <div className="flex flex-col items-center pt-1 border-t border-[#EDF1EF]">
                  <BarcodeSvg
                    value={book.code}
                    height={30}
                    width={1.35}
                    fontSize={10}
                    lineColor="#142220"
                    background="#FFFFFF"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {totalPages > 1 && (
          <div className="no-print px-5 py-3 border-t border-[#DFE5E2] dark:border-[#263330] bg-white dark:bg-[#151D1B] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-[11px] text-[#52645F] dark:text-[#96AAA4]">
              Pratinjau dibatasi 21 label/halaman agar tetap ringan. Tombol <strong>Simpan PDF</strong> tetap mengekspor seluruh {books.length} label.
            </p>
            <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                aria-label="Halaman sebelumnya"
                className="h-9 w-9 rounded-lg border border-[#DFE5E2] dark:border-[#263330] flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 text-xs font-semibold text-[#1A2623] dark:text-[#E7EFEC] tabular-nums whitespace-nowrap">
                {safePage + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                aria-label="Halaman berikutnya"
                className="h-9 w-9 rounded-lg border border-[#DFE5E2] dark:border-[#263330] flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
