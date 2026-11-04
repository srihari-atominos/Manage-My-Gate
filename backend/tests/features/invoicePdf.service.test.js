import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  amountToWordsIndian,
  formatCurrencyPdf,
  formatDatePdf,
  generateReceiptPdfBuffer,
} from '../../src/features/invoice/invoicePdf.service.js';

function extractTextFromPdf(buffer) {
  let idx = 0;
  let fullText = '';
  while ((idx = buffer.indexOf(Buffer.from('stream'), idx)) !== -1) {
    const start = buffer.indexOf(Buffer.from('\n'), idx) + 1;
    const end = buffer.indexOf(Buffer.from('endstream'), start);
    if (end > start) {
      try {
        const decomp = zlib.inflateSync(buffer.subarray(start, end)).toString('latin1');
        // Handle PDF text arrays with kerning offsets: [<hex1> num <hex2>] TJ
        decomp.replace(/\[([\s\S]*?)\]\s*TJ/g, (_, arr) => {
          let line = '';
          const hexMatches = arr.match(/<([0-9a-fA-F]+)>/g) || [];
          hexMatches.forEach((h) => {
            const cleanHex = h.slice(1, -1);
            line += Buffer.from(cleanHex, 'hex').toString('latin1');
          });
          fullText += ' ' + line;
        });
        // Also handle standard (text) Tj
        decomp.replace(/\((.*?)\)\s*Tj/g, (_, txt) => {
          fullText += ' ' + txt;
        });
      } catch (e) {}
    }
    idx = end + 9;
  }
  return fullText;
}

describe('Invoice & Receipt PDF Generator (MyGate Reference Layout)', () => {
  describe('amountToWordsIndian', () => {
    test('converts 1750 to exact reference wording', () => {
      const words = amountToWordsIndian(1750);
      assert.equal(words, 'Rupees One Thousand Seven Hundred Fifty Only');
    });

    test('converts zero and edge values safely', () => {
      assert.equal(amountToWordsIndian(0), 'Rupees Zero Only');
      assert.equal(amountToWordsIndian(-50), 'Rupees Zero Only');
      assert.equal(amountToWordsIndian(null), 'Rupees Zero Only');
      assert.equal(amountToWordsIndian('invalid'), 'Rupees Zero Only');
    });

    test('converts 100 correctly', () => {
      assert.equal(amountToWordsIndian(100), 'Rupees One Hundred Only');
    });

    test('converts 2586 (reference invoice number / amount)', () => {
      assert.equal(amountToWordsIndian(2586), 'Rupees Two Thousand Five Hundred Eighty Six Only');
    });

    test('converts amounts with paise', () => {
      assert.equal(
        amountToWordsIndian(1650.50),
        'Rupees One Thousand Six Hundred Fifty and Fifty Paise Only'
      );
      assert.equal(
        amountToWordsIndian(100.05),
        'Rupees One Hundred and Five Paise Only'
      );
    });

    test('converts Lakhs and Crores accurately', () => {
      assert.equal(
        amountToWordsIndian(125000),
        'Rupees One Lakh Twenty Five Thousand Only'
      );
      assert.equal(
        amountToWordsIndian(15000000),
        'Rupees One Crore Fifty Lakh Only'
      );
    });
  });

  describe('formatCurrencyPdf', () => {
    test('formats numbers into Indian currency representation with INR', () => {
      assert.equal(formatCurrencyPdf(1750), 'INR 1,750.00');
      assert.equal(formatCurrencyPdf(100), 'INR 100.00');
      assert.equal(formatCurrencyPdf(1650.5), 'INR 1,650.50');
      assert.equal(formatCurrencyPdf(0), 'INR 0.00');
    });
  });

  describe('formatDatePdf', () => {
    test('formats dates into DD-MM-YYYY', () => {
      const d = new Date('2026-11-01T10:00:00Z');
      const formatted = formatDatePdf(d, 'Asia/Kolkata');
      assert.equal(formatted, '01-11-2026');
    });

    test('returns dash for invalid or empty dates', () => {
      assert.equal(formatDatePdf(null), '—');
      assert.equal(formatDatePdf('invalid-date'), '—');
    });
  });

  describe('generateReceiptPdfBuffer', () => {
    test('generates valid PDF buffer matching MyGate reference specification', async () => {
      const invoice = {
        _id: '6724a87b2f489c0012345678',
        invoiceNumber: '2586',
        currentCharge: 1650,
        totalDue: 1750,
        totalAmount: 1750,
        paidAmount: 1750,
        lateFeeAmount: 100,
        previousOutstanding: 0,
        createdAt: new Date('2026-11-01T09:00:00Z'),
        dueDate: new Date('2026-11-10T18:00:00Z'),
        paid_at: new Date('2026-11-01T11:30:00Z'),
        status: 'PAID',
        paymentMethod: 'RAZORPAY',
        offlineReference: 'dfc85b1f27b349d4a02c9667055765cb',
        snapshot: {
          assessmentName: 'Maintenance Charges',
        },
      };

      const options = {
        org: {
          name: 'Asian Gardens',
          associationName: 'Asian Gardens Flat Owners Association',
          address: 'Asian gardens 253A/108, MTH road, Villivakkam',
          city: 'Chennai',
          state: 'Tamil Nadu',
          country: '600049',
          timezone: 'Asia/Kolkata',
          billingSettings: {
            bankAccount: 'INDIAN BANK 2397',
          },
        },
        user: {
          name: 'Guru',
          email: 'guru@example.com',
        },
        villa: {
          unitNumber: '106',
          blockOrBuilding: 'A1',
          ownerName: 'Guru',
          tenantName: 'Naveen',
        },
        payment: {
          receiptNumber: '2331',
          paymentDate: new Date('2026-11-01T11:30:00Z'),
          paymentMethod: 'ONLINE',
          gateway: 'paytm',
          gatewayTransactionId: 'dfc85b1f27b349d4a02c9667055765cb',
          amount: 1750,
        },
      };

      const buffer = await generateReceiptPdfBuffer(invoice, options);

      assert.ok(Buffer.isBuffer(buffer), 'Output must be a Node.js Buffer');
      assert.ok(buffer.length > 500, 'PDF buffer must contain substantial content');

      // Verify PDF magic bytes (%PDF-1.x)
      const header = buffer.subarray(0, 5).toString('ascii');
      assert.equal(header, '%PDF-', 'Buffer must begin with valid PDF header magic bytes');

      // Extract text content from streams
      const text = extractTextFromPdf(buffer);
      assert.ok(text.includes('Receipt'), 'PDF must include Receipt title ribbon');
      assert.ok(text.includes('nahom'), 'PDF must include Nahom branding');
      assert.ok(text.includes('Guru'), 'PDF must include resident/owner name Guru');
      assert.ok(text.includes('Naveen'), 'PDF must include tenant name Naveen');
      assert.ok(text.includes('2331'), 'PDF must include receipt number 2331');
      assert.ok(text.includes('Rupees One Thousand Seven Hundred Fifty Only'), 'PDF must include amount in words');
      assert.ok(text.includes('INDIAN BANK 2397'), 'PDF must include bank account details');
      assert.ok(text.includes('dfc85b1f27b349d4a02c9667055765cb'), 'PDF must include transaction reference ID');
      assert.ok(text.includes('computer generated receipt'), 'PDF must include computer generated disclaimer');
    });

    test('generates valid PDF with fallback defaults when optional fields are omitted', async () => {
      const minimalInvoice = {
        _id: '507f191e810c19729de860ea',
        invoiceNumber: 'INV-2026-001',
        totalAmount: 500,
        paidAmount: 500,
        createdAt: new Date(),
        dueDate: new Date(),
      };

      const buffer = await generateReceiptPdfBuffer(minimalInvoice, {});
      assert.ok(Buffer.isBuffer(buffer));
      assert.equal(buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    });
  });
});
