import JsBarcode from 'jsbarcode';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { LibrarySettings, Member } from '../types/library';
import { formatDateID } from './dateUtils';
import { saveBinaryBase64File } from './storage';

const SAGE_RGB: [number, number, number] = [46, 107, 98]; // #2E6B62
const SAGE_SOFT_RGB: [number, number, number] = [227, 238, 236]; // #E3EEEC
const INK_RGB: [number, number, number] = [26, 38, 35]; // #1A2623
const DARK_CODE_RGB: [number, number, number] = [20, 34, 32]; // #142220
const MUTED_RGB: [number, number, number] = [82, 100, 95]; // #52645F
const LIGHT_MUTED_RGB: [number, number, number] = [135, 152, 147]; // #879893
const BORDER_RGB: [number, number, number] = [207, 217, 213]; // #CFD9D5
const SURFACE_RGB: [number, number, number] = [248, 250, 249]; // #F8FAF9
const STRIPE_RGB: [number, number, number] = [244, 247, 246]; // #F4F7F6
const OVERDUE_RGB: [number, number, number] = [166, 66, 61]; // #A6423D

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'perpustakaan'
  );
}

function getInitials(name: string): string {
  const res = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  return res || 'AG';
}

function detectImageFormat(dataUrl: string): 'PNG' | 'JPEG' {
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return 'JPEG';
  }
  return 'PNG';
}

/**
 * Draws a crisp, pure-vector QR code directly in jsPDF (no canvas, no PNG, near-zero RAM).
 * Adjacent horizontal dark modules are merged into single rect calls to minimize PDF size.
 */
function drawVectorQrCode(doc: jsPDF, value: string, x: number, y: number, size: number): boolean {
  const cleanValue = value.trim();
  if (!cleanValue) return false;
  try {
    const qr = QRCode.create(cleanValue, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    if (!count) return false;

    const quietModules = 1;
    const totalModules = count + quietModules * 2;
    const modSize = size / totalModules;

    // White quiet zone background
    doc.setFillColor(255, 255, 255);
    doc.rect(x, y, size, size, 'F');

    doc.setFillColor(...DARK_CODE_RGB);
    for (let row = 0; row < count; row++) {
      let col = 0;
      while (col < count) {
        if (qr.modules.get(row, col)) {
          const startCol = col;
          while (col < count && qr.modules.get(row, col)) {
            col++;
          }
          const runLen = col - startCol;
          doc.rect(
            x + (startCol + quietModules) * modSize,
            y + (row + quietModules) * modSize,
            runLen * modSize + 0.01,
            modSize + 0.01,
            'F'
          );
        } else {
          col++;
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

interface JsBarcodeEncoded {
  encodings?: Array<{ data?: string; text?: string }>;
}

/**
 * Draws a crisp, pure-vector Code128 barcode directly in jsPDF using JsBarcode's
 * DOM-free binary encoder (no canvas, no PNG, near-zero RAM, infinitely sharp print).
 */
function drawVectorBarcode(
  doc: jsPDF,
  value: string,
  x: number,
  y: number,
  width: number,
  height: number,
  options?: { showValue?: boolean; fontSize?: number; background?: [number, number, number] }
): boolean {
  const cleanValue = value.trim();
  if (!cleanValue) return false;

  try {
    const holder: JsBarcodeEncoded = {};
    JsBarcode(holder as unknown as object, cleanValue, { format: 'CODE128' });
    const bits = holder.encodings?.[0]?.data;
    if (!bits || bits.length === 0) return false;

    const showValue = options?.showValue ?? false;
    const fontSize = options?.fontSize ?? 6.2;
    const textAreaH = showValue ? Math.max(3.2, fontSize * 0.56) : 0;
    const barsH = Math.max(2, height - textAreaH);

    if (options?.background) {
      doc.setFillColor(...options.background);
      doc.rect(x, y, width, height, 'F');
    }

    const quietModules = 4;
    const totalModules = bits.length + quietModules * 2;
    const modW = width / totalModules;

    doc.setFillColor(...DARK_CODE_RGB);
    let i = 0;
    while (i < bits.length) {
      if (bits[i] === '1') {
        const start = i;
        while (i < bits.length && bits[i] === '1') i++;
        const runLen = i - start;
        doc.rect(x + (start + quietModules) * modW, y, runLen * modW + 0.008, barsH, 'F');
      } else {
        i++;
      }
    }

    if (showValue) {
      doc.setFont('courier', 'bold');
      doc.setFontSize(fontSize);
      doc.setTextColor(...DARK_CODE_RGB);
      doc.text(cleanValue, x + width / 2, y + height - 0.5, { align: 'center' });
    }
    return true;
  } catch {
    return false;
  }
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

function drawLibraryEmblem(doc: jsPDF, x: number, y: number, size: number, inverted = true): void {
  if (inverted) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(255, 255, 255);
  } else {
    doc.setFillColor(...SAGE_RGB);
    doc.setDrawColor(...SAGE_RGB);
  }

  doc.roundedRect(x, y, size, size, size * 0.22, size * 0.22, inverted ? 'S' : 'F');

  // Minimal open-book emblem inside the box
  const pad = size * 0.24;
  const cx = x + size / 2;
  const top = y + pad * 1.1;
  const bottom = y + size - pad * 1.05;
  const left = x + pad;
  const right = x + size - pad;

  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(size * 0.065);
  doc.rect(left, top, (right - left) / 2 - size * 0.025, bottom - top, 'S');
  doc.rect(cx + size * 0.025, top, (right - left) / 2 - size * 0.025, bottom - top, 'S');
}

function truncateText(doc: jsPDF, text: string, maxWidth: number): string {
  if (!text) return '';
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && doc.getTextWidth(`${out}...`) > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}...`;
}

function drawSingleMemberCard(
  doc: jsPDF,
  member: Member,
  settings: LibrarySettings,
  x: number,
  y: number
): void {
  const cardW = 85.6;
  const cardH = 54.0;
  const headerH = 12.2;
  const footerH = 15.2;

  // Card outer white background
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BORDER_RGB);
  doc.setLineWidth(0.35);
  doc.roundedRect(x, y, cardW, cardH, 3.2, 3.2, 'FD');

  // Top sage header band (clipped look using rect + rounded top overlay)
  doc.setFillColor(...SAGE_RGB);
  doc.roundedRect(x, y, cardW, headerH, 3.2, 3.2, 'F');
  doc.rect(x, y + headerH - 3.2, cardW, 3.2, 'F');

  // Subtle bottom strip background
  doc.setFillColor(...SURFACE_RGB);
  doc.roundedRect(x + 0.2, y + cardH - footerH, cardW - 0.4, footerH - 0.2, 3, 3, 'F');
  doc.rect(x + 0.2, y + cardH - footerH, cardW - 0.4, 3.2, 'F');

  // Hairline divider above barcode strip
  doc.setDrawColor(228, 234, 231);
  doc.setLineWidth(0.25);
  doc.line(x, y + cardH - footerH, x + cardW, y + cardH - footerH);

  // Header Logo (alias ensures logo bytes are embedded only ONCE across all cards)
  const logoSize = 7.4;
  const logoX = x + 3.6;
  const logoY = y + (headerH - logoSize) / 2;
  if (settings.logoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(logoX, logoY, logoSize, logoSize, 1.4, 1.4, 'F');
      doc.addImage(
        settings.logoDataUrl,
        detectImageFormat(settings.logoDataUrl),
        logoX + 0.3,
        logoY + 0.3,
        logoSize - 0.6,
        logoSize - 0.6,
        'pustakaloka-logo',
        'FAST'
      );
    } catch {
      drawLibraryEmblem(doc, logoX, logoY, logoSize, true);
    }
  } else {
    drawLibraryEmblem(doc, logoX, logoY, logoSize, true);
  }

  // Header Title & Expiry
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text(truncateText(doc, settings.libraryName, 51), x + 12.8, y + 5.6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(222, 237, 234);
  doc.text('Kartu Anggota Perpustakaan', x + 12.8, y + 9.0);

  doc.setFont('courier', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(240, 248, 246);
  doc.text(`s.d. ${formatDateID(member.validUntil, 'MM/yy')}`, x + cardW - 3.6, y + 7.2, { align: 'right' });

  // Middle Avatar Initials Badge
  const midCenterY = y + headerH + (cardH - headerH - footerH) / 2;
  const badgeSize = 11.4;
  const badgeX = x + 4.0;
  const badgeY = midCenterY - badgeSize / 2;
  doc.setFillColor(...SAGE_SOFT_RGB);
  doc.roundedRect(badgeX, badgeY, badgeSize, badgeSize, 2.4, 2.4, 'F');
  doc.setTextColor(...SAGE_RGB);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(getInitials(member.name), badgeX + badgeSize / 2, badgeY + badgeSize / 2 + 1.2, { align: 'center' });

  // Middle Member Info
  const textX = badgeX + badgeSize + 3.2;
  const qrBoxSize = 16.2;
  const qrX = x + cardW - qrBoxSize - 3.6;
  const qrY = midCenterY - qrBoxSize / 2;
  const maxTextW = qrX - textX - 2.6;

  doc.setTextColor(...INK_RGB);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.0);
  doc.text(truncateText(doc, member.name, maxTextW), textX, midCenterY - 2.6);

  doc.setTextColor(...MUTED_RGB);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.text(truncateText(doc, member.group, maxTextW), textX, midCenterY + 1.4);

  doc.setTextColor(...SAGE_RGB);
  doc.setFont('courier', 'bold');
  doc.setFontSize(6.8);
  doc.text(truncateText(doc, member.memberCode, maxTextW), textX, midCenterY + 5.6);

  // Middle Pure-Vector QR Code box
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(230, 236, 233);
  doc.setLineWidth(0.25);
  doc.roundedRect(qrX, qrY, qrBoxSize, qrBoxSize, 1.5, 1.5, 'FD');
  drawVectorQrCode(doc, member.memberCode, qrX + 0.8, qrY + 0.8, qrBoxSize - 1.6);

  // Bottom Scannable Pure-Vector Code128 Barcode
  const drawn = drawVectorBarcode(doc, member.memberCode, x + 8.5, y + cardH - footerH + 1.3, cardW - 17.0, 9.0, {
    showValue: false,
  });
  if (!drawn) {
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...INK_RGB);
    doc.text(member.memberCode, x + cardW / 2, y + cardH - footerH + 7, { align: 'center' });
  }

  // Bottom Footer Line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.4);
  doc.setTextColor(...LIGHT_MUTED_RGB);
  doc.text(truncateText(doc, settings.address || settings.tagline, 49), x + 3.6, y + cardH - 2.2);

  doc.setFont('courier', 'normal');
  doc.setFontSize(5.6);
  doc.setTextColor(...SAGE_RGB);
  doc.text(`ID: ${member.memberCode}`, x + cardW - 3.6, y + cardH - 2.2, { align: 'right' });

  // Outer dashed cut guideline slightly outside the rounded card
  doc.setDrawColor(190, 200, 196);
  doc.setLineWidth(0.2);
  doc.setLineDashPattern([1.2, 1.2], 0);
  doc.rect(x - 1.2, y - 1.2, cardW + 2.4, cardH + 2.4, 'S');
  doc.setLineDashPattern([], 0);
}

export async function exportMemberCardsPdf(
  members: Member[],
  settings: LibrarySettings
): Promise<boolean> {
  if (members.length === 0) return false;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageW = 210;
  const cardW = 85.6;
  const cardH = 54.0;
  const gapX = 9.0;
  const gapY = 10.0;
  const startY = 24.0;

  const drawPageHeader = (pageNum: number, totalPages: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK_RGB);
    doc.text(
      members.length === 1
        ? `Kartu Anggota — ${members[0].name}`
        : `Kartu Anggota — ${settings.libraryName}`,
      15,
      14
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_RGB);
    doc.text(
      'Ukuran standar CR80 (85,6 × 54 mm) · Cetak pada skala 100% lalu gunting mengikuti garis putus-putus',
      15,
      18.5
    );
    doc.setFontSize(7);
    doc.setTextColor(...LIGHT_MUTED_RGB);
    doc.text(`Halaman ${pageNum} / ${totalPages}`, pageW - 15, 287, { align: 'right' });
    doc.text(`Dicetak ${formatDateID(new Date().toISOString().slice(0, 10))}`, 15, 287);
  };

  if (members.length === 1) {
    drawPageHeader(1, 1);
    const centerX = (pageW - cardW) / 2;
    drawSingleMemberCard(doc, members[0], settings, centerX, startY + 8);

    const filename = `kartu-anggota-${slugify(members[0].memberCode)}.pdf`;
    const base64 = doc.output('datauristring');
    return saveBinaryBase64File(filename, base64, 'application/pdf');
  }

  const cols = 2;
  const rows = 4;
  const perPage = cols * rows;
  const totalPages = Math.ceil(members.length / perPage);
  const gridTotalW = cols * cardW + (cols - 1) * gapX;
  const startX = (pageW - gridTotalW) / 2;

  for (let i = 0; i < members.length; i++) {
    const pageIdx = Math.floor(i / perPage);
    const posInPage = i % perPage;
    if (posInPage === 0) {
      if (pageIdx > 0) {
        await yieldFrame();
        doc.addPage();
      }
      drawPageHeader(pageIdx + 1, totalPages);
    }
    const col = posInPage % cols;
    const row = Math.floor(posInPage / cols);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);
    drawSingleMemberCard(doc, members[i], settings, x, y);
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `kartu-anggota-${slugify(settings.libraryName)}-${stamp}.pdf`;
  const base64 = doc.output('datauristring');
  return saveBinaryBase64File(filename, base64, 'application/pdf');
}

export async function exportMembersListPdf(
  members: Member[],
  activeLoanCountByMember: Map<string, number>,
  settings: LibrarySettings
): Promise<boolean> {
  if (members.length === 0) return false;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageW = 210;
  const marginX = 14;
  const contentW = pageW - marginX * 2; // 182mm

  const activeCount = members.filter((m) => m.active).length;
  const inactiveCount = members.length - activeCount;

  // Column definitions (sum = 182mm)
  const columns = [
    { label: 'No', width: 9, align: 'center' as const },
    { label: 'ID Anggota', width: 27, align: 'left' as const },
    { label: 'Nama Lengkap', width: 41, align: 'left' as const },
    { label: 'Kelompok / Instansi', width: 34, align: 'left' as const },
    { label: 'Telepon', width: 25, align: 'left' as const },
    { label: 'Berlaku', width: 19, align: 'left' as const },
    { label: 'Status', width: 15, align: 'left' as const },
    { label: 'Pinjam', width: 12, align: 'center' as const },
  ];

  const drawLetterhead = (firstPage: boolean) => {
    if (firstPage) {
      const logoSize = 11;
      if (settings.logoDataUrl) {
        try {
          doc.addImage(
            settings.logoDataUrl,
            detectImageFormat(settings.logoDataUrl),
            marginX,
            13,
            logoSize,
            logoSize,
            'pustakaloka-logo',
            'FAST'
          );
        } catch {
          drawLibraryEmblem(doc, marginX, 13, logoSize, false);
        }
      } else {
        drawLibraryEmblem(doc, marginX, 13, logoSize, false);
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(...INK_RGB);
      doc.text(settings.libraryName, marginX + logoSize + 3.5, 18.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...MUTED_RGB);
      doc.text(settings.address || settings.tagline, marginX + logoSize + 3.5, 22.8);

      doc.setDrawColor(...SAGE_RGB);
      doc.setLineWidth(0.5);
      doc.line(marginX, 27.5, pageW - marginX, 27.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(...INK_RGB);
      doc.text('Daftar Anggota Perpustakaan', marginX, 34.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...MUTED_RGB);
      doc.text(
        `Total: ${members.length} anggota · Aktif: ${activeCount} · Nonaktif: ${inactiveCount} · Dicetak ${formatDateID(
          new Date().toISOString().slice(0, 10)
        )}`,
        marginX,
        39.5
      );
      return 44.5;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...INK_RGB);
    doc.text(`Daftar Anggota — ${settings.libraryName}`, marginX, 15);
    return 20.5;
  };

  const drawTableHeader = (y: number) => {
    doc.setFillColor(...SAGE_RGB);
    doc.rect(marginX, y, contentW, 8.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(255, 255, 255);

    let cx = marginX;
    for (const col of columns) {
      if (col.align === 'center') {
        doc.text(col.label, cx + col.width / 2, y + 5.3, { align: 'center' });
      } else {
        doc.text(col.label, cx + 2, y + 5.3);
      }
      cx += col.width;
    }
    return y + 8.2;
  };

  const rowH = 7.6;
  const maxY = 278;

  let y = drawLetterhead(true);
  y = drawTableHeader(y);

  for (let i = 0; i < members.length; i++) {
    if (y + rowH > maxY) {
      doc.addPage();
      y = drawLetterhead(false);
      y = drawTableHeader(y);
    }

    const member = members[i];
    const loanCount = activeLoanCountByMember.get(member.id) ?? 0;

    if (i % 2 === 1) {
      doc.setFillColor(...STRIPE_RGB);
      doc.rect(marginX, y, contentW, rowH, 'F');
    }

    doc.setDrawColor(226, 232, 230);
    doc.setLineWidth(0.15);
    doc.line(marginX, y + rowH, marginX + contentW, y + rowH);

    let cx = marginX;
    const textY = y + 4.9;

    // No
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(...MUTED_RGB);
    doc.text(String(i + 1), cx + columns[0].width / 2, textY, { align: 'center' });
    cx += columns[0].width;

    // ID Anggota
    doc.setFont('courier', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...SAGE_RGB);
    doc.text(truncateText(doc, member.memberCode, columns[1].width - 3), cx + 2, textY);
    cx += columns[1].width;

    // Nama Lengkap
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...INK_RGB);
    doc.text(truncateText(doc, member.name, columns[2].width - 3), cx + 2, textY);
    cx += columns[2].width;

    // Kelompok
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.9);
    doc.setTextColor(...MUTED_RGB);
    doc.text(truncateText(doc, member.group, columns[3].width - 3), cx + 2, textY);
    cx += columns[3].width;

    // Telepon
    doc.text(truncateText(doc, member.phone || '-', columns[4].width - 3), cx + 2, textY);
    cx += columns[4].width;

    // Berlaku
    doc.text(formatDateID(member.validUntil, 'dd/MM/yy'), cx + 2, textY);
    cx += columns[5].width;

    // Status
    if (member.active) {
      doc.setTextColor(...SAGE_RGB);
      doc.text('Aktif', cx + 2, textY);
    } else {
      doc.setTextColor(...OVERDUE_RGB);
      doc.text('Nonaktif', cx + 2, textY);
    }
    cx += columns[6].width;

    // Pinjaman aktif
    doc.setTextColor(...INK_RGB);
    doc.text(loanCount > 0 ? `${loanCount}` : '-', cx + columns[7].width / 2, textY, { align: 'center' });

    y += rowH;
  }

  // Stamp page footers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...LIGHT_MUTED_RGB);
    doc.text(`Dicetak dari ${settings.libraryName}`, marginX, 287);
    doc.text(`Halaman ${p} / ${totalPages}`, pageW - marginX, 287, { align: 'right' });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `daftar-anggota-${slugify(settings.libraryName)}-${stamp}.pdf`;
  const base64 = doc.output('datauristring');
  return saveBinaryBase64File(filename, base64, 'application/pdf');
}

export async function exportBookLabelsPdf(
  books: Array<{ id: string; code: string; title: string; author: string; rackLocation: string }>,
  settings: LibrarySettings,
  onProgress?: (page: number, totalPages: number) => void
): Promise<boolean> {
  if (books.length === 0) return false;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageW = 210;
  const cols = 3;
  const rows = 7;
  const perPage = cols * rows;
  const labelW = 58.0;
  const labelH = 33.5;
  const gapX = 5.0;
  const gapY = 3.5;
  const totalGridW = cols * labelW + (cols - 1) * gapX;
  const startX = (pageW - totalGridW) / 2;
  const startY = 23.0;
  const totalPages = Math.ceil(books.length / perPage);

  const drawHeaderFooter = (pageNum: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK_RGB);
    doc.text(
      books.length === 1
        ? `Label Buku — ${truncateText(doc, books[0].title, 120)}`
        : `Label Barcode & QR Buku — ${settings.libraryName}`,
      13,
      13.5
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...MUTED_RGB);
    doc.text(
      `${books.length} label · Cetak pada skala 100% lalu gunting mengikuti garis putus-putus`,
      13,
      18
    );

    doc.setFontSize(7);
    doc.setTextColor(...LIGHT_MUTED_RGB);
    doc.text(`Dicetak ${formatDateID(new Date().toISOString().slice(0, 10))}`, 13, 288);
    doc.text(`Halaman ${pageNum} / ${totalPages}`, pageW - 13, 288, { align: 'right' });
  };

  for (let i = 0; i < books.length; i++) {
    const pageIdx = Math.floor(i / perPage);
    const pos = i % perPage;
    if (pos === 0) {
      if (pageIdx > 0) {
        await yieldFrame();
        doc.addPage();
      }
      onProgress?.(pageIdx + 1, totalPages);
      drawHeaderFooter(pageIdx + 1);
    }

    const col = pos % cols;
    const row = Math.floor(pos / cols);
    const x = startX + col * (labelW + gapX);
    const y = startY + row * (labelH + gapY);
    const book = books[i];

    // White card + dashed cut border
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(180, 193, 188);
    doc.setLineWidth(0.25);
    doc.setLineDashPattern([1.2, 1.2], 0);
    doc.roundedRect(x, y, labelW, labelH, 1.8, 1.8, 'FD');
    doc.setLineDashPattern([], 0);

    // Pure-vector QR Code on top-right
    const qrSize = 12.6;
    const qrX = x + labelW - qrSize - 2.4;
    const qrY = y + 2.3;
    drawVectorQrCode(doc, book.code, qrX, qrY, qrSize);

    // Top-left text metadata
    const maxTextW = qrX - (x + 2.6) - 1.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.4);
    doc.setTextColor(...SAGE_RGB);
    doc.text(truncateText(doc, settings.libraryName, maxTextW), x + 2.6, y + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(...INK_RGB);
    doc.text(truncateText(doc, book.title, maxTextW), x + 2.6, y + 9.1);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.6);
    doc.setTextColor(...MUTED_RGB);
    doc.text(truncateText(doc, `${book.rackLocation} · ${book.author}`, maxTextW), x + 2.6, y + 12.6);

    // Hairline divider
    doc.setDrawColor(232, 237, 235);
    doc.setLineWidth(0.2);
    doc.line(x + 2.4, y + 16.0, x + labelW - 2.4, y + 16.0);

    // Pure-vector Code128 Barcode with crisp monospace text label
    const drawn = drawVectorBarcode(doc, book.code, x + 3.8, y + 17.2, labelW - 7.6, 14.3, {
      showValue: true,
      fontSize: 6.4,
    });
    if (!drawn) {
      doc.setFont('courier', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...INK_RGB);
      doc.text(book.code, x + labelW / 2, y + 25, { align: 'center' });
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const filename =
    books.length === 1
      ? `label-buku-${slugify(books[0].code)}.pdf`
      : `label-buku-${slugify(settings.libraryName)}-${stamp}.pdf`;
  const base64 = doc.output('datauristring');
  return saveBinaryBase64File(filename, base64, 'application/pdf');
}
