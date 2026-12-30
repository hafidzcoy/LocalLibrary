import React, { useMemo, useState } from 'react';
import { CreditCard, FileDown, Pencil, Plus, Printer, Search, Trash2, Users, X } from 'lucide-react';
import { MemberCard } from '../components/MemberCard';
import { useLibraryStore } from '../hooks/useLibraryStore';
import type { Member } from '../types/library';
import { addDaysISO, formatDateID, todayISO } from '../utils/dateUtils';
import { exportMemberCardsPdf, exportMembersListPdf } from '../utils/pdfExport';
import { generateNextMemberCode } from '../utils/storage';

interface MemberFormState {
  memberCode: string;
  name: string;
  group: string;
  phone: string;
  email: string;
  address: string;
  validUntil: string;
  active: boolean;
}

export function MembersView() {
  const { data, addMember, updateMember, deleteMember, notify } = useLibraryStore();

  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [form, setForm] = useState<MemberFormState>({
    memberCode: '',
    name: '',
    group: '',
    phone: '',
    email: '',
    address: '',
    validUntil: '',
    active: true,
  });

  const [printTargets, setPrintTargets] = useState<Member[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<Member | null>(null);
  const [exportingPdf, setExportingPdf] = useState<'list' | 'cards' | null>(null);

  const activeLoanCountByMember = useMemo(() => {
    const map = new Map<string, number>();
    for (const loan of data.loans) {
      if (loan.status === 'dipinjam') {
        map.set(loan.memberId, (map.get(loan.memberId) ?? 0) + 1);
      }
    }
    return map;
  }, [data.loans]);

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.members;
    return data.members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        m.group.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q)
    );
  }, [data.members, query]);

  const openAddForm = () => {
    setEditingMember(null);
    setForm({
      memberCode: generateNextMemberCode(data.members),
      name: '',
      group: 'Umum',
      phone: '',
      email: '',
      address: '',
      validUntil: addDaysISO(todayISO(), data.settings.cardValidityYears * 365),
      active: true,
    });
    setFormOpen(true);
  };

  const openEditForm = (member: Member) => {
    setEditingMember(member);
    setForm({
      memberCode: member.memberCode,
      name: member.name,
      group: member.group,
      phone: member.phone,
      email: member.email ?? '',
      address: member.address ?? '',
      validUntil: member.validUntil,
      active: member.active,
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      notify('Nama anggota wajib diisi.', 'warning');
      return;
    }
    const payload = {
      memberCode: form.memberCode.trim() || generateNextMemberCode(data.members),
      name: form.name.trim(),
      group: form.group.trim() || 'Umum',
      phone: form.phone.trim() || '-',
      email: form.email.trim() || undefined,
      address: form.address.trim() || undefined,
      validUntil: form.validUntil || addDaysISO(todayISO(), data.settings.cardValidityYears * 365),
      active: form.active,
    };
    if (editingMember) {
      updateMember(editingMember.id, payload);
    } else {
      addMember(payload);
    }
    setFormOpen(false);
  };

  const handleSaveListPdf = async () => {
    if (filteredMembers.length === 0 || exportingPdf) return;
    setExportingPdf('list');
    try {
      const ok = await exportMembersListPdf(filteredMembers, activeLoanCountByMember, data.settings);
      if (ok) {
        notify('PDF daftar anggota siap disimpan atau dibagikan.');
      } else {
        notify('Gagal membuat file PDF daftar anggota.', 'error');
      }
    } catch {
      notify('Gagal membuat file PDF daftar anggota.', 'error');
    } finally {
      setExportingPdf(null);
    }
  };

  const handleSaveCardsPdf = async (targets: Member[]) => {
    if (targets.length === 0 || exportingPdf) return;
    setExportingPdf('cards');
    try {
      const ok = await exportMemberCardsPdf(targets, data.settings);
      if (ok) {
        notify(
          targets.length === 1
            ? `PDF kartu ${targets[0].name} siap disimpan.`
            : `PDF ${targets.length} kartu anggota siap disimpan.`
        );
      } else {
        notify('Gagal membuat file PDF kartu anggota.', 'error');
      }
    } catch {
      notify('Gagal membuat file PDF kartu anggota.', 'error');
    } finally {
      setExportingPdf(null);
    }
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
            placeholder="Cari nama, ID anggota, kelompok, atau telepon..."
            className="w-full min-h-[44px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-white dark:bg-[#151D1B] pl-10 pr-4 text-sm text-[#1A2623] dark:text-[#E7EFEC] placeholder:text-[#879893] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filteredMembers.length === 0 || exportingPdf !== null}
            onClick={handleSaveListPdf}
            className="min-h-[44px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-white dark:bg-[#151D1B] text-[#1A2623] dark:text-[#E7EFEC] px-4 text-sm font-medium hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center gap-2 disabled:opacity-40 whitespace-nowrap transition-colors"
          >
            <FileDown className="h-4 w-4 text-[#2E6B62] dark:text-[#5EB0A2]" />
            {exportingPdf === 'list' ? 'Membuat PDF...' : 'Simpan PDF Daftar'}
          </button>
          <button
            type="button"
            disabled={filteredMembers.length === 0}
            onClick={() => setPrintTargets(filteredMembers)}
            className="min-h-[44px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-white dark:bg-[#151D1B] text-[#1A2623] dark:text-[#E7EFEC] px-4 text-sm font-medium hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center gap-2 disabled:opacity-40 whitespace-nowrap transition-colors"
          >
            <Printer className="h-4 w-4" />
            Kartu ({filteredMembers.length})
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="min-h-[44px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-4 text-sm font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Plus className="h-4 w-4" />
            Tambah Anggota
          </button>
        </div>
      </div>

      {/* Member Cards Directory Grid */}
      {filteredMembers.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] py-16 px-5 text-center">
          <Users className="h-9 w-9 mx-auto text-[#96AAA4]" />
          <p className="mt-3 text-sm font-medium text-[#1A2623] dark:text-[#E7EFEC]">
            Belum ada anggota ditemukan
          </p>
          <p className="mt-1 text-xs text-[#52645F] dark:text-[#96AAA4]">
            Tambahkan anggota baru untuk membuat ID unik dan mencetak kartu berbarcode.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredMembers.map((member) => {
            const loanCount = activeLoanCountByMember.get(member.id) ?? 0;
            const initials = member.name
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() ?? '')
              .join('');

            return (
              <article
                key={member.id}
                className="rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="h-11 w-11 rounded-2xl bg-[#E3EEEC] dark:bg-[#1A2E2B] text-[#2E6B62] dark:text-[#5EB0A2] font-display font-semibold text-sm flex items-center justify-center shrink-0">
                    {initials || 'AG'}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC] truncate">
                      {member.name}
                    </h3>
                    <p className="text-xs font-mono text-[#2E6B62] dark:text-[#5EB0A2] mt-0.5 tabular-nums">
                      {member.memberCode}
                    </p>
                    <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-1 truncate">
                      {member.group} · {member.phone}
                    </p>
                    <p className="text-xs text-[#879893] mt-0.5 tabular-nums">
                      Berlaku s.d. {formatDateID(member.validUntil)} · {member.active ? 'Aktif' : 'Nonaktif'}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EDF1EF] dark:border-[#263330] flex items-center justify-between gap-2">
                  <span className="text-xs text-[#52645F] dark:text-[#96AAA4] tabular-nums">
                    {loanCount > 0 ? `${loanCount} buku dipinjam` : 'Tidak ada pinjaman'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPrintTargets([member])}
                      title="Lihat & Cetak Kartu Anggota"
                      className="min-h-[36px] rounded-lg bg-[#E3EEEC] dark:bg-[#1D322E] text-[#1F4F48] dark:text-[#84CBC0] px-2.5 text-xs font-semibold hover:bg-[#D2E4E1] dark:hover:bg-[#26423D] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      Kartu
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(member)}
                      title="Edit anggota"
                      className="h-9 w-9 rounded-lg flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] hover:text-[#1A2623] dark:hover:text-[#E7EFEC]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(member)}
                      title="Hapus anggota"
                      className="h-9 w-9 rounded-lg flex items-center justify-center text-[#52645F] dark:text-[#96AAA4] hover:bg-[#FCEFEE] dark:hover:bg-[#2B1A19] hover:text-[#A6423D] dark:hover:text-[#DF7872]"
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

      {/* Add / Edit Member Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4 no-print">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EDF1EF] dark:border-[#263330] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">
                {editingMember ? 'Edit Data Anggota' : 'Daftar Anggota Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="h-9 w-9 rounded-lg flex items-center justify-center text-[#52645F] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    ID Anggota Unik (Barcode)
                  </label>
                  <input
                    type="text"
                    value={form.memberCode}
                    onChange={(e) => setForm({ ...form, memberCode: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm font-mono text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    Berlaku Hingga
                  </label>
                  <input
                    type="date"
                    value={form.validUntil}
                    onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm tabular-nums text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Nadia Putri Rahma"
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    Kelas / Instansi / Kelompok
                  </label>
                  <input
                    type="text"
                    value={form.group}
                    onChange={(e) => setForm({ ...form, group: e.target.value })}
                    placeholder="Contoh: Pelajar · Kelas XI"
                    className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                    Nomor Telepon / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="0812-..."
                    className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Email (opsional)
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52645F] dark:text-[#96AAA4] mb-1">
                  Alamat (opsional)
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] bg-[#F8FAF9] dark:bg-[#0E1413] px-3 text-sm text-[#1A2623] dark:text-[#E7EFEC] focus:outline-none focus:ring-2 focus:ring-[#2E6B62]/25"
                />
              </div>

              <label className="flex items-center gap-3 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="h-4 w-4 accent-[#2E6B62] rounded"
                />
                <span className="text-sm text-[#1A2623] dark:text-[#E7EFEC]">
                  Keanggotaan aktif (dapat meminjam buku)
                </span>
              </label>
            </div>

            <div className="px-5 py-4 border-t border-[#EDF1EF] dark:border-[#263330] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-h-[42px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] px-4 text-sm text-[#52645F] dark:text-[#96AAA4]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-5 text-sm font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4]"
              >
                {editingMember ? 'Simpan Perubahan' : 'Simpan Anggota'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Member Card Modal (Single or Batch) */}
      {printTargets.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DFE5E2] dark:border-[#263330] flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC] truncate">
                  {printTargets.length === 1
                    ? `Kartu Anggota — ${printTargets[0].name}`
                    : `Cetak Massal Kartu Anggota (${printTargets.length})`}
                </h2>
                <p className="text-xs text-[#52645F] dark:text-[#96AAA4] mt-0.5">
                  Ukuran standar CR80 (85,6 × 54 mm) lengkap dengan ID unik, QR code, dan barcode siap pindai.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={exportingPdf !== null}
                  onClick={() => handleSaveCardsPdf(printTargets)}
                  className="min-h-[40px] rounded-xl bg-[#2E6B62] text-white dark:bg-[#5EB0A2] dark:text-[#0E1413] px-4 text-xs font-semibold hover:bg-[#24554E] dark:hover:bg-[#74C1B4] inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
                >
                  <FileDown className="h-4 w-4" />
                  {exportingPdf === 'cards' ? 'Membuat PDF...' : 'Simpan PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[40px] rounded-xl border border-[#DFE5E2] dark:border-[#263330] text-[#1A2623] dark:text-[#E7EFEC] px-3.5 text-xs font-medium hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" />
                  Cetak
                </button>
                <button
                  type="button"
                  onClick={() => setPrintTargets([])}
                  aria-label="Tutup"
                  className="h-10 w-10 rounded-xl flex items-center justify-center text-[#52645F] hover:bg-[#EDF1EF] dark:hover:bg-[#1D2725]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-[#EEF2F0] dark:bg-[#0E1413]">
              <div
                className={
                  printTargets.length === 1
                    ? 'flex justify-center'
                    : 'print-card-grid grid grid-cols-1 sm:grid-cols-2 gap-6 justify-items-center'
                }
              >
                {printTargets.map((m) => (
                  <MemberCard key={m.id} member={m} settings={data.settings} compact={printTargets.length > 1} />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#151D1B] border border-[#DFE5E2] dark:border-[#263330] p-6">
            <h3 className="text-base font-semibold text-[#1A2623] dark:text-[#E7EFEC]">Hapus anggota ini?</h3>
            <p className="mt-2 text-sm text-[#52645F] dark:text-[#96AAA4]">
              Data anggota "{confirmDelete.name}" akan dihapus dari daftar lokal.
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
                  const res = deleteMember(confirmDelete.id);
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
