import React, { useMemo, useState } from 'react';
import { Bell, CalendarClock, Check, MessageCircle, Pencil, RotateCcw, X } from 'lucide-react';
import { useLibraryStore } from '../hooks/useLibraryStore';
import type { WhatsAppReminderKind } from '../types/library';
import { formatDateID, formatRupiah, todayISO } from '../utils/dateUtils';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
}

type DrawerFilter = 'semua' | 'due_soon' | 'due_today' | 'overdue';

export function NotificationDrawer({ open, onClose }: NotificationDrawerProps) {
  const {
    alerts,
    data,
    requestReturnLoan,
    renewLoan,
    sendWhatsAppDirect,
    openWhatsAppPreview,
    dismissAlert,
    restoreDismissedAlerts,
    requestBrowserNotification,
    disableNotifications,
    sendTestNotification,
    notificationStatus,
    notificationPlatform,
  } = useLibraryStore();

  const [filter, setFilter] = useState<DrawerFilter>('semua');

  const today = todayISO();

  const visibleAlerts = useMemo(() => {
    const dismissedSet = new Set(data.dismissedAlertKeys);
    return alerts.filter((a) => !dismissedSet.has(a.key));
  }, [alerts, data.dismissedAlertKeys]);

  const counts = useMemo(
    () => ({
      semua: visibleAlerts.length,
      due_soon: visibleAlerts.filter((a) => a.severity === 'due_soon').length,
      due_today: visibleAlerts.filter((a) => a.severity === 'due_today').length,
      overdue: visibleAlerts.filter((a) => a.severity === 'overdue').length,
    }),
    [visibleAlerts]
  );

  const filteredAlerts = useMemo(() => {
    if (filter === 'semua') return visibleAlerts;
    return visibleAlerts.filter((a) => a.severity === filter);
  }, [visibleAlerts, filter]);

  if (!open) return null;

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
              Pengingat Tenggat & WA
            </h2>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5 tabular-nums">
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

        {/* Native / Browser notification permission bar */}
        <div className="px-5 py-3 bg-[#F5F7F6] dark:bg-[#1A2321] border-b border-[#DFE5E2] dark:border-[#263330] space-y-2">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Bell className="h-4 w-4 text-[#2E6B62] dark:text-[#5EB0A2] shrink-0" />
              <span className="text-xs text-[#52645F] dark:text-[#B4C4BF] truncate">
                {data.settings.notificationsEnabled && notificationStatus === 'granted'
                  ? notificationPlatform === 'native'
                    ? 'Notifikasi Android aktif (jadwal H-1)'
                    : 'Notifikasi peramban aktif'
                  : notificationStatus === 'denied'
                    ? 'Notifikasi diblokir di pengaturan'
                    : notificationStatus === 'iframe-blocked'
                      ? 'Dibatasi di pratinjau (buka tab/APK)'
                      : notificationStatus === 'unsupported'
                        ? 'Notifikasi sistem tidak didukung'
                        : 'Aktifkan notifikasi perangkat'}
              </span>
            </div>

            {data.settings.notificationsEnabled && notificationStatus === 'granted' ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={sendTestNotification}
                  className="min-h-[32px] rounded-lg border border-[#DFE5E2] dark:border-[#2F3F3B] bg-white dark:bg-[#151D1B] text-[#1A2623] dark:text-[#E7EFEC] px-2.5 text-[11px] font-semibold hover:bg-[#EDF1EF] dark:hover:bg-[#263330] whitespace-nowrap transition-colors"
                >
                  Tes
                </button>
                <button
                  type="button"
                  onClick={disableNotifications}
                  className="min-h-[32px] rounded-lg text-[#52645F] dark:text-[#96AAA4] px-2 text-[11px] font-medium hover:text-[#A6423D] dark:hover:text-[#DF7872] whitespace-nowrap transition-colors"
                >
                  Matikan
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={requestBrowserNotification}
                className="min-h-[34px] rounded-lg bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-3 text-xs font-medium hover:bg-[#24554E] dark:hover:bg-[#74C1B4] whitespace-nowrap shrink-0 transition-colors"
              >
                Aktifkan
              </button>
            )}
          </div>

          {notificationStatus === 'denied' && (
            <p className="text-[11px] text-[#9A6017] dark:text-[#E0A44B] leading-snug">
              {notificationPlatform === 'native'
                ? 'Izinkan lewat Pengaturan HP → Aplikasi → PustakaLoka → Notifikasi.'
                : 'Klik ikon gembok di bilah alamat peramban lalu ubah Notifikasi menjadi Izinkan.'}
            </p>
          )}
          {notificationStatus === 'iframe-blocked' && (
            <p className="text-[11px] text-[#9A6017] dark:text-[#E0A44B] leading-snug">
              Buka aplikasi di tab browser baru atau pasang APK Android agar notifikasi dapat diaktifkan.
            </p>
          )}
        </div>

        {/* Filter Segmented Control */}
        {visibleAlerts.length > 0 && (
          <div className="px-5 pt-3 pb-1">
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#E8EEEC] dark:bg-[#1A2422]">
              {(
                [
                  ['semua', `Semua (${counts.semua})`],
                  ['due_soon', `H-1 (${counts.due_soon})`],
                  ['due_today', `Hari Ini (${counts.due_today})`],
                  ['overdue', `Telat (${counts.overdue})`],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFilter(val)}
                  className={`min-h-[34px] rounded-lg text-[11px] font-semibold whitespace-nowrap truncate px-1 transition-colors tabular-nums ${
                    filter === val
                      ? 'bg-white dark:bg-[#2E6B62] text-[#1A2623] dark:text-white shadow-xs'
                      : 'text-[#52645F] dark:text-[#96AAA4] hover:text-[#1A2623] dark:hover:text-[#E7EFEC]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-3.5 space-y-3">
          {filteredAlerts.length === 0 ? (
            <div className="py-16 text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[#E3EEEC] dark:bg-[#1A2E2B] text-[#2E6B62] dark:text-[#5EB0A2] flex items-center justify-center">
                <Check className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC]">
                {visibleAlerts.length === 0 ? 'Tidak ada pengingat aktif' : 'Tidak ada item pada filter ini'}
              </p>
              <p className="mt-1 text-xs text-[#52645F] dark:text-[#96AAA4]">
                Buku yang melewati tenggat atau mendekati batas kembali akan muncul di sini.
              </p>
              {dismissedCount > 0 && visibleAlerts.length === 0 && (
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
            filteredAlerts.map((alert) => {
              const isOverdue = alert.severity === 'overdue';
              const isToday = alert.severity === 'due_today';
              const waKind: WhatsAppReminderKind = isOverdue
                ? 'overdue'
                : isToday
                  ? 'due_today'
                  : 'h_minus_1';
              const sentToday = alert.loan.lastWaSentAt === today;

              const statusText = isOverdue
                ? `Terlambat ${Math.abs(alert.daysDiff)} hr`
                : isToday
                  ? 'Tenggat hari ini'
                  : alert.daysDiff === 1
                    ? 'H-1 · Besok'
                    : `${alert.daysDiff} hr lagi`;

              return (
                <div
                  key={alert.key}
                  className="rounded-2xl border border-[#DFE5E2] dark:border-[#263330] bg-white dark:bg-[#1A2321] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold tabular-nums ${
                          isOverdue
                            ? 'text-[#A6423D] dark:text-[#DF7872]'
                            : isToday
                              ? 'text-[#9A6017] dark:text-[#E0A44B]'
                              : 'text-[#2E6B62] dark:text-[#5EB0A2]'
                        }`}
                      >
                        {statusText}
                        <span className="text-[#879893] font-normal"> · Batas {formatDateID(alert.loan.dueDate)}</span>
                        {sentToday && (
                          <span className="text-[#2E6B62] dark:text-[#5EB0A2] font-normal"> · WA dikirim hari ini</span>
                        )}
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC] truncate">
                        {alert.book.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#52645F] dark:text-[#96AAA4]">
                        {alert.member.name} · {alert.member.phone || 'Belum ada no. HP'}
                      </p>
                      {isOverdue && alert.estimatedFine > 0 && (
                        <p className="mt-1 text-xs text-[#A6423D] dark:text-[#DF7872] font-medium tabular-nums">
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

                  {/* Primary WhatsApp Reminder Row */}
                  <div className="mt-3 pt-3 border-t border-[#EDF1EF] dark:border-[#263330] flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => sendWhatsAppDirect(alert.loan.id, waKind)}
                      className="flex-1 min-h-[40px] rounded-xl bg-[#E3EEEC] dark:bg-[#1D322E] text-[#1F4F48] dark:text-[#84CBC0] text-xs font-semibold hover:bg-[#D2E4E1] dark:hover:bg-[#26423D] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      {sentToday ? 'Kirim Ulang WA' : 'Kirim WA'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openWhatsAppPreview(alert.loan.id, waKind)}
                      title="Pratinjau & salin pesan WhatsApp"
                      aria-label="Pratinjau pesan WhatsApp"
                      className="h-[40px] w-[40px] rounded-xl border border-[#DFE5E2] dark:border-[#2F3F3B] text-[#52645F] dark:text-[#96AAA4] hover:text-[#1A2623] dark:hover:text-[#E7EFEC] hover:bg-[#EDF1EF] dark:hover:bg-[#263330] flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Return / Renew Row */}
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => requestReturnLoan(alert.loan.id)}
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
