import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as ImageManipulator from 'expo-image-manipulator';
import { getImageUrl } from '@/src/utils/imageUrl';

const QRCode = require('qrcode');

export interface PassDocumentData {
  passCode: string;
  passTypeLabel: string;
  visitorName: string;
  barcodePayload: string;
  category?: string;
  phone?: string;
  villaLabel?: string;
  arrivalMode?: 'BY_WALK' | 'VEHICLE';
  vehicleNo?: string;
  provider?: string;
  validFrom?: string;
  validUntil?: string;
  allowedWeekdays?: string[];
  notes?: string;
  aadhaarMasked?: string;
  communityName?: string;
  photoUrl?: string;
}

export interface EmbeddedJpeg {
  bytes: Uint8Array;
  width: number;
  height: number;
  components: number;
}

/** Formats a friendly validity duration label (e.g. "30 Days", "1 Day", "6 Hours"). */
export function formatPassDurationLabel(validFrom?: string, validUntil?: string): string {
  if (!validFrom || !validUntil) return '';
  const startMs = new Date(validFrom).getTime();
  const endMs = new Date(validUntil).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return '';

  const diffMs = endMs - startMs;
  const totalHours = Math.round(diffMs / (1000 * 60 * 60));
  if (totalHours < 24) {
    return `${Math.max(1, totalHours)} Hour${totalHours === 1 ? '' : 's'}`;
  }
  const days = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
  if (days >= 360 && days <= 370) return `1 Year (${days} Days)`;
  if (days >= 175 && days <= 186) return `6 Months (${days} Days)`;
  if (days >= 88 && days <= 93) return `3 Months (${days} Days)`;
  if (days >= 28 && days <= 31) return `1 Month (${days} Days)`;
  return `${days} Day${days === 1 ? '' : 's'}`;
}

/** Sanitizes text into safe printable ASCII for standard PDF Helvetica/Courier strings. */
function pdfText(input?: string | null): string {
  const safe = String(input ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return safe.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = String(text || '').replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word.length > maxChars ? word.slice(0, maxChars) : word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word.length > maxChars ? word.slice(0, maxChars) : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function stringToLatin1Bytes(str: string): Uint8Array {
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) {
    bytes[i] = str.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) total += chunk.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  if (typeof (globalThis as any).Buffer !== 'undefined') {
    const buf = (globalThis as any).Buffer.from(clean, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = (globalThis as any).atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Extracts width, height, and color components from a raw JPEG stream (SOF0/SOF1/SOF2). */
export function parseJpegHeader(bytes: Uint8Array): EmbeddedJpeg | null {
  if (!bytes || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return null;
  }
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
      const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
      const components = bytes[offset + 9];
      if (width > 0 && height > 0 && (components === 1 || components === 3)) {
        return { bytes, width, height, components };
      }
      return null;
    }
    const segmentLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (segmentLen < 2) break;
    offset += 2 + segmentLen;
  }
  return null;
}

async function loadPhotoAsJpeg(photoUrl?: string): Promise<EmbeddedJpeg | null> {
  if (!photoUrl) return null;
  try {
    const resolvedUrl = getImageUrl(photoUrl);
    if (!resolvedUrl) return null;

    if (Platform.OS !== 'web') {
      let localUri = resolvedUrl;
      if (/^https?:/i.test(resolvedUrl)) {
        const tempPath = `${(FileSystem as any).cacheDirectory || ''}pass_photo_${Date.now()}.img`;
        const dl = await FileSystem.downloadAsync(resolvedUrl, tempPath);
        localUri = dl.uri;
      }
      const manipulated = await ImageManipulator.manipulateAsync(
        localUri,
        [{ resize: { width: 320 } }],
        { compress: 0.78, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      if (manipulated.base64) {
        return parseJpegHeader(base64ToBytes(manipulated.base64));
      }
      return null;
    }

    const res = await fetch(resolvedUrl);
    if (!res.ok) return null;
    const arr = new Uint8Array(await res.arrayBuffer());
    return parseJpegHeader(arr);
  } catch {
    return null;
  }
}

/**
 * Generates a single-page PDF 1.4 pass document (A5: 420 x 595 pt) containing:
 * - Header band with community & pass type
 * - Optional embedded JPEG photo
 * - Crisp vector QR code + 6-digit pass code
 * - Full pass details (Name, Category, Villa No., Vehicle / By Walk, Expiry Duration, Allowed Days, Notes, Masked Aadhaar)
 */
export function generatePassPdfBytes(data: PassDocumentData, jpegPhoto?: EmbeddedJpeg | null): Uint8Array {
  const pageW = 420;
  const pageH = 595;
  const margin = 28;
  const contentW = pageW - margin * 2;
  const hasPhoto = Boolean(jpegPhoto && jpegPhoto.bytes.length > 0 && jpegPhoto.width > 0 && jpegPhoto.height > 0);

  const ops: string[] = [];

  // White background
  ops.push('1 1 1 rg');
  ops.push(`0 0 ${pageW} ${pageH} re f`);

  // Outer border card
  ops.push('0.88 0.90 0.93 RG 0.8 w');
  ops.push(`16 16 ${pageW - 32} ${pageH - 32} re S`);

  // Brand header band
  const headerH = 68;
  const headerY = pageH - 16 - headerH;
  ops.push('0.08 0.14 0.24 rg');
  ops.push(`16 ${headerY} ${pageW - 32} ${headerH} re f`);

  // Orange accent bar under header
  ops.push('0.91 0.43 0.14 rg');
  ops.push(`16 ${headerY - 4} ${pageW - 32} 4 re f`);

  // Header text
  ops.push('1 1 1 rg');
  ops.push(`BT /F2 15 Tf ${margin} ${headerY + 40} Td (${pdfText(data.communityName || 'NAHOM COMMUNITY')}) Tj ET`);
  ops.push('0.85 0.90 0.96 rg');
  ops.push(`BT /F1 10 Tf ${margin} ${headerY + 21} Td (${pdfText((data.passTypeLabel || 'GATE PASS').toUpperCase())}) Tj ET`);

  // Pass code pill on top-right
  ops.push('0.91 0.43 0.14 rg');
  ops.push(`${pageW - margin - 102} ${headerY + 20} 102 30 re f`);
  ops.push('1 1 1 rg');
  ops.push(`BT /F3 13 Tf ${pageW - margin - 88} ${headerY + 30} Td (${pdfText(data.passCode)}) Tj ET`);

  // Top hero section: Photo (left, if present) + Name/Category/Villa (right)
  let cursorY = headerY - 22;
  const photoBoxSize = 78;

  if (hasPhoto && jpegPhoto) {
    const photoY = cursorY - photoBoxSize;
    // Frame background
    ops.push('0.95 0.96 0.98 rg');
    ops.push(`${margin} ${photoY} ${photoBoxSize} ${photoBoxSize} re f`);
    ops.push('0.82 0.85 0.90 RG 0.6 w');
    ops.push(`${margin} ${photoY} ${photoBoxSize} ${photoBoxSize} re S`);

    // Fit photo inside square preserving aspect ratio
    const scale = Math.min((photoBoxSize - 4) / jpegPhoto.width, (photoBoxSize - 4) / jpegPhoto.height);
    const drawW = jpegPhoto.width * scale;
    const drawH = jpegPhoto.height * scale;
    const drawX = margin + (photoBoxSize - drawW) / 2;
    const drawY = photoY + (photoBoxSize - drawH) / 2;
    ops.push(`q ${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm /Im1 Do Q`);

    const textX = margin + photoBoxSize + 14;
    ops.push('0.08 0.14 0.24 rg');
    ops.push(`BT /F2 16 Tf ${textX} ${cursorY - 20} Td (${pdfText(data.visitorName)}) Tj ET`);
    ops.push('0.40 0.45 0.53 rg');
    ops.push(`BT /F1 10 Tf ${textX} ${cursorY - 38} Td (${pdfText(data.category ? `Category: ${data.category}` : data.passTypeLabel)}) Tj ET`);
    if (data.villaLabel) {
      ops.push('0.15 0.23 0.35 rg');
      const vLines = wrapText(`Unit: ${data.villaLabel}`, 34).slice(0, 2);
      vLines.forEach((line, i) => {
        ops.push(`BT /F2 9.5 Tf ${textX} ${cursorY - 56 - i * 12} Td (${pdfText(line)}) Tj ET`);
      });
    }
    cursorY -= photoBoxSize + 16;
  } else {
    ops.push('0.08 0.14 0.24 rg');
    ops.push(`BT /F2 17 Tf ${margin} ${cursorY - 16} Td (${pdfText(data.visitorName)}) Tj ET`);
    ops.push('0.40 0.45 0.53 rg');
    ops.push(`BT /F1 10 Tf ${margin} ${cursorY - 34} Td (${pdfText(data.category ? `Category: ${data.category}` : data.passTypeLabel)}) Tj ET`);
    cursorY -= 48;
  }

  // Divider
  ops.push('0.88 0.90 0.93 RG 0.6 w');
  ops.push(`${margin} ${cursorY} m ${pageW - margin} ${cursorY} l S`);
  cursorY -= 16;

  // Vector QR Code centered inside light panel
  const qrPanelSize = 152;
  const qrPanelX = (pageW - qrPanelSize) / 2;
  const qrPanelY = cursorY - qrPanelSize;

  ops.push('0.98 0.98 0.99 rg');
  ops.push(`${qrPanelX - 8} ${qrPanelY - 8} ${qrPanelSize + 16} ${qrPanelSize + 16} re f`);
  ops.push('0.85 0.88 0.92 RG 0.6 w');
  ops.push(`${qrPanelX - 8} ${qrPanelY - 8} ${qrPanelSize + 16} ${qrPanelSize + 16} re S`);

  const qr = QRCode.create(data.barcodePayload || data.passCode, { errorCorrectionLevel: 'M' });
  const modCount = qr.modules.size;
  const quiet = 2;
  const cell = qrPanelSize / (modCount + quiet * 2);
  ops.push('0 0 0 rg');
  for (let r = 0; r < modCount; r += 1) {
    for (let c = 0; c < modCount; c += 1) {
      if (qr.modules.get(r, c)) {
        const rx = qrPanelX + (c + quiet) * cell;
        const ry = qrPanelY + qrPanelSize - (r + quiet + 1) * cell;
        ops.push(`${rx.toFixed(2)} ${ry.toFixed(2)} ${(cell + 0.08).toFixed(2)} ${(cell + 0.08).toFixed(2)} re f`);
      }
    }
  }

  cursorY = qrPanelY - 24;

  // Centered caption
  ops.push('0.40 0.45 0.53 rg');
  ops.push(`BT /F1 8.5 Tf ${margin + 72} ${cursorY} Td (${pdfText('Scan QR or present pass code at the security gate')}) Tj ET`);
  cursorY -= 16;

  // Details table
  const arrivalValue = data.arrivalMode === 'BY_WALK'
    ? 'By Walk'
    : data.vehicleNo
    ? `Vehicle (${data.vehicleNo})`
    : data.arrivalMode === 'VEHICLE'
    ? 'Vehicle'
    : '';
  const durationLabel = formatPassDurationLabel(data.validFrom, data.validUntil);
  const validRange = [
    data.validFrom ? new Date(data.validFrom).toLocaleDateString() : '',
    data.validUntil ? new Date(data.validUntil).toLocaleDateString() : '',
  ].filter(Boolean).join(' to ');

  const rows: Array<[string, string]> = [];
  if (data.passCode) rows.push(['Pass Code', data.passCode]);
  if (data.category) rows.push(['Service Category', data.category]);
  if (data.villaLabel) rows.push(['Villa / Unit', data.villaLabel]);
  if (data.phone) rows.push(['Phone', data.phone]);
  if (arrivalValue) rows.push(['Arrival / Vehicle', arrivalValue]);
  if (durationLabel) rows.push(['Expiry Duration', durationLabel]);
  if (validRange) rows.push(['Valid Dates', validRange]);
  if (data.allowedWeekdays && data.allowedWeekdays.length > 0) {
    rows.push(['Allowed Days', data.allowedWeekdays.join(', ')]);
  }
  if (data.aadhaarMasked) rows.push(['Aadhaar ID', data.aadhaarMasked]);
  if (data.notes) rows.push(['Notes / Agency', data.notes]);

  const rowH = 19;
  const maxRows = 10;
  const displayRows = rows.slice(0, maxRows);
  const tableTop = cursorY;
  const tableH = displayRows.length * rowH + 10;

  if (tableTop - tableH > 40) {
    ops.push('0.97 0.98 0.99 rg');
    ops.push(`${margin} ${tableTop - tableH} ${contentW} ${tableH} re f`);
    ops.push('0.88 0.90 0.93 RG 0.6 w');
    ops.push(`${margin} ${tableTop - tableH} ${contentW} ${tableH} re S`);

    let rowY = tableTop - 16;
    displayRows.forEach(([label, val], idx) => {
      ops.push('0.40 0.45 0.53 rg');
      ops.push(`BT /F1 8.5 Tf ${margin + 10} ${rowY} Td (${pdfText(label)}) Tj ET`);
      ops.push('0.08 0.14 0.24 rg');
      const truncated = val.length > 42 ? `${val.slice(0, 39)}...` : val;
      ops.push(`BT /F2 8.8 Tf ${margin + 122} ${rowY} Td (${pdfText(truncated)}) Tj ET`);
      if (idx < displayRows.length - 1) {
        ops.push('0.91 0.93 0.95 RG 0.4 w');
        ops.push(`${margin + 8} ${rowY - 5} m ${margin + contentW - 8} ${rowY - 5} l S`);
      }
      rowY -= rowH;
    });
  }

  // Footer
  ops.push('0.52 0.56 0.62 rg');
  const issuedStr = `Generated by Nahom on ${new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`;
  ops.push(`BT /F1 7.5 Tf ${margin} 28 Td (${pdfText(issuedStr)}) Tj ET`);

  const contentStream = ops.join('\n');
  const contentBytes = stringToLatin1Bytes(contentStream);

  // Assemble PDF objects
  const objects: Uint8Array[] = [];
  const pushObj = (body: Uint8Array) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = pushObj(stringToLatin1Bytes('<< /Type /Catalog /Pages 2 0 R >>'));
  const pagesId = pushObj(stringToLatin1Bytes('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));

  const fontF1Id = 4;
  const fontF2Id = 5;
  const fontF3Id = 6;
  const contentObjId = 7;
  const imgObjId = hasPhoto ? 8 : null;

  const xObjectEntry = imgObjId ? ` /XObject << /Im1 ${imgObjId} 0 R >>` : '';
  const pageDict =
    `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageW} ${pageH}] ` +
    `/Resources << /Font << /F1 ${fontF1Id} 0 R /F2 ${fontF2Id} 0 R /F3 ${fontF3Id} 0 R >>${xObjectEntry} >> ` +
    `/Contents ${contentObjId} 0 R >>`;
  pushObj(stringToLatin1Bytes(pageDict));
  pushObj(stringToLatin1Bytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'));
  pushObj(stringToLatin1Bytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'));
  pushObj(stringToLatin1Bytes('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>'));

  const contentHeader = stringToLatin1Bytes(`<< /Length ${contentBytes.length} >>\nstream\n`);
  const contentFooter = stringToLatin1Bytes('\nendstream');
  pushObj(concatBytes([contentHeader, contentBytes, contentFooter]));

  if (hasPhoto && jpegPhoto) {
    const colorSpace = jpegPhoto.components === 1 ? '/DeviceGray' : '/DeviceRGB';
    const imgHeader = stringToLatin1Bytes(
      `<< /Type /XObject /Subtype /Image /Width ${jpegPhoto.width} /Height ${jpegPhoto.height} ` +
      `/ColorSpace ${colorSpace} /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegPhoto.bytes.length} >>\nstream\n`
    );
    const imgFooter = stringToLatin1Bytes('\nendstream');
    pushObj(concatBytes([imgHeader, jpegPhoto.bytes, imgFooter]));
  }

  // Write binary PDF with accurate xref table
  const parts: Uint8Array[] = [];
  const offsets: number[] = [0];
  let cursor = 0;

  const pushPart = (bytes: Uint8Array) => {
    parts.push(bytes);
    cursor += bytes.length;
  };

  pushPart(stringToLatin1Bytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
  objects.forEach((objBytes, i) => {
    offsets.push(cursor);
    pushPart(stringToLatin1Bytes(`${i + 1} 0 obj\n`));
    pushPart(objBytes);
    pushPart(stringToLatin1Bytes('\nendobj\n'));
  });

  const xrefOffset = cursor;
  const xrefLines = [`xref`, `0 ${objects.length + 1}`, `0000000000 65535 f `];
  for (let i = 1; i <= objects.length; i += 1) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n `);
  }
  xrefLines.push(
    `trailer`,
    `<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>`,
    `startxref`,
    `${xrefOffset}`,
    `%%EOF\n`
  );
  pushPart(stringToLatin1Bytes(xrefLines.join('\n')));

  return concatBytes(parts);
}

/**
 * Generates and shares a PDF pass document (embedding QR code, optional photo, and pass details).
 * Returns true if shared/downloaded successfully, false otherwise.
 */
export async function sharePassDocumentPdf(data: PassDocumentData): Promise<boolean> {
  try {
    const jpegPhoto = await loadPhotoAsJpeg(data.photoUrl);
    const pdfBytes = generatePassPdfBytes(data, jpegPhoto);
    const safeCode = String(data.passCode || 'PASS').replace(/[^A-Za-z0-9_-]/g, '');
    const fileName = `Nahom_Pass_${safeCode}.pdf`;

    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
        const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return true;
      }
      return false;
    }

    let targetUri = '';
    try {
      if (File && Paths && Paths.cache) {
        const file = new File(Paths.cache, fileName);
        if (!file.exists) {
          file.create();
        }
        file.write(pdfBytes);
        targetUri = file.uri;
      }
    } catch {
      // Fallback to legacy FileSystem
    }

    if (!targetUri) {
      let binary = '';
      for (let i = 0; i < pdfBytes.byteLength; i += 1) {
        binary += String.fromCharCode(pdfBytes[i]);
      }
      const b64 = typeof (globalThis as any).btoa === 'function'
        ? (globalThis as any).btoa(binary)
        : (globalThis as any).Buffer.from(pdfBytes).toString('base64');
      const cacheDir = (FileSystem as any)?.cacheDirectory || (FileSystem as any)?.documentDirectory || '';
      const fallbackUri = `${cacheDir}${fileName}`;
      await (FileSystem as any).writeAsStringAsync(fallbackUri, b64, {
        encoding: (FileSystem as any).EncodingType?.Base64 || 'base64',
      });
      targetUri = fallbackUri;
    }

    if (targetUri && (await Sharing.isAvailableAsync())) {
      await Sharing.shareAsync(targetUri, {
        mimeType: 'application/pdf',
        dialogTitle: `Nahom Pass Document - ${safeCode}`,
        UTI: 'com.adobe.pdf',
      });
      return true;
    }
    return false;
  } catch (err) {
    console.warn('Error sharing pass PDF document:', err);
    return false;
  }
}
