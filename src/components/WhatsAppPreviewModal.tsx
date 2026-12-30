import React, { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, X } from 'lucide-react';
import { useLibraryStore } from '../hooks/useLibraryStore';
import type { WhatsAppReminderKind } from '../types/library';
import {
  buildWhatsAppUrl,
  copyTextToClipboard,
  normalizeIndonesianPhone,
  openExternalWhatsAppLink,
  renderWhatsAppMessage,
  WA_KIND_LABELS,
} from '../utils/whatsapp';

const KINDS: WhatsAppReminderKind[] = ['h_minus_1', 'due_today', 'overdue'];

export function WhatsAppPreviewModal() {
  const { data, waPreview, closeWhatsAppPreview, markWaSent, notify } = useLibraryStore();

  const loan = waPreview ? data.loans.find((l) => l.id === waPreview.loanId) : undefined;
  const book = loan ? data.books.find((b) => b.id === loan.bookId) : undefined;
  const member = loan ? data.members.find((m) => m.id === loan.memberId) : undefined;

  const [selectedKind, setSelectedKind] = useState<WhatsAppReminderKind>('h_minus_1');
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!waPreview || !loan) return;
    setSelectedKind(waPreview.kind);
    setMessageText(
      renderWhatsAppMessage({
        kind: waPreview.kind,
        book,
        member,
        loan,
        settings: data.settings,
      })
    );
    setCopied(false);
  }, [waPreview, loan?.id]);

  if (!waPreview || !loan) return null;

  const normalizedPhone = normalizeIndonesianPhone(member?.phone);
  const waUrl = buildWhatsAppUrl(member?.phone, messageText);

  const handleSelectKind = (nextKind: WhatsAppReminderKind) => {
    setSelectedKind(nextKind);
    setMessageText(
      renderWhatsAppMessage({
        kind: nextKind,
        book,
        member,
        loan,
        settings: data.settings,
      })
    );
    setCopied(false);
  };

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(messageText);
    if (ok) {
      setCopied(true);
      notify('Pesan WhatsApp disalin ke papan klip.');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      notify('Tidak dapat menyalin pesan.', 'error');
    }
  };

  const handleSend = () => {
    if (!waUrl) {
      notify('Nomor HP anggota belum diisi atau tidak valid.', 'warning');
      return;
    }
    markWaSent(loan.id, selectedKind);
    openExternalWhatsAppLink(waUrl);
    notify(`Membuka WhatsApp untuk ${member?.name ?? 'anggota'}...`);
    closeWhatsAppPreview();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4 no-print"
      onClick={closeWhatsAppPreview}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 sm:p-6 pb-safe space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-[#DFE5E2] dark:bg-[#2F3F3B] mx-auto sm:hidden -mt-1" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Pratinjau Pesan WhatsApp
            </h2>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5 truncate">
              {member?.name ?? 'Anggota'} · {normalizedPhone ? `+${normalizedPhone}` : 'Nomor HP belum valid'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeWhatsAppPreview}
            aria-label="Tutup pratinjau WhatsApp"
            className="h-9 w-9 rounded-xl flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Message Type Segmented Switch */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#E8EEEC] dark:bg-[#1A2422]">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => handleSelectKind(k)}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedKind === k
                  ? 'bg-white dark:bg-[#2E6B62] text-[#1A2623] dark:text-white shadow-xs'
                  : 'text-[#52645F] dark:text-[#96AAA4] hover:text-[#1A2623] dark:hover:text-[#E7EFEC]'
              }`}
            >
              {WA_KIND_LABELS[k]}
            </button>
          ))}
        </div>

        {!normalizedPhone && (
          <div className="rounded-xl bg-[#FDF6EA] dark:bg-[#262015] border border-[#EBD8B7] dark:border-[#4A3B22] px-3.5 py-2.5 text-xs text-[#7D4D12] dark:text-[#E8BC76]">
            Nomor telepon anggota belum lengkap atau belum valid. Silakan perbarui di menu Anggota atau salin pesan di bawah secara manual.
          </div>
        )}

        <div>
          <label className="block text-xs text-[#52645F] dark:text-[#96AAA4] mb-1.5">
            Isi Pesan (dapat disunting sebelum dikirim)
          </label>
          <textarea
            rows={5}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="w-full rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] p-3 text-sm leading-relaxed text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 min-h-[44px] rounded-xl border border-[#DFE5E2] dark:border-[#2F3F3B] text-[#1A2623] dark:text-[#E7EFEC] text-sm font-semibold hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center justify-center gap-2 transition-colors"
          >
            {copied ? <Check className="h-4 w-4 text-[#2E6B62] dark:text-[#5EB0A2]" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Disalin' : 'Salin Pesan'}
          </button>
          <button
            type="button"
            onClick={handleSend}
            disabled={!waUrl}
            className="flex-1 min-h-[44px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] text-sm font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <MessageCircle className="h-4 w-4" />
            Buka WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}
