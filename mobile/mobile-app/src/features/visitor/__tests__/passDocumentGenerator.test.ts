import {
  formatPassDurationLabel,
  generatePassPdfBytes,
  parseJpegHeader,
} from '../utils/passDocumentGenerator';

const bytesToAscii = (bytes: Uint8Array) =>
  Array.from(bytes)
    .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
    .join('');

describe('passDocumentGenerator', () => {
  it('formats friendly validity duration labels', () => {
    const start = '2026-12-01T00:00:00.000Z';
    expect(formatPassDurationLabel(start, '2026-12-31T23:59:59.000Z')).toMatch(/1 Month/i);
    expect(formatPassDurationLabel(start, '2027-03-01T23:59:59.000Z')).toMatch(/3 Months/i);
    expect(formatPassDurationLabel(start, '2026-12-01T04:00:00.000Z')).toBe('4 Hours');
  });

  it('generates a valid PDF 1.4 byte stream with QR vector commands and metadata', () => {
    const pdfBytes = generatePassPdfBytes({
      passCode: '849201',
      passTypeLabel: 'Staff / Service Pass',
      visitorName: 'Ramesh Electrician',
      barcodePayload: 'MMG:SERVICE:849201:abc123:Ramesh_Electrician',
      category: 'Electrician',
      villaLabel: 'Villa 101 - Block A, Villa 202 - Block B',
      arrivalMode: 'BY_WALK',
      validFrom: '2026-12-01T00:00:00.000Z',
      validUntil: '2026-12-31T23:59:59.000Z',
      allowedWeekdays: ['MON', 'TUE', 'WED'],
      aadhaarMasked: 'XXXX XXXX 9012',
    });

    const text = bytesToAscii(pdfBytes);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('%%EOF');
    expect(text).toContain('xref');
    expect(text).toContain('849201');
    expect(text).toContain('Ramesh Electrician');
    expect(text).toContain('Electrician');
    expect(text).toContain('By Walk');
    expect(text).toContain('XXXX XXXX 9012');
    // Vector QR rectangles should be present
    expect(text).toContain('re f');
  });

  it('embeds a JPEG XObject when valid JPEG header metadata is provided', () => {
    // Minimal synthetic JPEG header (SOI + SOF0 with 2x3 RGB + EOI)
    const fakeJpeg = new Uint8Array([
      0xff, 0xd8, // SOI
      0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x03, 0x00, 0x02, 0x03,
      0x01, 0x11, 0x00, 0x02, 0x11, 0x00, 0x03, 0x11, 0x00,
      0xff, 0xd9, // EOI
    ]);
    const parsed = parseJpegHeader(fakeJpeg);
    expect(parsed).not.toBeNull();
    expect(parsed?.width).toBe(2);
    expect(parsed?.height).toBe(3);
    expect(parsed?.components).toBe(3);

    const pdfBytes = generatePassPdfBytes(
      {
        passCode: '123456',
        passTypeLabel: 'Staff / Service Pass',
        visitorName: 'Sunita Devi',
        barcodePayload: 'MMG:SERVICE:123456',
      },
      parsed
    );
    const text = bytesToAscii(pdfBytes);
    expect(text).toContain('/Subtype /Image');
    expect(text).toContain('/Filter /DCTDecode');
    expect(text).toContain('/Im1 Do');
  });
});
