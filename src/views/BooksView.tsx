import React, { useMemo, useState } from 'react';
import { BookOpen, Camera, Pencil, Plus, Printer, QrCode, Search, Trash2, X } from 'lucide-react';
import { BarcodeSvg } from '../components/BarcodeSvg';
import { BookLabelModal } from '../components/BookLabelModal';
import { CameraScanner } from '../components/CameraScanner';
import { QrCodeImage } from '../components/QrCodeImage';
import { useLibraryStore } from '../hooks/useLibraryStore';
import type { Book } from '../types/library';
import { generateNextBookCode } from '../utils/storage';

interface BookFormState {
  code: string;
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  year: string;
  category: string;
  rackLocation: string;
  totalCopies: string;
  description: string;
}

const DEFAULT_CATEGORIES = [
  'Fiksi Indonesia',
  'Sastra Klasik',
  'Pengembangan Diri',
  'Sejarah & Sains',
  'Teknologi',
  'Komunikasi',
  'Anak & Remaja',
  'Referensi',
];

export function BooksView() {
  const { data, addBook, updateBook, deleteBook, notify } = useLibraryStore();

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [availabilityFilter, setAvailabilityFilter] = useState<'semua' | 'tersedia' | 'habis'>('semua');

  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [scanInForm, setScanInForm] = useState(false);
  const [form, setForm] = useState<BookFormState>({
    code: '',
    isbn: '',
    title: '',
    author: '',
    publisher: '',
    year: String(new Date().getFullYear()),
    category: 'Fiksi Indonesia',
    rackLocation: 'Rak A-01',
    totalCopies: '2',
    description: '',
  });

  const [detailBook, setDetailBook] = useState<Book | null>(null);
  const [labelBooks, setLabelBooks] = useState<Book[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<Book | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(data.books.map((b) => b.category).filter(Boolean));
    return ['Semua', ...Array.from(set).sort()];
  }, [data.books]);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.books.filter((b) => {
      if (categoryFilter !== 'Semua' && b.category !== categoryFilter) return false;
      if (availabilityFilter === 'tersedia' && b.availableCopies <= 0) return false;
      if (availabilityFilter === 'habis' && b.availableCopies > 0) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.rackLocation.toLowerCase().includes(q)
      );
    });
  }, [data.books, query, categoryFilter, availabilityFilter]);

  const openAddForm = () => {
    setEditingBook(null);
    setScanInForm(false);
    setForm({
      code: generateNextBookCode(data.books),
      isbn: '',
      title: '',
      author: '',
      publisher: '',
      year: String(new Date().getFullYear()),
      category: 'Fiksi Indonesia',
      rackLocation: 'Rak A-01',
      totalCopies: '1',
      description: '',
    });
    setFormOpen(true);
  };

  const openEditForm = (book: Book) => {
    setEditingBook(book);
    setScanInForm(false);
    setForm({
      code: book.code,
      isbn: book.isbn,
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      year: String(book.year),
      category: book.category,
      rackLocation: book.rackLocation,
      totalCopies: String(book.totalCopies),
      description: book.description ?? '',
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.author.trim()) {
      notify('Judul dan penulis buku wajib diisi.', 'warning');
      return;
    }
    const payload = {
      code: form.code.trim() || generateNextBookCode(data.books),
      isbn: form.isbn.trim() || '-',
      title: form.title.trim(),
      author: form.author.trim(),
      publisher: form.publisher.trim() || '-',
      year: parseInt(form.year, 10) || new Date().getFullYear(),
      category: form.category.trim() || 'Umum',
      rackLocation: form.rackLocation.trim() || 'Rak Umum',
      totalCopies: Math.max(1, parseInt(form.totalCopies, 10) || 1),
      description: form.description.trim() || undefined,
    };

    if (editingBook) {
      const res = updateBook(editingBook.id, payload);
      if (!res.ok) {
        notify(res.message, 'error');
        return;
      }
    } else {
      addBook(payload);
    }
    setFormOpen(false);
    setScanInForm(false);
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-[#879893] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul, penulis, kode, ISBN, atau rak..."
            className="w-full min-h-[44px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-white dark:bg-[#151D1B] pl-10 pr-4 text-sm text-[#1A2623] dark:text-[#E7EFEC] placeholder:text-[#879893] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLabelBooks(filteredBooks)}
            disabled={filteredBooks.length === 0}
            className="min-h-[44px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-white dark:bg-[#151D1B] text-[#1A2623] dark:text-[#E7EFEC] px-4 text-sm font-medium hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center gap-2 disabled:opacity-40 whitespace-nowrap transition-colors"
          >
            <Printer className="h-4 w-4" />
            Cetak Label ({filteredBooks.length})
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="min-h-[44px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-4 text-sm font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Plus className="h-4 w-4" />
            Tambah Buku
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413]'
                  : 'bg-[#E8EEEC]/70 dark:bg-[#1A2422] text-[#52645F] dark:text-[#96AAA4] hover:text-[#1A2623] dark:hover:text-[#E7EFEC]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-[#E8EEEC] dark:bg-[#1A2422] self-start shrink-0">
          {(
            [
              ['semua', 'Semua'],
              ['tersedia', 'Tersedia'],
              ['habis', 'Habis'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setAvailabilityFilter(val)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                availabilityFilter === val
                  ? 'bg-white dark:bg-[#2E6B62] text-[#1A2623] dark:text-white shadow-xs'
                  : 'text-[#52645F] dark:text-[#96AAA4]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Book List Grid */}
      {filteredBooks.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] py-16 px-5 text-center">
          <BookOpen className="h-9 w-9 mx-auto text-[#96AAA4]" />
          <p className="mt-3 text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC]">
            Tidak ada buku yang cocok
          </p>
          <p className="mt-1 text-xs text-[#52645F] dark:text-[#96AAA4]">
            Coba ubah kata kunci pencarian atau tambahkan judul buku baru.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredBooks.map((book) => {
            const isAvailable = book.availableCopies > 0;
            return (
              <article
                key={book.id}
                className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 flex flex-col justify-between gap-4 hover:border-[#BFCBC6] dark:hover:border-[#344642] transition-colors"
              >
                <div>
                  <p className="text-xs text-[#52645F] dark:text-[#96AAA4] truncate">
                    {book.category} · {book.rackLocation} · <span className="font-mono">{book.code}</span>
                  </p>
                  <h3 className="mt-1.5 font-display text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC] line-clamp-2">
                    {book.title}
                  </h3>
                  <p className="mt-0.5 text-sm text-[#52645F] dark:text-[#96AAA4] truncate">
                    {book.author} · {book.year}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#EDF1EF] dark:border-[#263330] flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-medium tabular-nums ${
                      isAvailable
                        ? 'text-[#2E6B62] dark:text-[#5EB0A2]'
                        : 'text-[#A6423D] dark:text-[#DF7872]'
                    }`}
                  >
                    {isAvailable ? `Tersedia ${book.availableCopies}/${book.totalCopies}` : `Sedang dipinjam semua (${book.totalCopies})`}
                  </span>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDetailBook(book)}
                      title="Lihat Barcode & QR"
                      className="h-9 w-9 rounded-lg flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] hover:text-[#2E6B62] dark:hover:text-[#5EB0A2] transition-colors"
                    >
                      <QrCode className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(book)}
                      title="Edit buku"
                      className="h-9 w-9 rounded-lg flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] hover:text-[#1A2623] dark:hover:text-[#E7EFEC] transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(book)}
                      title="Hapus buku"
                      className="h-9 w-9 rounded-lg flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#FCEFEE] dark:hover:bg-[#2B1A19] hover:text-[#A6423D] dark:hover:text-[#DF7872] transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Book Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4 no-print">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EDF1EF] dark:border-[#263330] flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                {editingBook ? 'Edit Data Buku' : 'Tambah Buku Baru'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setScanInForm(false);
                }}
                aria-label="Tutup"
                className="h-9 w-9 rounded-lg flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {scanInForm && (
                <CameraScanner
                  active={scanInForm}
                  onClose={() => setScanInForm(false)}
                  hintText="Arahkan ke barcode ISBN di sampul belakang buku"
                  onScan={(code) => {
                    setForm((prev) => ({ ...prev, isbn: code }));
                    setScanInForm(false);
                    notify(`ISBN terdeteksi: ${code}`);
                  }}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    Kode Barcode Unik
                  </label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm font-mono text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    ISBN (opsional)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={form.isbn}
                      onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                      placeholder="978-..."
                      className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm font-mono text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                    />
                    <button
                      type="button"
                      onClick={() => setScanInForm((v) => !v)}
                      title="Pindai barcode ISBN dengan kamera"
                      className="h-[42px] w-[42px] shrink-0 rounded-xl border border-[#DFE5E2] dark:border-[#263330] flex items-center justify-center text-[#2E6B62] dark:text-[#5EB0A2] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]"
                    >
                      <Camera className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Judul Buku *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Contoh: Bumi Manusia"
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    Penulis *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    Penerbit
                  </label>
                  <input
                    type="text"
                    value={form.publisher}
                    onChange={(e) => setForm({ ...form, publisher: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    Kategori
                  </label>
                  <input
                    list="kategori-buku-list"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                  <datalist id="kategori-buku-list">
                    {DEFAULT_CATEGORIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    Tahun
                  </label>
                  <input
                    type="number"
                    min="1800"
                    max="2100"
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm tabular-nums text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    Jumlah Stok
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="999"
                    value={form.totalCopies}
                    onChange={(e) => setForm({ ...form, totalCopies: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm tabular-nums text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Lokasi Rak
                </label>
                <input
                  type="text"
                  value={form.rackLocation}
                  onChange={(e) => setForm({ ...form, rackLocation: e.target.value })}
                  placeholder="Contoh: Rak A-02"
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Ringkasan Singkat (opsional)
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] p-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#EDF1EF] dark:border-[#263330] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setScanInForm(false);
                }}
                className="min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] px-4 text-sm font-medium text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-5 text-sm font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4]"
              >
                {editingBook ? 'Simpan Perubahan' : 'Tambahkan Buku'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Book Barcode & QR Detail Modal */}
      {detailBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 no-print"
          onClick={() => setDetailBook(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-[#52645F] dark:text-[#96AAA4]">
                  {detailBook.category} · {detailBook.rackLocation}
                </p>
                <h3 className="mt-1 font-display text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                  {detailBook.title}
                </h3>
                <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
                  {detailBook.author} · {detailBook.publisher} ({detailBook.year})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailBook(null)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-[#52645F] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 rounded-xl bg-white border border-[#DFE5E2] p-4 flex flex-col items-center gap-3">
              <QrCodeImage value={detailBook.code} size={116} />
              <BarcodeSvg value={detailBook.code} height={40} width={1.6} lineColor="#142220" background="#FFFFFF" />
              {detailBook.isbn !== '-' && (
                <p className="text-[11px] font-mono text-[#52645F]">ISBN: {detailBook.isbn}</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                const target = detailBook;
                setDetailBook(null);
                setLabelBooks([target]);
              }}
              className="mt-4 w-full min-h-[44px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] text-sm font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] flex items-center justify-center gap-2"
            >
              <Printer className="h-4 w-4" />
              Cetak Label Buku Ini
            </button>
          </div>
        </div>
      )}

      {/* Printable Label Sheet */}
      {labelBooks.length > 0 && (
        <BookLabelModal books={labelBooks} settings={data.settings} onClose={() => setLabelBooks([])} />
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-6">
            <h3 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">Hapus buku ini?</h3>
            <p className="mt-2 text-sm text-[#52645F] dark:text-[#96AAA4]">
              "{confirmDelete.title}" akan dihapus dari katalog lokal perangkat Anda.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[40px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] px-4 text-sm text-[#52645F] dark:text-[#96AAA4]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = deleteBook(confirmDelete.id);
                  if (!res.ok) notify(res.message, 'error');
                  setConfirmDelete(null);
                }}
                className="min-h-[40px] rounded-xl bg-[#A6423D] text-white px-4 text-sm font-semibold hover:bg-[#8E3530]"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
