import React, { useCallback, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Home,
  Moon,
  ScanLine,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { LibraryLogo } from './components/LibraryLogo';
import { NotificationDrawer } from './components/NotificationDrawer';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReturnFineModal } from './components/ReturnFineModal';
import { SplashScreen } from './components/SplashScreen';
import { WhatsAppPreviewModal } from './components/WhatsAppPreviewModal';
import { LibraryProvider, useLibraryStore } from './hooks/useLibraryStore';
import type { TabId } from './types/library';
import { BooksView } from './views/BooksView';
import { DashboardView } from './views/DashboardView';
import { MembersView } from './views/MembersView';
import { ReportsView } from './views/ReportsView';
import { ScanView } from './views/ScanView';
import { SettingsView } from './views/SettingsView';

const NAV_ITEMS: { id: TabId; label: string; shortLabel: string; Icon: typeof Home }[] = [
  { id: 'beranda', label: 'Beranda', shortLabel: 'Beranda', Icon: Home },
  { id: 'buku', label: 'Katalog Buku', shortLabel: 'Buku', Icon: BookOpen },
  { id: 'pindai', label: 'Pindai Sirkulasi', shortLabel: 'Pindai', Icon: ScanLine },
  { id: 'anggota', label: 'Anggota & Kartu', shortLabel: 'Anggota', Icon: Users },
  { id: 'laporan', label: 'Laporan Bulanan', shortLabel: 'Laporan', Icon: BarChart3 },
];

const PAGE_TITLES: Record<TabId, string> = {
  beranda: 'Beranda',
  buku: 'Katalog Buku',
  pindai: 'Pindai Sirkulasi',
  anggota: 'Anggota & Kartu',
  laporan: 'Laporan Bulanan',
  pengaturan: 'Pengaturan Perpustakaan',
};

function AppShell() {
  const { data, theme, toggleTheme, activeAlerts, toast, clearToast } = useLibraryStore();
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('beranda');
  const [scanMode, setScanMode] = useState<'pinjam' | 'kembali'>('pinjam');
  const [notifOpen, setNotifOpen] = useState(false);

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);

  const openScanMode = (mode: 'pinjam' | 'kembali') => {
    setScanMode(mode);
    setActiveTab('pindai');
  };

  return (
    <div className="min-h-screen bg-[#F5F7F6] dark:bg-[#0E1413] text-[#1A2623] dark:text-[#E7EFEC] flex flex-col lg:flex-row">
      {showSplash && <SplashScreen settings={data.settings} onFinish={handleSplashFinish} />}

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white dark:bg-[#131B19] border-r border-[#DFE5E2] dark:border-[#24302D] pt-safe no-print">
        <div className="px-5 h-16 border-b border-[#EDF1EF] dark:border-[#24302D] flex items-center gap-3">
          <LibraryLogo
            logoDataUrl={data.settings.logoDataUrl}
            logoPreset={data.settings.logoPreset}
            size="md"
            alt={data.settings.libraryName}
          />
          <span className="font-display text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC] truncate">
            {data.settings.libraryName}
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`w-full min-h-[44px] rounded-xl px-3.5 flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E3EEEC] dark:bg-[#1B2F2B] text-[#1F4F48] dark:text-[#8CD1C5]'
                    : 'text-[#52645F] dark:text-[#96AAA4] hover:bg-[#F3F6F5] dark:hover:bg-[#192321] hover:text-[#1A2623] dark:hover:text-[#E7EFEC]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-[#EDF1EF] dark:border-[#24302D]">
            <button
              type="button"
              onClick={() => setActiveTab('pengaturan')}
              className={`w-full min-h-[44px] rounded-xl px-3.5 flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'pengaturan'
                  ? 'bg-[#E3EEEC] dark:bg-[#1B2F2B] text-[#1F4F48] dark:text-[#8CD1C5]'
                  : 'text-[#52645F] dark:text-[#96AAA4] hover:bg-[#F3F6F5] dark:hover:bg-[#192321] hover:text-[#1A2623] dark:hover:text-[#E7EFEC]'
              }`}
            >
              <Settings className="h-[18px] w-[18px] shrink-0" strokeWidth={activeTab === 'pengaturan' ? 2.2 : 1.8} />
              <span>Pengaturan</span>
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-[#EDF1EF] dark:border-[#24302D] space-y-2.5">
          <PWAInstallButton className="w-full" />
          <p className="text-[11px] text-[#879893] leading-relaxed">
            Berjalan 100% offline di perangkat ini.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top App Bar with Android/iOS Safe-Area Inset */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#131B19]/95 backdrop-blur-md border-b border-[#DFE5E2] dark:border-[#24302D] pt-safe no-print">
          <div className="h-[56px] lg:h-16 px-4 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="lg:hidden shrink-0">
                <LibraryLogo
                  logoDataUrl={data.settings.logoDataUrl}
                  logoPreset={data.settings.logoPreset}
                  size="sm"
                  alt={data.settings.libraryName}
                />
              </div>
              <h1 className="font-display text-base lg:text-lg font-semibold text-[#1A2623] dark:text-[#E7EFEC] truncate">
                <span className="lg:hidden">{activeTab === 'beranda' ? data.settings.libraryName : PAGE_TITLES[activeTab]}</span>
                <span className="hidden lg:inline">{PAGE_TITLES[activeTab]}</span>
              </h1>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
                aria-label="Ubah tema warna"
                className="h-10 w-10 rounded-xl flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] transition-colors"
              >
                {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </button>

              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label="Buka notifikasi tenggat"
                className="relative h-10 w-10 rounded-xl flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] transition-colors"
              >
                <Bell className="h-[18px] w-[18px]" />
                {activeAlerts.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#A6423D] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {activeAlerts.length > 9 ? '9+' : activeAlerts.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('pengaturan')}
                aria-label="Buka pengaturan"
                className={`lg:hidden h-10 w-10 rounded-xl flex items-center justify-center transition-colors ${
                  activeTab === 'pengaturan'
                    ? 'bg-[#E3EEEC] dark:bg-[#1B2F2B] text-[#2E6B62] dark:text-[#5EB0A2]'
                    : 'text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]'
                }`}
              >
                <Settings className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
        </header>

        <OfflineBanner />

        {/* Main Scroll Area */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 pt-5 pb-28 lg:pb-8">
          {activeTab === 'beranda' && (
            <DashboardView
              onNavigate={setActiveTab}
              onOpenScanMode={openScanMode}
              onOpenNotifications={() => setNotifOpen(true)}
            />
          )}
          {activeTab === 'buku' && <BooksView />}
          {activeTab === 'pindai' && <ScanView key={scanMode} initialMode={scanMode} />}
          {activeTab === 'anggota' && <MembersView />}
          {activeTab === 'laporan' && <ReportsView />}
          {activeTab === 'pengaturan' && <SettingsView />}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar with Safe-Area Bottom Padding */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#131B19]/95 backdrop-blur-md border-t border-[#DFE5E2] dark:border-[#24302D] pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-[60px] items-center">
          {NAV_ITEMS.map(({ id, shortLabel, Icon }) => {
            const active = activeTab === id;
            const isCenter = id === 'pindai';
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`h-full min-w-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-[#2E6B62] dark:text-[#5EB0A2]'
                    : 'text-[#6A7B76] dark:text-[#899E98]'
                }`}
              >
                {isCenter ? (
                  <span
                    className={`h-8 w-11 rounded-xl flex items-center justify-center transition-colors ${
                      active
                        ? 'bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413]'
                        : 'bg-[#E3EEEC] text-[#2E6B62] dark:bg-[#1D322E] dark:text-[#74C1B4]'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} />
                  </span>
                ) : (
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.75} />
                )}
                <span className={`text-[10px] tracking-tight whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
                  {shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Notification Slide-over Drawer */}
      <NotificationDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />

      {/* Overdue Return Fine Confirmation & WhatsApp Preview Modals */}
      <ReturnFineModal />
      <WhatsAppPreviewModal />

      {/* Subtle Floating Toast */}
      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm no-print">
          <div
            className={`rounded-2xl px-4 py-3 text-sm font-medium shadow-lg flex items-center justify-between gap-3 border ${
              toast.tone === 'error'
                ? 'bg-[#A6423D] text-white border-[#8E3530]'
                : toast.tone === 'warning'
                  ? 'bg-[#7D4D12] text-white border-[#673F0F]'
                  : 'bg-[#1A2623] text-white border-[#2E3F3B] dark:bg-[#E7EFEC] dark:text-[#121A18] dark:border-[#CFD9D5]'
            }`}
          >
            <span className="leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={clearToast}
              aria-label="Tutup pemberitahuan"
              className="opacity-75 hover:opacity-100 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <LibraryProvider>
      <AppShell />
    </LibraryProvider>
  );
}
