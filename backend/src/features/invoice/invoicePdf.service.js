import PDFDocument from 'pdfkit';
import logger from '../../utils/logger.utils.js';

/**
 * Converts a numeric amount to Indian currency words format.
 * Example: 1750 -> "Rupees One Thousand Seven Hundred Fifty Only"
 * Example: 1650.50 -> "Rupees One Thousand Six Hundred Fifty and Fifty Paise Only"
 * 
 * @param {number|string} amount
 * @returns {string} Formatted words
 */
export function amountToWordsIndian(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) return 'Rupees Zero Only';

  const units = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const convertTwoDigits = (n) => {
    if (n < 20) return units[n];
    const t = Math.floor(n / 10);
    const u = n % 10;
    return tens[t] + (u ? ` ${units[u]}` : '');
  };

  const convertThreeDigits = (n) => {
    const h = Math.floor(n / 100);
    const r = n % 100;
    let res = '';
    if (h) res += `${units[h]} Hundred`;
    if (r) res += (res ? ' ' : '') + convertTwoDigits(r);
    return res;
  };

  const integerPart = Math.floor(num);
  const paisePart = Math.round((num - integerPart) * 100);

  // Indian numbering: Crores (10^7), Lakhs (10^5), Thousands (10^3), Hundreds (10^2)
  const crore = Math.floor(integerPart / 10000000);
  let rem = integerPart % 10000000;
  const lakh = Math.floor(rem / 100000);
  rem = rem % 100000;
  const thousand = Math.floor(rem / 1000);
  rem = rem % 1000;
  const hundreds = rem;

  const parts = [];
  if (crore) parts.push(`${convertTwoDigits(crore)} Crore`);
  if (lakh) parts.push(`${convertTwoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${convertTwoDigits(thousand)} Thousand`);
  if (hundreds) parts.push(convertThreeDigits(hundreds));

  const words = parts.filter(Boolean).join(' ') || 'Zero';
  let paiseWords = '';
  if (paisePart > 0) {
    paiseWords = ` and ${convertTwoDigits(paisePart)} Paise`;
  }

  return `Rupees ${words}${paiseWords} Only`;
}

/**
 * Format currency in Indian notation with INR prefix for standard PDF fonts.
 * @param {number} amount
 * @returns {string} e.g. "INR 1,750.00"
 */
export function formatCurrencyPdf(amount) {
  const val = Number(amount || 0);
  return 'INR ' + val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Format date in DD-MM-YYYY format matching standard Indian community receipts.
 * @param {Date|string} date
 * @param {string} [timeZone]
 * @returns {string} e.g. "01-11-2026"
 */
export function formatDatePdf(date, timeZone = 'Asia/Kolkata') {
  if (!date) return '—';
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return '—';
    const day = String(d.toLocaleDateString('en-GB', { day: '2-digit', timeZone }));
    const month = String(d.toLocaleDateString('en-GB', { month: '2-digit', timeZone }));
    const year = String(d.toLocaleDateString('en-GB', { year: 'numeric', timeZone }));
    return `${day}-${month}-${year}`;
  } catch {
    return new Date(date).toISOString().slice(0, 10);
  }
}

/**
 * Generate a high-fidelity Nahom Invoice / Payment Receipt PDF buffer.
 * Styled after the MyGate reference invoice layout with Nahom's branding.
 *
 * @param {object} invoice - Populated invoice Mongoose document or object
 * @param {object} options - { payment, org, user, villa }
 * @returns {Promise<Buffer>}
 */
export function generateReceiptPdfBuffer(invoice, options = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 0,
        info: {
          Title: `Receipt - ${invoice.invoiceNumber || invoice._id}`,
          Author: 'Nahom Smart Community Platform',
          Subject: 'Payment Receipt and Invoice',
          CreationDate: new Date(),
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const org = options.org || {};
      const user = options.user || {};
      const payment = options.payment || {};
      const villa = options.villa || invoice.unitId || {};

      // ── Context Resolvers ──
      const communityName = org.name || invoice.snapshot?.billingConfiguration?.organizationName || 'Community Association';
      const associationName = org.associationName || `${communityName} Flat Owners Association`;
      const communityAddress = [
        org.address,
        org.city,
        org.state,
        org.country,
      ].filter(Boolean).join(', ') || 'Smart Gated Community';

      // House / Unit formatting
      const blockStr = villa.blockOrBuilding ? `BLOCK ${villa.blockOrBuilding}-` : '';
      const unitNum = villa.unitNumber || invoice.unitNumber || invoice.snapshot?.unitDetails?.unitNumber || 'Unit';
      const houseText = `${blockStr}${unitNum}`;

      // Owner & Tenant resolution
      let ownerName = villa.ownerId?.name || villa.ownerName || '';
      let tenantName = villa.tenantName || '';

      if (!ownerName && user.name) {
        ownerName = user.name;
      }
      if (!tenantName) {
        tenantName = '—';
      }

      // Paid By resolution
      const paidByName = user.name || payment.payerName || invoice.payerNotes || ownerName || 'Resident';

      // Receipt Metadata
      const receiptNo =
        payment.receiptNumber ||
        invoice.offlineReference ||
        invoice.receiptNumber ||
        `REC-${new Date().getFullYear()}-${String(invoice._id).slice(-6).toUpperCase()}`;

      const receiptDate = formatDatePdf(
        payment.paymentDate || invoice.paid_at || invoice.settled_at || new Date(),
        org.timezone
      );

      // Payment Mode formatting
      const rawMethod = (payment.paymentMethod || invoice.paymentMethod || 'ONLINE').toUpperCase();
      const methodLabels = {
        RAZORPAY: 'Online Payment',
        ONLINE: 'Online Payment',
        CARD: 'Online Payment (Card)',
        NETBANKING: 'Net Banking',
        UPI: 'Online Payment (UPI)',
        WALLET: 'Nahom Digital Wallet',
        CASH: 'Cash Payment',
        BANK_TRANSFER: 'Bank Transfer (NEFT/IMPS)',
        NEFT: 'Bank Transfer (NEFT/RTGS)',
        CHEQUE: 'Cheque',
        DEMAND_DRAFT: 'Demand Draft',
      };
      const paymentMode = methodLabels[rawMethod] || rawMethod;

      // Layout Boundaries
      const PAGE_WIDTH = 595.28; // A4 standard pt
      const MARGIN_LEFT = 36;
      const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT * 2; // 523.28 pt
      let currentY = 32;

      // ══════════════════════════════════════════════════════════
      // 1. TOP HEADER SECTION (Community Logo, Details, Nahom Mark)
      // ══════════════════════════════════════════════════════════

      // Left Logo / Monogram Shield
      const logoBoxX = MARGIN_LEFT;
      const logoBoxY = currentY;
      const logoSize = 46;

      doc.roundedRect(logoBoxX, logoBoxY, logoSize, logoSize, 6)
        .fillAndStroke('#F1F5F9', '#CBD5E1');

      // Monogram text in shield
      const initials = (communityName || 'CM')
        .split(' ')
        .map((w) => w[0])
        .slice(0, 3)
        .join('')
        .toUpperCase();

      doc.font('Helvetica-Bold')
        .fontSize(14)
        .fillColor('#0284C7')
        .text(initials, logoBoxX, logoBoxY + 12, { width: logoSize, align: 'center' });

      doc.font('Helvetica')
        .fontSize(6)
        .fillColor('#64748B')
        .text('HOA', logoBoxX, logoBoxY + 28, { width: logoSize, align: 'center' });

      // Right: Nahom App Brand Mark (mirroring the MyGate placement)
      const brandX = MARGIN_LEFT + CONTENT_WIDTH - 90;
      doc.font('Helvetica-Bold')
        .fontSize(16)
        .fillColor('#0F172A')
        .text('nahom', brandX, currentY + 4, { align: 'right', width: 90 });

      // Accent square icon beside nahom text
      doc.rect(brandX - 14, currentY + 7, 9, 9).fill('#EA580C');
      doc.rect(brandX - 9, currentY + 12, 4, 4).fill('#38BDF8');

      doc.font('Helvetica')
        .fontSize(7)
        .fillColor('#94A3B8')
        .text('Smart Living App', brandX - 14, currentY + 24, { align: 'right', width: 104 });

      // Center Header: Community Name & Address
      const centerWidth = CONTENT_WIDTH - logoSize - 110;
      const centerX = MARGIN_LEFT + logoSize + 10;

      doc.font('Helvetica-Bold')
        .fontSize(14)
        .fillColor('#0F172A')
        .text(communityName, centerX, currentY, { width: centerWidth, align: 'center' });

      doc.font('Helvetica')
        .fontSize(9)
        .fillColor('#334155')
        .text(associationName, centerX, doc.y + 2, { width: centerWidth, align: 'center' });

      doc.font('Helvetica')
        .fontSize(8)
        .fillColor('#64748B')
        .text(communityAddress, centerX, doc.y + 2, { width: centerWidth, align: 'center' });

      currentY = Math.max(doc.y + 12, logoBoxY + logoSize + 14);

      // Amber / Gold Accent Divider Line (matching reference)
      doc.rect(MARGIN_LEFT, currentY, CONTENT_WIDTH, 3).fill('#F59E0B');
      currentY += 10;

      // ══════════════════════════════════════════════════════════
      // 2. METADATA 2-COLUMN SUMMARY BOX
      // ══════════════════════════════════════════════════════════
      const metaBoxH = 68;
      doc.roundedRect(MARGIN_LEFT, currentY, CONTENT_WIDTH, metaBoxH, 4)
        .strokeColor('#CBD5E1')
        .lineWidth(0.75)
        .stroke();

      const col1X = MARGIN_LEFT + 14;
      const col2X = MARGIN_LEFT + CONTENT_WIDTH / 2 + 10;
      const labelW = 90;
      let lineY = currentY + 8;
      const rowStep = 14;

      // Left Column
      const drawPair = (x, y, label, value) => {
        doc.font('Helvetica').fontSize(8.5).fillColor('#475569')
          .text(label, x, y, { width: labelW, lineBreak: false });
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#0F172A')
          .text(`:  ${value || '—'}`, x + labelW, y, { lineBreak: false });
      };

      drawPair(col1X, lineY, 'Owner', ownerName);
      drawPair(col2X, lineY, 'Receipt Number', receiptNo);
      lineY += rowStep;

      drawPair(col1X, lineY, 'Tenant', tenantName);
      drawPair(col2X, lineY, 'Receipt Date', receiptDate);
      lineY += rowStep;

      drawPair(col1X, lineY, 'House', houseText);
      drawPair(col2X, lineY, 'Payment Mode', paymentMode);
      lineY += rowStep;

      drawPair(col1X, lineY, 'Paid By', paidByName);

      currentY += metaBoxH + 12;

      // ══════════════════════════════════════════════════════════
      // 3. NAVY SECTION RIBBON: "Receipt"
      // ══════════════════════════════════════════════════════════
      const ribbonH = 22;
      doc.rect(MARGIN_LEFT, currentY, CONTENT_WIDTH, ribbonH).fill('#0F2942');
      doc.font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#FFFFFF')
        .text('Receipt', MARGIN_LEFT, currentY + 5.5, { width: CONTENT_WIDTH, align: 'center' });

      currentY += ribbonH;

      // ══════════════════════════════════════════════════════════
      // 4. CHARGES BREAKDOWN TABLE
      // ══════════════════════════════════════════════════════════
      // Columns: Description | Charge Date | Invoice No. | Due Date | Charged Amount | Amount
      const cols = [
        { key: 'desc', label: 'Description', width: 145, align: 'left' },
        { key: 'chargeDate', label: 'Charge Date', width: 75, align: 'center' },
        { key: 'invNo', label: 'Invoice No.', width: 75, align: 'center' },
        { key: 'dueDate', label: 'Due Date', width: 75, align: 'center' },
        { key: 'chargedAmt', label: 'Charged\nAmount (INR)', width: 75, align: 'right' },
        { key: 'amt', label: 'Amount (INR)', width: 78, align: 'right' },
      ];

      // Table Header Row
      const thH = 24;
      doc.rect(MARGIN_LEFT, currentY, CONTENT_WIDTH, thH).fill('#EDF2F7');
      doc.rect(MARGIN_LEFT, currentY + thH - 0.5, CONTENT_WIDTH, 0.5).fill('#CBD5E1');

      let thX = MARGIN_LEFT;
      cols.forEach((col) => {
        doc.font('Helvetica-Bold')
          .fontSize(7.5)
          .fillColor('#1E293B')
          .text(col.label, thX + 3, currentY + 4, {
            width: col.width - 6,
            align: col.align,
          });
        thX += col.width;
      });

      currentY += thH;

      // Build Line Item Rows
      const chargeDateStr = formatDatePdf(invoice.createdAt || invoice.billingDate, org.timezone);
      const dueDateStr = formatDatePdf(invoice.dueDate, org.timezone);
      const invDisplayNo = invoice.invoiceNumber || String(invoice._id).slice(-8).toUpperCase();

      const assessmentTitle =
        invoice.snapshot?.assessmentName ||
        invoice.assessmentId?.name ||
        invoice.title ||
        'Maintenance Charges';

      const items = [];
      const currentCharge = Number(invoice.currentCharge || invoice.totalDue || invoice.totalAmount || 0);

      // Main line item
      items.push({
        desc: assessmentTitle,
        chargeDate: chargeDateStr,
        invNo: invDisplayNo,
        dueDate: dueDateStr,
        chargedAmt: currentCharge,
        amt: currentCharge,
      });

      // Late fee (if any)
      if (invoice.lateFeeAmount && Number(invoice.lateFeeAmount) > 0) {
        items.push({
          desc: 'Late Payment Penalty / Fee',
          chargeDate: chargeDateStr,
          invNo: invDisplayNo,
          dueDate: dueDateStr,
          chargedAmt: Number(invoice.lateFeeAmount),
          amt: Number(invoice.lateFeeAmount),
        });
      }

      // Carry forward / previous arrears (if any)
      if (invoice.previousOutstanding && Number(invoice.previousOutstanding) > 0) {
        items.push({
          desc: 'Previous Outstanding Balance',
          chargeDate: chargeDateStr,
          invNo: invDisplayNo,
          dueDate: dueDateStr,
          chargedAmt: Number(invoice.previousOutstanding),
          amt: Number(invoice.previousOutstanding),
        });
      }

      // Render Item Rows
      const rowH = 18;
      items.forEach((item, idx) => {
        if (idx % 2 === 1) {
          doc.rect(MARGIN_LEFT, currentY, CONTENT_WIDTH, rowH).fill('#F8FAFC');
        }
        doc.rect(MARGIN_LEFT, currentY + rowH - 0.5, CONTENT_WIDTH, 0.5).fill('#E2E8F0');

        let cellX = MARGIN_LEFT;
        cols.forEach((col) => {
          let cellVal = '';
          if (col.key === 'desc') cellVal = item.desc;
          else if (col.key === 'chargeDate') cellVal = item.chargeDate;
          else if (col.key === 'invNo') cellVal = item.invNo;
          else if (col.key === 'dueDate') cellVal = item.dueDate;
          else if (col.key === 'chargedAmt') cellVal = Number(item.chargedAmt).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          else if (col.key === 'amt') cellVal = Number(item.amt).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

          doc.font('Helvetica')
            .fontSize(8)
            .fillColor('#1E293B')
            .text(cellVal, cellX + 3, currentY + 4, {
              width: col.width - 6,
              align: col.align,
              lineBreak: false,
              ellipsis: true,
            });
          cellX += col.width;
        });

        currentY += rowH;
      });

      // ══════════════════════════════════════════════════════════
      // 5. TOTAL AMOUNT RECEIVED BAND
      // ══════════════════════════════════════════════════════════
      const totalPaidAmount =
        payment.amount !== undefined && payment.amount !== null
          ? Number(payment.amount)
          : Number(invoice.paidAmount || invoice.totalAmount || 0);

      const totalBandH = 22;
      doc.rect(MARGIN_LEFT, currentY, CONTENT_WIDTH, totalBandH).fill('#0F2942');

      doc.font('Helvetica-Bold')
        .fontSize(10)
        .fillColor('#FFFFFF')
        .text('Total Amount Received', MARGIN_LEFT + 10, currentY + 6, { lineBreak: false });

      doc.font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#FFFFFF')
        .text(formatCurrencyPdf(totalPaidAmount), MARGIN_LEFT, currentY + 5.5, {
          width: CONTENT_WIDTH - 12,
          align: 'right',
        });

      currentY += totalBandH + 6;

      // In Words (Indian Currency Notation)
      const wordsText = amountToWordsIndian(totalPaidAmount);
      doc.font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor('#0F172A')
        .text('In Words: ', MARGIN_LEFT + 2, currentY, { continued: true });

      doc.font('Helvetica')
        .fontSize(8.5)
        .fillColor('#334155')
        .text(wordsText);

      currentY = doc.y + 12;

      // ══════════════════════════════════════════════════════════
      // 6. TRANSACTION / PAYMENT DETAILS CARD
      // ══════════════════════════════════════════════════════════
      const txnBoxH = 80;
      doc.roundedRect(MARGIN_LEFT, currentY, CONTENT_WIDTH, txnBoxH, 4)
        .strokeColor('#CBD5E1')
        .lineWidth(0.75)
        .stroke();

      const txnLeftX = MARGIN_LEFT + 14;
      const txnLabelW = 120;
      let txnLineY = currentY + 8;
      const txnStep = 13.5;

      const drawTxnPair = (label, val) => {
        doc.font('Helvetica').fontSize(8).fillColor('#64748B')
          .text(label, txnLeftX, txnLineY, { width: txnLabelW, lineBreak: false });
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#0F172A')
          .text(`:  ${val || '—'}`, txnLeftX + txnLabelW, txnLineY, {
            width: CONTENT_WIDTH - txnLabelW - 30,
            lineBreak: false,
            ellipsis: true,
          });
        txnLineY += txnStep;
      };

      // Bank account resolution
      // Never print a made-up account: use the community's saved bank account, else whatever the org record has.
      const bank = options.bank || null;
      const bankAccount = bank
        ? `${bank.accountName} · ${bank.accountNumberMasked} · ${bank.ifscCode}`
        : org.billingSettings?.bankAccount || org.financialSettings?.bankAccount || '—';

      // Gateway Transaction / UTR reference
      const txnId =
        payment.gatewayTransactionId ||
        payment.paymentReference ||
        invoice.offlineReference ||
        `TXN-${String(invoice._id).slice(-12)}`;

      const gatewayLabel =
        payment.gateway === 'razorpay'
          ? 'Razorpay'
          : payment.gateway === 'offline'
            ? 'Bank Transfer / Cash Clearing'
            : payment.gateway || 'Online Gateway';

      const convenienceFee = 'Rs 0.00';
      const descriptionText = `Online Payment against ${assessmentTitle} (Inv No - ${invDisplayNo})`;

      drawTxnPair('Account', bankAccount);
      drawTxnPair('Transaction ID', txnId);
      drawTxnPair('Payment Gateway', gatewayLabel);
      drawTxnPair('Convenience Fee', convenienceFee);
      drawTxnPair('Description', descriptionText);

      currentY += txnBoxH + 20;

      // ══════════════════════════════════════════════════════════
      // 7. FOOTER SECTION & WATERMARK
      // ══════════════════════════════════════════════════════════
      doc.font('Helvetica-Oblique')
        .fontSize(8)
        .fillColor('#64748B')
        .text('This is a computer generated receipt and requires no authentication.', MARGIN_LEFT, currentY, {
          width: CONTENT_WIDTH,
          align: 'center',
        });

      doc.font('Helvetica')
        .fontSize(7)
        .fillColor('#94A3B8')
        .text('Powered by Nahom · Smart Community Living Platform', MARGIN_LEFT, currentY + 12, {
          width: CONTENT_WIDTH,
          align: 'center',
        });

      doc.end();
    } catch (err) {
      logger.error('Error generating Nahom receipt PDF:', err);
      reject(err);
    }
  });
}

export default {
  amountToWordsIndian,
  formatCurrencyPdf,
  formatDatePdf,
  generateReceiptPdfBuffer,
};
