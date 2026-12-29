import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { encodeAppBarcode } from '@/src/utils/appBarcodeProtocol';
import { resolveVisitorPhotoUrl } from './mapBackendWalkInToApprovalItem';

const QRCode = require('qrcode');

export interface StaffIdCard {
  name: string;
  work: string;
  villa: string;
  phone: string;
  /** Six digits, for a gate that cannot scan. */
  code: string;
  qr: string;
  validUntil: string;
  photoUrl?: string;
  /** A guest's pass rather than a staff ID card. */
  guest: boolean;
}

/** A staff or guest pass from the server, as it goes on the card. Null when it no longer opens the gate. */
export function staffIdCardFrom(pass: any, now = new Date()): StaffIdCard | null {
  const validUntil = pass?.validity?.endDate;
  if (!pass?.shortKey || !validUntil || new Date(validUntil) < now || !['ACTIVE', 'PENDING'].includes(pass.status)) return null;
  const villas = (pass.targetDestinations || []).map((d: any) => d?.villaLabel).filter(Boolean);
  const guest = pass.passType === 'GUEST';
  const unit = pass.villaId && typeof pass.villaId === 'object' ? pass.villaId.unitNumber : undefined;
  return {
    name: pass.visitorDetails?.name || '',
    work: guest ? pass.purpose || '' : pass.serviceDetails?.category || '',
    villa: villas.join(', ') || (unit ? `Villa ${unit}` : ''),
    phone: pass.visitorDetails?.phone || '',
    code: pass.shortKey,
    qr: encodeAppBarcode(guest ? 'GUEST' : 'SERVICE', pass.shortKey, String(pass._id)),
    validUntil,
    guest,
    photoUrl: resolveVisitorPhotoUrl(pass.visitorDetails?.photoUrl),
  };
}

/** One path for the whole code, and how many squares wide it is. */
export function qrPath(text: string): { path: string; size: number } {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  let path = '';
  for (let row = 0; row < modules.size; row += 1) {
    for (let col = 0; col < modules.size; col += 1) {
      if (modules.get(row, col)) path += `M${col} ${row}h1v1h-1z`;
    }
  }
  return { path, size: modules.size };
}

/** White margin around the code, in squares; the card around it is white too. */
const QR_MARGIN = 2;
export const qrBox = (size: number) => `${-QR_MARGIN} ${-QR_MARGIN} ${size + QR_MARGIN * 2} ${size + QR_MARGIN * 2}`;

export interface CardWords {
  title: string;
  validUntil: string;
}

/** Shares the drawn card as a picture. The file name is always the same, so no earlier person's card stays on the phone. */
export async function shareStaffIdCard(png: string, title: string): Promise<boolean> {
  try {
    if (!png || !(await Sharing.isAvailableAsync())) return false;
    const file = new File(Paths.cache, 'staff-id-card.png');
    file.create({ overwrite: true });
    // iOS breaks the text into lines.
    file.write(png.replace(/\s/g, ''), { encoding: 'base64' });
    await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
    return true;
  } catch (error) {
    console.warn('[staffIdCard] Sharing failed:', error);
    return false;
  }
}
