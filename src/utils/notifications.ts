import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { parseISO } from 'date-fns';
import type { Book, LibrarySettings, LoanRecord, Member } from '../types/library';
import { formatDateID } from './dateUtils';

export const REMINDER_CHANNEL_ID = 'pustakaloka-reminders';
const SUMMARY_NOTIF_ID = 1001;
const TEST_NOTIF_ID = 1002;
const SCHEDULED_ID_MIN = 2000;
const SCHEDULED_ID_MAX = 2999;

export type AppNotificationStatus = 'granted' | 'denied' | 'prompt' | 'unsupported' | 'iframe-blocked';

export interface NotificationPermissionResult {
  granted: boolean;
  status: AppNotificationStatus;
  platform: 'native' | 'web';
  message: string;
}

function isInCrossOriginIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isNativeNotificationPlatform(): boolean {
  return Capacitor.isNativePlatform();
}

async function ensureAndroidChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'Pengingat Pengembalian',
      description: 'Notifikasi tenggat pengembalian buku H-1, hari ini, dan keterlambatan.',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // Channel creation can fail on Android < 8 or mock platforms; ignore safely
  }
}

export async function getAppNotificationStatus(): Promise<{
  status: AppNotificationStatus;
  platform: 'native' | 'web';
}> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'granted') return { status: 'granted', platform: 'native' };
      if (perm.display === 'denied') return { status: 'denied', platform: 'native' };
      return { status: 'prompt', platform: 'native' };
    } catch {
      return { status: 'unsupported', platform: 'native' };
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { status: 'unsupported', platform: 'web' };
  }

  if (Notification.permission === 'granted') {
    return { status: 'granted', platform: 'web' };
  }

  if (Notification.permission === 'denied') {
    return {
      status: isInCrossOriginIframe() ? 'iframe-blocked' : 'denied',
      platform: 'web',
    };
  }

  return { status: 'prompt', platform: 'web' };
}

function requestWebNotificationPermission(): Promise<NotificationPermission> {
  return new Promise((resolve) => {
    try {
      const maybePromise = Notification.requestPermission((legacyPerm) => {
        resolve(legacyPerm);
      });
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(resolve).catch(() => resolve('denied'));
      }
    } catch {
      resolve('denied');
    }
  });
}

export async function requestAppNotificationPermission(): Promise<NotificationPermissionResult> {
  if (Capacitor.isNativePlatform()) {
    try {
      await ensureAndroidChannel();
      const current = await LocalNotifications.checkPermissions();
      let display = current.display;

      if (display !== 'granted') {
        const requested = await LocalNotifications.requestPermissions();
        display = requested.display;
      }

      if (display === 'granted') {
        return {
          granted: true,
          status: 'granted',
          platform: 'native',
          message: 'Notifikasi Android aktif.',
        };
      }

      if (display === 'denied') {
        return {
          granted: false,
          status: 'denied',
          platform: 'native',
          message: 'Izin notifikasi ditolak. Aktifkan melalui Pengaturan HP → Aplikasi → PustakaLoka → Notifikasi.',
        };
      }

      return {
        granted: false,
        status: 'prompt',
        platform: 'native',
        message: 'Izin notifikasi belum diberikan.',
      };
    } catch {
      return {
        granted: false,
        status: 'unsupported',
        platform: 'native',
        message: 'Plugin notifikasi Android belum tersedia pada versi APK ini. Bangun ulang APK setelah pembaruan.',
      };
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      granted: false,
      status: 'unsupported',
      platform: 'web',
      message: 'Peramban ini tidak mendukung notifikasi sistem.',
    };
  }

  if (Notification.permission === 'granted') {
    return {
      granted: true,
      status: 'granted',
      platform: 'web',
      message: 'Notifikasi peramban aktif.',
    };
  }

  if (Notification.permission === 'denied') {
    const inIframe = isInCrossOriginIframe();
    return {
      granted: false,
      status: inIframe ? 'iframe-blocked' : 'denied',
      platform: 'web',
      message: inIframe
        ? 'Notifikasi dibatasi di dalam pratinjau. Buka aplikasi di tab browser baru atau pasang sebagai aplikasi/APK.'
        : 'Izin notifikasi diblokir. Klik ikon gembok/info di bilah alamat browser untuk mengizinkan notifikasi.',
    };
  }

  const perm = await requestWebNotificationPermission();
  if (perm === 'granted') {
    return {
      granted: true,
      status: 'granted',
      platform: 'web',
      message: 'Notifikasi pengingat berhasil diaktifkan.',
    };
  }

  const inIframe = isInCrossOriginIframe();
  return {
    granted: false,
    status: inIframe ? 'iframe-blocked' : 'denied',
    platform: 'web',
    message: inIframe
      ? 'Notifikasi dibatasi oleh frame pratinjau. Buka di tab baru atau gunakan APK Android untuk mengaktifkannya.'
      : 'Izin notifikasi belum diizinkan di browser. Anda dapat mengaktifkannya dari Pengaturan Situs.',
  };
}

export async function showAppNotification(options: {
  title: string;
  body: string;
  tag?: string;
  id?: number;
}): Promise<boolean> {
  const { title, body, tag = 'pustakaloka-reminder', id = SUMMARY_NOTIF_ID } = options;

  if (Capacitor.isNativePlatform()) {
    try {
      await ensureAndroidChannel();
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return false;

      await LocalNotifications.schedule({
        notifications: [
          {
            id,
            title,
            body,
            channelId: REMINDER_CHANNEL_ID,
            schedule: { at: new Date(Date.now() + 700) },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  // Prefer ServiceWorkerRegistration.showNotification so Chrome Android PWA never throws Illegal constructor
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
        });
        return true;
      }
    }
  } catch {
    // Fall through to standard Notification constructor on desktop browsers
  }

  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}

export async function sendTestAppNotification(libraryName: string): Promise<boolean> {
  return showAppNotification({
    id: TEST_NOTIF_ID,
    title: libraryName || 'PustakaLoka',
    body: 'Notifikasi aktif! Pengingat pengembalian buku akan muncul di perangkat ini.',
    tag: 'pustakaloka-test',
  });
}

export async function clearNativeDueReminders(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const toCancel = pending.notifications
      .filter((n) => n.id >= SCHEDULED_ID_MIN && n.id <= SCHEDULED_ID_MAX)
      .map((n) => ({ id: n.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }
  } catch {
    // ignore safely
  }
}

/**
 * On native Android APK, schedules 08:00 AM local notifications for H-1 and due-today returns
 * so admins receive reminders even when the app is closed.
 */
export async function syncNativeDueReminders(
  loans: LoanRecord[],
  books: Book[],
  members: Member[],
  settings: LibrarySettings
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  await clearNativeDueReminders();
  if (!settings.notificationsEnabled) return;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    await ensureAndroidChannel();

    const bookMap = new Map(books.map((b) => [b.id, b]));
    const memberMap = new Map(members.map((m) => [m.id, m]));
    const now = Date.now();
    const leadDays = Math.max(0, settings.dueSoonDays || 1);

    const notifications: Array<{
      id: number;
      title: string;
      body: string;
      channelId: string;
      schedule: { at: Date };
    }> = [];

    let nextId = SCHEDULED_ID_MIN;

    for (const loan of loans) {
      if (loan.status !== 'dipinjam') continue;
      if (nextId > SCHEDULED_ID_MAX) break;

      const book = bookMap.get(loan.bookId);
      const member = memberMap.get(loan.memberId);
      if (!book || !member) continue;

      const dueDateObj = parseISO(loan.dueDate.length === 10 ? `${loan.dueDate}T08:00:00` : loan.dueDate);
      if (Number.isNaN(dueDateObj.getTime())) continue;

      // Schedule H-1 / lead-day reminder at 08:00 local time
      if (leadDays > 0 && nextId <= SCHEDULED_ID_MAX) {
        const remindAt = new Date(dueDateObj.getTime());
        remindAt.setDate(remindAt.getDate() - leadDays);
        remindAt.setHours(8, 0, 0, 0);

        if (remindAt.getTime() > now + 60_000) {
          notifications.push({
            id: nextId++,
            title: leadDays === 1 ? 'Pengingat H-1 Pengembalian' : `Pengingat H-${leadDays} Pengembalian`,
            body: `"${book.title}" (${member.name}) jatuh tempo ${formatDateID(loan.dueDate)}.`,
            channelId: REMINDER_CHANNEL_ID,
            schedule: { at: remindAt },
          });
        }
      }

      // Schedule due-today reminder at 08:00 local time
      if (nextId <= SCHEDULED_ID_MAX) {
        const dueAt = new Date(dueDateObj.getTime());
        dueAt.setHours(8, 0, 0, 0);

        if (dueAt.getTime() > now + 60_000) {
          notifications.push({
            id: nextId++,
            title: 'Batas Pengembalian Hari Ini',
            body: `"${book.title}" dipinjam oleh ${member.name} jatuh tempo hari ini.`,
            channelId: REMINDER_CHANNEL_ID,
            schedule: { at: dueAt },
          });
        }
      }

      if (notifications.length >= 24) break;
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // Gracefully skip scheduling if OS restricts alarm scheduling
  }
}
