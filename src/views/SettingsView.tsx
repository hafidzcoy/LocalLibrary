import React, { useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  BookOpen,
  Download,
  ImagePlus,
  Layers,
  Leaf,
  Library,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { LibraryLogo } from '../components/LibraryLogo';
import { MemberCard } from '../components/MemberCard';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useLibraryStore } from '../hooks/useLibraryStore';
import type { LogoPreset } from '../types/library';
import {
  exportBooksCsv,
  exportBooksJson,
  exportMembersCsv,
  exportMembersJson,
  parseBooksImport,
  parseMembersImport,
} from '../utils/dataTransfer';
import { downloadTextFile, resizeImageToDataUrl } from '../utils/storage';

const LOGO_PRESETS: { id: LogoPreset; label: string; Icon: typeof BookOpen }[] = [
  { id: 'open-book', label: 'Buku', Icon: BookOpen },
  { id: 'library', label: 'Gedung', Icon: Library },
  { id: 'bookmark', label: 'Penanda', Icon: Bookmark },
  { id: 'layers', label: 'Arsip', Icon: Layers },
  { id: 'leaf', label: 'Daun', Icon: Leaf },
];

export function SettingsView() {
  const {
    data,
    theme,
    toggleTheme,
    updateSettings,
    requestBrowserNotification,
    importBooks,
    importMembers,
    importBackup,
    resetToSampleData,
    clearAllData,
    notify,
  } = useLibraryStore();

  const [form, setForm] = useState({
    libraryName: data.settings.libraryName,
    tagline: data.settings.tagline,
    address: data.settings.address,
    librarianName: data.settings.librarianName,
    defaultLoanDays: String(data.settings.defaultLoanDays),
    dueSoonDays: String(data.settings.dueSoonDays),
    maxBooksPerMember: String(data.settings.maxBooksPerMember),
    cardValidityYears: String(data.settings.cardValidityYears),
    finePerDay: String(data.settings.finePerDay),
  });

  const [confirmClear, setConfirmClear] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const booksImportRef = useRef<HTMLInputElement | null>(null);
  const membersImportRef = useRef<HTMLInputElement | null>(null);

  const handleSaveIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.libraryName.trim()) {
      notify('Nama perpustakaan tidak boleh kosong.', 'warning');
      return;
    }
    updateSettings({
      libraryName: form.libraryName.trim(),
      tagline: form.tagline.trim(),
      address: form.address.trim(),
      librarianName: form.librarianName.trim(),
      defaultLoanDays: Math.max(1, parseInt(form.defaultLoanDays, 10) || 7),
      dueSoonDays: Math.max(0, parseInt(form.dueSoonDays, 10) || 2),
      maxBooksPerMember: Math.max(1, parseInt(form.maxBooksPerMember, 10) || 3),
      cardValidityYears: Math.max(1, parseInt(form.cardValidityYears, 10) || 3),
      finePerDay: Math.max(0, parseInt(form.finePerDay, 10) || 0),
    });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Pilih file gambar (PNG, JPG, atau WebP).', 'error');
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      updateSettings({ logoDataUrl: dataUrl });
    } catch {
      notify('Gagal memproses gambar logo.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportBackup = async () => {
    const json = JSON.stringify(data, null, 2);
    const stamp = new Date().toISOString().slice(0, 10);
    const ok = await downloadTextFile(`cadangan-perpustakaan-${stamp}.json`, json, 'application/json');
    if (ok) {
      notify('File cadangan JSON berhasil diekspor.');
    } else {
      notify('Gagal menyimpan file cadangan JSON.', 'error');
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = importBackup(text);
      if (!res.ok) notify(res.message, 'error');
    } catch {
      notify('Gagal membaca file cadangan.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleImportBooksFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBooksImport(text, file.name);
      if (!parsed.ok) {
        notify(parsed.message, 'error');
        return;
      }
      importBooks(parsed.items);
    } catch {
      notify('Gagal membaca file database buku.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleImportMembersFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseMembersImport(text, file.name, data.settings.cardValidityYears);
      if (!parsed.ok) {
        notify(parsed.message, 'error');
        return;
      }
      importMembers(parsed.items);
    } catch {
      notify('Gagal membaca file database anggota.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportBooks = async (format: 'json' | 'csv') => {
    const ok = format === 'json' ? await exportBooksJson(data.books) : await exportBooksCsv(data.books);
    if (ok) notify(`Database buku (${format.toUpperCase()}) berhasil diekspor.`);
    else notify('Gagal mengekspor database buku.', 'error');
  };

  const handleExportMembers = async (format: 'json' | 'csv') => {
    const ok = format === 'json' ? await exportMembersJson(data.members) : await exportMembersCsv(data.members);
    if (ok) notify(`Database anggota (${format.toUpperCase()}) berhasil diekspor.`);
    else notify('Gagal mengekspor database anggota.', 'error');
  };

  const previewMember = data.members[0] ?? {
    id: 'preview',
    memberCode: `ANG-${new Date().getFullYear()}-001`,
    name: 'Nadia Putri Rahma',
    group: 'Umum',
    phone: '0812-3456-7890',
    joinedAt: new Date().toISOString().slice(0, 10),
    validUntil: `${new Date().getFullYear() + 3}-12-31`,
    active: true,
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Customization Form */}
        <form
          onSubmit={handleSaveIdentity}
          className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 sm:p-6 space-y-6"
        >
          <div>
            <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Identitas & Logo Perpustakaan
            </h2>
            <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
              Nama dan logo kustom akan tampil di header aplikasi, laporan bulanan, label buku, dan kartu anggota.
            </p>
          </div>

          {/* Logo Picker */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-[#EDF1EF] dark:border-[#263330]">
            <LibraryLogo
              logoDataUrl={data.settings.logoDataUrl}
              logoPreset={data.settings.logoPreset}
              size="xl"
              alt={data.settings.libraryName}
            />

            <div className="space-y-3 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="min-h-[38px] rounded-xl bg-[#E3EEEC] dark:bg-[#1D322E] text-[#1F4F48] dark:text-[#84CBC0] px-3.5 text-xs font-semibold hover:bg-[#D2E4E1] dark:hover:bg-[#26423D] inline-flex items-center gap-1.5"
                >
                  <ImagePlus className="h-4 w-4" />
                  Unggah Logo Sendiri
                </button>
                {data.settings.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => updateSettings({ logoDataUrl: null })}
                    className="min-h-[38px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] px-3 text-xs text-[#52645F] dark:text-[#96AAA4] hover:text-[#A6423D]"
                  >
                    Hapus Gambar
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#879893] mr-1">Ikon bawaan:</span>
                {LOGO_PRESETS.map(({ id, label, Icon }) => {
                  const selected = !data.settings.logoDataUrl && data.settings.logoPreset === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateSettings({ logoPreset: id, logoDataUrl: null })}
                      title={label}
                      className={`h-9 w-9 rounded-lg flex items-center justify-center border transition-colors ${
                        selected
                          ? 'bg-[#2E6B62] text-white border-[#2E6B62] dark:bg-[#5EB0A2] dark:text-[#0E1413] dark:border-[#5EB0A2]'
                          : 'border-[#DFE5E2] dark:border-[#263330] text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Identity Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                Nama Perpustakaan
              </label>
              <input
                type="text"
                value={form.libraryName}
                onChange={(e) => setForm({ ...form, libraryName: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                Nama Pengelola / Admin
              </label>
              <input
                type="text"
                value={form.librarianName}
                onChange={(e) => setForm({ ...form, librarianName: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
              Slogan / Deskripsi Singkat
            </label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
              Alamat Perpustakaan
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
            />
          </div>

          {/* Circulation Policy */}
          <div className="pt-4 border-t border-[#EDF1EF] dark:border-[#263330] space-y-4">
            <h3 className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Aturan Peminjaman & Pengingat
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Durasi Pinjam (hari)
                </label>
                <input
                  type="number"
                  min="1"
                  max="90"
                  value={form.defaultLoanDays}
                  onChange={(e) => setForm({ ...form, defaultLoanDays: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm tabular-nums text-[#1A2623] dark:text-[#E7EFEC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Pengingat H- (hari)
                </label>
                <input
                  type="number"
                  min="0"
                  max="14"
                  value={form.dueSoonDays}
                  onChange={(e) => setForm({ ...form, dueSoonDays: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm tabular-nums text-[#1A2623] dark:text-[#E7EFEC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Maks. Buku / Anggota
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={form.maxBooksPerMember}
                  onChange={(e) => setForm({ ...form, maxBooksPerMember: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm tabular-nums text-[#1A2623] dark:text-[#E7EFEC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Masa Kartu (tahun)
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={form.cardValidityYears}
                  onChange={(e) => setForm({ ...form, cardValidityYears: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm tabular-nums text-[#1A2623] dark:text-[#E7EFEC]"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Estimasi Denda / Hari (Rp, isi 0 untuk nonaktif)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={form.finePerDay}
                  onChange={(e) => setForm({ ...form, finePerDay: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm tabular-nums text-[#1A2623] dark:text-[#E7EFEC]"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-6 text-sm font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] transition-colors"
            >
              Simpan Pengaturan
            </button>
          </div>
        </form>

        {/* Right Column: Live Card Preview + Appearance + Backup */}
        <div className="space-y-5">
          {/* Live Member Card Preview */}
          <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Pratinjau Kartu Anggota
            </h3>
            <MemberCard
              member={previewMember}
              settings={{
                ...data.settings,
                libraryName: form.libraryName || data.settings.libraryName,
                address: form.address || data.settings.address,
              }}
              compact
            />
          </section>

          {/* Theme, Notifications & Sound */}
          <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Tampilan & Aplikasi Offline
            </h3>

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-[#1A2623] dark:text-[#E7EFEC]">Tema Warna</p>
                <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">
                  {theme === 'dark' ? 'Mode Gelap aktif' : 'Mode Terang aktif'}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="min-h-[40px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F5F7F6] dark:bg-[#1D2725] px-3.5 text-xs font-medium text-[#1A2623] dark:text-[#E7EFEC] inline-flex items-center gap-2"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {theme === 'dark' ? 'Terang' : 'Gelap'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#EDF1EF] dark:border-[#263330]">
              <div>
                <p className="text-sm text-[#1A2623] dark:text-[#E7EFEC]">Suara Bip Scanner</p>
                <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">Bunyi saat barcode terbaca</p>
              </div>
              <input
                type="checkbox"
                checked={data.settings.soundEnabled}
                onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
                className="h-5 w-5 accent-[#2E6B62] rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#EDF1EF] dark:border-[#263330]">
              <div>
                <p className="text-sm text-[#1A2623] dark:text-[#E7EFEC]">Notifikasi Tenggat</p>
                <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">
                  {data.settings.notificationsEnabled ? 'Diizinkan peramban' : 'Belum aktif'}
                </p>
              </div>
              <button
                type="button"
                onClick={requestBrowserNotification}
                className="min-h-[38px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] px-3 text-xs font-medium text-[#1A2623] dark:text-[#E7EFEC] inline-flex items-center gap-1.5"
              >
                <Bell className="h-3.5 w-3.5" />
                {data.settings.notificationsEnabled ? 'Aktif' : 'Izinkan'}
              </button>
            </div>

            <PWAInstallButton className="w-full" />
          </section>

          {/* Local Database Export & Import (Handover) */}
          <section className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                Ekspor & Impor Database
              </h3>
              <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-1 leading-relaxed">
                Memudahkan serah terima data ke admin berikutnya. Impor buku atau anggota akan menggabungkan data berdasarkan kode unik tanpa menghapus riwayat pinjaman aktif.
              </p>
            </div>

            {/* Database Buku */}
            <div className="pt-3 border-t border-[#EDF1EF] dark:border-[#263330] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#1A2623] dark:text-[#E7EFEC]">Database Buku</p>
                <span className="text-[11px] text-[#879893] tabular-nums">{data.books.length} judul</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleExportBooks('json')}
                  className="min-h-[38px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] text-[11px] font-semibold text-[#1A2623] dark:text-[#E7EFEC] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center justify-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON
                </button>
                <button
                  type="button"
                  onClick={() => handleExportBooks('csv')}
                  className="min-h-[38px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] text-[11px] font-semibold text-[#1A2623] dark:text-[#E7EFEC] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center justify-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => booksImportRef.current?.click()}
                  className="min-h-[38px] rounded-xl bg-[#E3EEEC] dark:bg-[#1D322E] text-[11px] font-semibold text-[#1F4F48] dark:text-[#84CBC0] hover:bg-[#D2E4E1] dark:hover:bg-[#26423D] inline-flex items-center justify-center gap-1"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Impor
                </button>
              </div>
              <input
                ref={booksImportRef}
                type="file"
                accept=".json,.csv,application/json,text/csv,text/plain"
                onChange={handleImportBooksFile}
                className="hidden"
              />
            </div>

            {/* Database Anggota */}
            <div className="pt-3 border-t border-[#EDF1EF] dark:border-[#263330] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#1A2623] dark:text-[#E7EFEC]">Database Anggota</p>
                <span className="text-[11px] text-[#879893] tabular-nums">{data.members.length} anggota</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleExportMembers('json')}
                  className="min-h-[38px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] text-[11px] font-semibold text-[#1A2623] dark:text-[#E7EFEC] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center justify-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON
                </button>
                <button
                  type="button"
                  onClick={() => handleExportMembers('csv')}
                  className="min-h-[38px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] text-[11px] font-semibold text-[#1A2623] dark:text-[#E7EFEC] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center justify-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => membersImportRef.current?.click()}
                  className="min-h-[38px] rounded-xl bg-[#E3EEEC] dark:bg-[#1D322E] text-[11px] font-semibold text-[#1F4F48] dark:text-[#84CBC0] hover:bg-[#D2E4E1] dark:hover:bg-[#26423D] inline-flex items-center justify-center gap-1"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Impor
                </button>
              </div>
              <input
                ref={membersImportRef}
                type="file"
                accept=".json,.csv,application/json,text/csv,text/plain"
                onChange={handleImportMembersFile}
                className="hidden"
              />
            </div>

            {/* Paket Serah Terima Lengkap */}
            <div className="pt-3 border-t border-[#EDF1EF] dark:border-[#263330] space-y-2">
              <p className="text-xs font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                Paket Lengkap (Buku, Anggota, Pinjaman & Logo)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="min-h-[42px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] text-xs font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Ekspor Lengkap
                </button>
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] text-xs font-semibold text-[#1A2623] dark:text-[#E7EFEC] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center justify-center gap-1.5"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Pulihkan Lengkap
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json,application/json,text/plain"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#EDF1EF] dark:border-[#263330] flex flex-col gap-2">
              <button
                type="button"
                onClick={resetToSampleData}
                className="w-full min-h-[40px] rounded-xl text-xs font-medium text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Muat Ulang Data Contoh
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="w-full min-h-[40px] rounded-xl text-xs font-medium text-[#A6423D] dark:text-[#DF7872] hover:bg-[#FCEFEE] dark:hover:bg-[#2B1A19] inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Kosongkan Semua Data
              </button>
            </div>
          </section>
        </div>
      </div>

      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-6">
            <h3 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
              Kosongkan semua data?
            </h3>
            <p className="mt-2 text-sm text-[#52645F] dark:text-[#96AAA4]">
              Semua daftar buku, anggota, dan riwayat peminjaman akan dihapus dari perangkat ini. Pastikan Anda sudah mengekspor cadangan JSON terlebih dahulu.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[40px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] px-4 text-sm text-[#52645F] dark:text-[#96AAA4]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAllData();
                  setConfirmClear(false);
                }}
                className="min-h-[40px] rounded-xl bg-[#A6423D] text-white px-4 text-sm font-semibold hover:bg-[#8E3530]"
              >
                Ya, Kosongkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
