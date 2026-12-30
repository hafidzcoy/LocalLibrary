import React from 'react';
import { Bell, CalendarClock, Check, RotateCcw, X } from 'lucide-react';
import { useLibraryStore } from '../hooks/useLibraryStore';
import { formatDateID, formatRupiah } from '../utils/dateUtils';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationDrawer({ open, onClose }: NotificationDrawerProps) {
  const { alerts, data, returnBook, renewLoan, dismissAlert, restoreDismissedAlerts, requestBrowserNotification } =
    useLibraryStore();

  if (!open) return null;

  const dismissedSet = new Set(data.dismissedAlertKeys);
  const visibleAlerts = alerts.filter((a) => !dismissedSet.has(a.key));
  const dismissedCount = alerts.length - visibleAlerts.length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px] no-print" onClick={onClose}>
      <div
        className="w-full max-w-md h-full bg-white dark:bg-[#151D1B] border-l border-[#DFE5E2] dark:border-[#263330] flex flex-col pt-safe pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#DFE5E2] dark:border-[#263330] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Pengingat Tenggat
            </h2>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
              {alerts.length > 0
                ? `${alerts.length} pinjaman perlu perhatian`
                : 'Semua pinjaman aman tepat waktu'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel notifikasi"
            className="h-10 w-10 rounded-xl flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Browser notification permission bar */}
        <div className="px-5 py-3 bg-[#F5F7F6] dark:bg-[#1A2321] border-b border-[#DFE5E2] dark:border-[#263330] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="h-4 w-4 text-[#2E6B62] dark:text-[#5EB0A2] shrink-0" />
            <span className="text-xs text-[#52645F] dark:text-[#B4C4BF] truncate">
              {data.settings.notificationsEnabled
                ? 'Notifikasi perangkat aktif'
                : 'Aktifkan notifikasi perangkat'}
            </span>
          </div>
          {!data.settings.notificationsEnabled && (
            <button
              type="button"
              onClick={requestBrowserNotification}
              className="min-h-[34px] rounded-lg bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-3 text-xs font-medium hover:bg-[#24554E] dark:hover:bg-[#74C1B4] whitespace-nowrap shrink-0 transition-colors"
            >
              Aktifkan
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {visibleAlerts.length === 0 ? (
            <div className="py-16 text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[#E3EEEC] dark:bg-[#1A2E2B] text-[#2E6B62] dark:text-[#5EB0A2] flex items-center justify-center">
                <Check className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC]">
                Tidak ada pengingat aktif
              </p>
              <p className="mt-1 text-xs text-[#52645F] dark:text-[#96AAA4]">
                Buku yang melewati tenggat atau mendekati batas kembali akan muncul di sini.
              </p>
              {dismissedCount > 0 && (
                <button
                  type="button"
                  onClick={restoreDismissedAlerts}
                  className="mt-4 text-xs font-medium text-[#2E6B62] dark:text-[#5EB0A2] underline underline-offset-4"
                >
                  Tampilkan {dismissedCount} pengingat yang disembunyikan
                </button>
              )}
            </div>
          ) : (
            visibleAlerts.map((alert) => {
              const isOverdue = alert.severity === 'overdue';
              const isToday = alert.severity === 'due_today';
              const statusText = isOverdue
                ? `Terlambat ${Math.abs(alert.daysDiff)} hari`
                : isToday
                  ? 'Tenggat hari ini'
                  : `${alert.daysDiff} hari lagi`;

              return (
                <div
                  key={alert.key}
                  className="rounded-2xl border border-[#DFE5E2] dark:border-[#263330] bg-white dark:bg-[#1A2321] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold ${
                          isOverdue
                            ? 'text-[#A6423D] dark:text-[#DF7872]'
                            : isToday
                              ? 'text-[#9A6017] dark:text-[#E0A44B]'
                              : 'text-[#2E6B62] dark:text-[#5EB0A2]'
                        }`}
                      >
                        {statusText}
                        <span className="text-[#879893] font-normal"> · Batas {formatDateID(alert.loan.dueDate)}</span>
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC] truncate">
                        {alert.book.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#52645F] dark:text-[#96AAA4]">
                        {alert.member.name} · {alert.member.phone || alert.member.memberCode}
                      </p>
                      {isOverdue && alert.estimatedFine > 0 && (
                        <p className="mt-1 text-xs text-[#A6423D] dark:text-[#DF7872] tabular-nums">
                          Estimasi denda: {formatRupiah(alert.estimatedFine)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => dismissAlert(alert.key)}
                      title="Sembunyikan untuk hari ini"
                      className="h-8 w-8 rounded-lg shrink-0 flex items-center justify-center text-[#879893] hover:text-[#1A2623] dark:hover:text-[#E7EFEC] hover:bg-[#EDF1EF] dark:hover:bg-[#263330]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#EDF1EF] dark:border-[#263330] flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => returnBook(alert.loan.id)}
                      className="flex-1 min-h-[38px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] text-xs font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Tandai Kembali
                    </button>
                    <button
                      type="button"
                      onClick={() => renewLoan(alert.loan.id)}
                      className="flex-1 min-h-[38px] rounded-xl border border-[#DFE5E2] dark:border-[#2F3F3B] text-[#1A2623] dark:text-[#E7EFEC] text-xs font-medium hover:bg-[#EDF1EF] dark:hover:bg-[#263330] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      Perpanjang
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {dismissedCount > 0 && visibleAlerts.length > 0 && (
          <div className="px-5 py-3 border-t border-[#DFE5E2] dark:border-[#263330] text-center">
            <button
              type="button"
              onClick={restoreDismissedAlerts}
              className="text-xs text-[#52645F] dark:text-[#96AAA4] hover:text-[#2E6B62] dark:hover:text-[#5EB0A2] underline underline-offset-4"
            >
              Tampilkan lagi {dismissedCount} pengingat yang disembunyikan
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
