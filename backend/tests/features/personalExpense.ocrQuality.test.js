import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReceiptText, scanQualityScore } from '../../src/features/personalExpense/ocr/receiptParser.js';

test('a quantity line ("Petrol 3.2L") is not taken as the shop name', () => {
  const parsed = parseReceiptText('Quick Auto Fuel\nDate: 12-07-2026\nPetrol 3.2L\nAmount: Rs 320.00\nThank you');
  assert.equal(parsed.merchant, 'Quick Auto Fuel');
  assert.equal(parsed.totalMinor, 32000);
});

test('clean receipt text scores as readable', () => {
  const text = 'Nilgiris Supermarket\nTax Invoice # NIL-2026-9042\nDate: 21-Oct-2026\nTata Salt 1kg 2 x 28.00 56.00\nTOTAL Rs 888.00';
  assert.ok(scanQualityScore(text) >= 0.85);
});

test('noisy OCR output scores as unreadable and is flagged for retake', () => {
  // Real Tesseract output from a noisy, low-contrast photo of a receipt.
  const noise = [
    'பயப்‌ pe Alaa A',
    ', 2") 24% A   RD fe frites! nae heed ate 43 ப டவ்டரம்‌',
    'வ ஆமி கசிவை ப கவ விட்‌ க்கட லக்‌ tine ee',
    "SEAT cute e's [eee patie Race te aS ee el aoe 2 oe",
    '_    டக்க மவ தர ப ee   வல்‌ பல்‌ ரன்‌ att Se Sere Papeete Oe Sle Sree aii ten ssa et சரப tay 12200. Se aie',
  ].join('\r\n');
  assert.ok(scanQualityScore(noise) < 0.75, String(scanQualityScore(noise)));
  const parsed = parseReceiptText(noise);
  assert.ok(parsed.warnings.some((w) => /QUALITY_SCAN$/.test(w.code)));
  assert.notEqual(parsed.fieldConfidence.total.level, 'HIGH');
  assert.equal(parsed.needsReview, true);
});

test('too little text is unreadable, not a crash', () => {
  assert.equal(scanQualityScore(''), 0);
  assert.equal(scanQualityScore('Rs 5'), 0);
});
