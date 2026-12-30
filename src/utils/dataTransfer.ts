import type { Book, Member } from '../types/library';
import { addDaysISO, todayISO } from './dateUtils';
import { downloadTextFile } from './storage';

function escapeCsvCell(val: string | number | undefined): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseCsvRows(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
}

function pickField(record: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    const v = record[k];
    if (v !== undefined && v !== '') return v.trim();
  }
  return '';
}

export async function exportBooksJson(books: Book[]): Promise<boolean> {
  const stamp = todayISO();
  const payload = {
    type: 'pustakaloka-books',
    version: 1,
    exportedAt: new Date().toISOString(),
    total: books.length,
    books,
  };
  return downloadTextFile(`database-buku-${stamp}.json`, JSON.stringify(payload, null, 2), 'application/json');
}

export async function exportBooksCsv(books: Book[]): Promise<boolean> {
  const stamp = todayISO();
  const headers = [
    'kode',
    'isbn',
    'judul',
    'penulis',
    'penerbit',
    'tahun',
    'kategori',
    'rak',
    'total_eksemplar',
    'deskripsi',
  ];
  const lines = books.map((b) =>
    [
      escapeCsvCell(b.code),
      escapeCsvCell(b.isbn),
      escapeCsvCell(b.title),
      escapeCsvCell(b.author),
      escapeCsvCell(b.publisher),
      escapeCsvCell(b.year),
      escapeCsvCell(b.category),
      escapeCsvCell(b.rackLocation),
      escapeCsvCell(b.totalCopies),
      escapeCsvCell(b.description ?? ''),
    ].join(',')
  );
  const csv = '\uFEFF' + [headers.join(','), ...lines].join('\n');
  return downloadTextFile(`database-buku-${stamp}.csv`, csv, 'text/csv;charset=utf-8;');
}

export async function exportMembersJson(members: Member[]): Promise<boolean> {
  const stamp = todayISO();
  const payload = {
    type: 'pustakaloka-members',
    version: 1,
    exportedAt: new Date().toISOString(),
    total: members.length,
    members,
  };
  return downloadTextFile(`database-anggota-${stamp}.json`, JSON.stringify(payload, null, 2), 'application/json');
}

export async function exportMembersCsv(members: Member[]): Promise<boolean> {
  const stamp = todayISO();
  const headers = [
    'id_anggota',
    'nama',
    'kelompok',
    'telepon',
    'email',
    'alamat',
    'tgl_daftar',
    'berlaku_hingga',
    'status',
  ];
  const lines = members.map((m) =>
    [
      escapeCsvCell(m.memberCode),
      escapeCsvCell(m.name),
      escapeCsvCell(m.group),
      escapeCsvCell(m.phone),
      escapeCsvCell(m.email ?? ''),
      escapeCsvCell(m.address ?? ''),
      escapeCsvCell(m.joinedAt),
      escapeCsvCell(m.validUntil),
      escapeCsvCell(m.active ? 'aktif' : 'nonaktif'),
    ].join(',')
  );
  const csv = '\uFEFF' + [headers.join(','), ...lines].join('\n');
  return downloadTextFile(`database-anggota-${stamp}.csv`, csv, 'text/csv;charset=utf-8;');
}

export type ImportedBookDraft = Omit<Book, 'id' | 'availableCopies' | 'createdAt'> & {
  createdAt?: string;
};

export type ImportedMemberDraft = Omit<Member, 'id' | 'joinedAt' | 'validUntil'> & {
  joinedAt?: string;
  validUntil?: string;
};

export function parseBooksImport(rawText: string, filename: string): { ok: true; items: ImportedBookDraft[] } | { ok: false; message: string } {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return { ok: false, message: 'File kosong atau tidak dapat dibaca.' };

  const looksJson = filename.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[');
  if (looksJson) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { books?: unknown }).books)
          ? (parsed as { books: unknown[] }).books
          : null;
      if (!list) {
        return { ok: false, message: 'Format JSON buku tidak dikenali.' };
      }

      const items: ImportedBookDraft[] = [];
      for (const entry of list) {
        if (!entry || typeof entry !== 'object') continue;
        const r = entry as Record<string, unknown>;
        const title = String(r.title ?? r.judul ?? '').trim();
        const author = String(r.author ?? r.penulis ?? '').trim();
        const code = String(r.code ?? r.kode ?? '').trim();
        if (!title) continue;
        items.push({
          code,
          isbn: String(r.isbn ?? '-').trim() || '-',
          title,
          author: author || 'Anonim',
          publisher: String(r.publisher ?? r.penerbit ?? '-').trim() || '-',
          year: Number(r.year ?? r.tahun) || new Date().getFullYear(),
          category: String(r.category ?? r.kategori ?? 'Umum').trim() || 'Umum',
          rackLocation: String(r.rackLocation ?? r.rak ?? 'Rak Umum').trim() || 'Rak Umum',
          totalCopies: Math.max(1, Math.floor(Number(r.totalCopies ?? r.total_eksemplar ?? 1) || 1)),
          description: r.description ? String(r.description).trim() : undefined,
          createdAt: typeof r.createdAt === 'string' ? r.createdAt : undefined,
        });
      }

      if (items.length === 0) return { ok: false, message: 'Tidak ada data buku valid di dalam file.' };
      return { ok: true, items };
    } catch {
      return { ok: false, message: 'File JSON buku tidak valid atau rusak.' };
    }
  }

  // CSV mode
  const rows = parseCsvRows(trimmed);
  if (rows.length < 2) {
    return { ok: false, message: 'File CSV buku harus memiliki baris header dan minimal 1 baris data.' };
  }
  const headers = rows[0].map(normalizeHeader);
  const items: ImportedBookDraft[] = [];

  for (let i = 1; i < rows.length; i++) {
    const rec: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      rec[headers[c]] = rows[i][c] ?? '';
    }
    const title = pickField(rec, ['judul', 'title', 'judul_buku']);
    if (!title) continue;
    const copiesRaw = pickField(rec, ['total_eksemplar', 'stok', 'jumlah', 'copies', 'totalcopies']);
    const yearRaw = pickField(rec, ['tahun', 'year', 'tahun_terbit']);
    items.push({
      code: pickField(rec, ['kode', 'code', 'kode_buku', 'barcode']),
      isbn: pickField(rec, ['isbn']) || '-',
      title,
      author: pickField(rec, ['penulis', 'author', 'pengarang']) || 'Anonim',
      publisher: pickField(rec, ['penerbit', 'publisher']) || '-',
      year: parseInt(yearRaw, 10) || new Date().getFullYear(),
      category: pickField(rec, ['kategori', 'category']) || 'Umum',
      rackLocation: pickField(rec, ['rak', 'lokasi_rak', 'racklocation', 'rack']) || 'Rak Umum',
      totalCopies: Math.max(1, parseInt(copiesRaw, 10) || 1),
      description: pickField(rec, ['deskripsi', 'description', 'ringkasan']) || undefined,
    });
  }

  if (items.length === 0) return { ok: false, message: 'Tidak ada baris buku yang valid ditemukan di CSV.' };
  return { ok: true, items };
}

export function parseMembersImport(
  rawText: string,
  filename: string,
  defaultValidityYears: number
): { ok: true; items: ImportedMemberDraft[] } | { ok: false; message: string } {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return { ok: false, message: 'File kosong atau tidak dapat dibaca.' };

  const looksJson = filename.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[');
  const fallbackValidUntil = addDaysISO(todayISO(), defaultValidityYears * 365);

  if (looksJson) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { members?: unknown }).members)
          ? (parsed as { members: unknown[] }).members
          : null;
      if (!list) {
        return { ok: false, message: 'Format JSON anggota tidak dikenali.' };
      }

      const items: ImportedMemberDraft[] = [];
      for (const entry of list) {
        if (!entry || typeof entry !== 'object') continue;
        const r = entry as Record<string, unknown>;
        const name = String(r.name ?? r.nama ?? '').trim();
        if (!name) continue;
        const statusVal = r.active ?? r.status;
        const isActive =
          typeof statusVal === 'boolean'
            ? statusVal
            : String(statusVal ?? 'aktif').toLowerCase() !== 'nonaktif' &&
              String(statusVal ?? 'true').toLowerCase() !== 'false';

        items.push({
          memberCode: String(r.memberCode ?? r.id_anggota ?? '').trim(),
          name,
          group: String(r.group ?? r.kelompok ?? 'Umum').trim() || 'Umum',
          phone: String(r.phone ?? r.telepon ?? '-').trim() || '-',
          email: r.email ? String(r.email).trim() : undefined,
          address: r.address || r.alamat ? String(r.address ?? r.alamat).trim() : undefined,
          joinedAt: typeof r.joinedAt === 'string' && r.joinedAt ? r.joinedAt : undefined,
          validUntil:
            typeof r.validUntil === 'string' && r.validUntil ? r.validUntil : fallbackValidUntil,
          active: isActive,
        });
      }

      if (items.length === 0) return { ok: false, message: 'Tidak ada data anggota valid di dalam file.' };
      return { ok: true, items };
    } catch {
      return { ok: false, message: 'File JSON anggota tidak valid atau rusak.' };
    }
  }

  // CSV mode
  const rows = parseCsvRows(trimmed);
  if (rows.length < 2) {
    return { ok: false, message: 'File CSV anggota harus memiliki baris header dan minimal 1 baris data.' };
  }
  const headers = rows[0].map(normalizeHeader);
  const items: ImportedMemberDraft[] = [];

  for (let i = 1; i < rows.length; i++) {
    const rec: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      rec[headers[c]] = rows[i][c] ?? '';
    }
    const name = pickField(rec, ['nama', 'name', 'nama_lengkap']);
    if (!name) continue;
    const statusStr = pickField(rec, ['status', 'active']).toLowerCase();
    const isActive = statusStr !== 'nonaktif' && statusStr !== 'false' && statusStr !== 'tidak aktif';

    items.push({
      memberCode: pickField(rec, ['id_anggota', 'membercode', 'kode_anggota', 'id']),
      name,
      group: pickField(rec, ['kelompok', 'group', 'kelas', 'instansi']) || 'Umum',
      phone: pickField(rec, ['telepon', 'phone', 'hp', 'no_hp', 'whatsapp']) || '-',
      email: pickField(rec, ['email']) || undefined,
      address: pickField(rec, ['alamat', 'address']) || undefined,
      joinedAt: pickField(rec, ['tgl_daftar', 'joinedat']) || undefined,
      validUntil: pickField(rec, ['berlaku_hingga', 'validuntil', 'masa_berlaku']) || fallbackValidUntil,
      active: isActive,
    });
  }

  if (items.length === 0) return { ok: false, message: 'Tidak ada baris anggota yang valid ditemukan di CSV.' };
  return { ok: true, items };
}
