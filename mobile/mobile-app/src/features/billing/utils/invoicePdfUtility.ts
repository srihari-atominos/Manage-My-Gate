import { Platform, Share, Alert } from 'react-native';
import * as Sharing from 'expo-sharing';
import { Invoice } from '../types';

const escapeHtml = (value: unknown): string =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      }[character] || character)
  );

const finiteNumber = (value: unknown): number => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

/**
 * Converts a numeric amount to Indian currency words format.
 * Example: 1750 -> "Rupees One Thousand Seven Hundred Fifty Only"
 */
export function amountToWordsIndian(amount: number | string): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) return 'Rupees Zero Only';

  const units = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const convertTwoDigits = (n: number) => {
    if (n < 20) return units[n];
    const t = Math.floor(n / 10);
    const u = n % 10;
    return tens[t] + (u ? ` ${units[u]}` : '');
  };

  const convertThreeDigits = (n: number) => {
    const h = Math.floor(n / 100);
    const r = n % 100;
    let res = '';
    if (h) res += `${units[h]} Hundred`;
    if (r) res += (res ? ' ' : '') + convertTwoDigits(r);
    return res;
  };

  const integerPart = Math.floor(num);
  const paisePart = Math.round((num - integerPart) * 100);

  const crore = Math.floor(integerPart / 10000000);
  let rem = integerPart % 10000000;
  const lakh = Math.floor(rem / 100000);
  rem = rem % 100000;
  const thousand = Math.floor(rem / 1000);
  rem = rem % 1000;
  const hundreds = rem;

  const parts: string[] = [];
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

let LegacyFileSystem: any = null;
try {
  LegacyFileSystem = require('expo-file-system/legacy');
} catch (e) {
  try {
    LegacyFileSystem = require('expo-file-system');
  } catch (err) {
    LegacyFileSystem = null;
  }
}

export interface GenerateInvoiceHtmlOptions {
  communityName?: string;
  communityAddress?: string;
  residentName?: string;
  tenantName?: string;
  ownerName?: string;
  bankAccount?: string;
}

export interface ExportInvoiceDocumentOptions {
  action?: 'download' | 'print' | 'share';
}

/**
 * Export/Print HTML Statement or Invoice PDF
 * Automatically handles Web browser print/Blob download and Native Mobile file sharing.
 */
export async function exportInvoiceHtmlDocument(
  htmlContent: string,
  filename: string,
  dialogTitle: string = 'Invoice Statement',
  options: ExportInvoiceDocumentOptions = {}
): Promise<void> {
  const action = options.action || 'download';

  if (Platform.OS === 'web') {
    if (action === 'print') {
      try {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(htmlContent);
          printWindow.document.close();
          printWindow.focus();
          setTimeout(() => {
            try {
              printWindow.print();
            } catch (e) {
              console.warn('Print window trigger error', e);
            }
          }, 250);
          return;
        }
      } catch (webErr) {
        console.warn('Window open blocked, attempting direct download', webErr);
      }
    }

    // Direct Automatic Blob Download on Web for 'download' action or print fallback
    try {
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    } catch (blobErr: any) {
      Alert.alert('Download Error', blobErr?.message || 'Failed to download statement.');
      return;
    }
  }

  // Native Mobile (iOS / Android)
  try {
    const fs = LegacyFileSystem || {};
    const docDir = fs.documentDirectory || fs.cacheDirectory || '';
    const fileUri = `${docDir}${filename}`;

    if (fs.writeAsStringAsync) {
      await fs.writeAsStringAsync(fileUri, htmlContent, {
        encoding: fs.EncodingType?.UTF8 || 'utf8',
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/html',
          dialogTitle,
          UTI: 'public.html',
        });
        return;
      }
    }

    await Share.share({
      title: dialogTitle,
      message: `${dialogTitle}\n\nInvoice Statement document generated: ${filename}`,
    });
  } catch (err: any) {
    console.error('Failed to export document on mobile:', err);
    Alert.alert('Export Error', err?.message || 'Unable to save invoice document.');
  }
}

/**
 * Mobile HTML Invoice Template Generator
 * Produces an Expo-compatible HTML string for printing or PDF rendering,
 * meticulously styled after the MyGate reference invoice layout.
 */
export function generateInvoiceHtml(item: Invoice | any, options: GenerateInvoiceHtmlOptions = {}): string {
  const optComm = options.communityName;
  const isGeneric = optComm && (optComm.toLowerCase().includes('managemygate') || optComm.toLowerCase().includes('manage-my-gate'));

  const rawCommunityName =
    (!isGeneric && optComm ? optComm : null) ||
    item?.communityName ||
    item?.orgName ||
    item?.organizationName ||
    item?.organization?.name ||
    item?.tenantName ||
    optComm ||
    'Community Association';

  const communityName = escapeHtml(rawCommunityName);
  const associationName = escapeHtml(item?.associationName || `${rawCommunityName} Flat Owners Association`);
  const communityAddress = escapeHtml(options.communityAddress || item?.communityAddress || item?.address || 'Smart Gated Community');

  const invoiceNum = escapeHtml(item.invoiceNumber || item.invoiceId || item._id || '—');
  const unitNumber = escapeHtml(item.unitNumber || item.unit || item.villaNumber || 'Unit');
  const blockOrBuilding = escapeHtml(item.blockOrBuilding || item.block || '');
  const houseText = blockOrBuilding ? `BLOCK ${blockOrBuilding}-${unitNumber}` : unitNumber;

  const residentName = escapeHtml(options.residentName || item.residentName || item.targetUser || item.targetUserId?.name || 'Resident');
  const ownerName = escapeHtml(options.ownerName || item.ownerName || residentName);
  const tenantName = escapeHtml(options.tenantName || item.tenantName || '—');
  const paidByName = escapeHtml(item.paidBy || residentName || ownerName);

  const receiptNo = escapeHtml(item.receiptNumber || item.offlineReference || invoiceNum);

  const invoiceDate = item.createdAt
    ? new Date(item.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const dueDate = item.dueDate
    ? new Date(item.dueDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '—';

  const paidDate = item.paid_at || item.paymentDate || item.updatedAt
    ? new Date(item.paid_at || item.paymentDate || item.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : invoiceDate;

  const currentCharge = finiteNumber(item.currentCharge || item.totalDue || item.amount);
  const previousOutstanding = finiteNumber(item.previousOutstanding);
  const lateFee = finiteNumber(item.lateFeeAmount);
  const totalDue = finiteNumber(item.totalDue || item.totalAmount || item.amount);
  const paidAmount = finiteNumber(item.paidAmount || (item.status === 'PAID' ? totalDue : 0));

  const assessmentName = escapeHtml(item.assessmentName || item.title || 'Maintenance Charges');

  const rawMethod = (item.paymentMethod || 'Online Payment').toUpperCase();
  const methodMap: Record<string, string> = {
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
  const paymentMode = escapeHtml(methodMap[rawMethod] || rawMethod);

  const txnId = escapeHtml(
    item.gatewayTransactionId ||
    item.paymentReference ||
    item.offlineReference ||
    `TXN-${String(item._id || '').slice(-12)}`
  );

  const bankAccount = escapeHtml(options.bankAccount || item.bankAccount || 'INDIAN BANK 2397');
  const paymentGateway = escapeHtml(item.gateway || (rawMethod === 'WALLET' ? 'Nahom Wallet' : 'Online Gateway'));

  const amountInWords = escapeHtml(amountToWordsIndian(paidAmount || totalDue));

  // Initials for monogram
  const initials = escapeHtml(
    rawCommunityName
      .split(' ')
      .map((w: string) => w[0])
      .slice(0, 3)
      .join('')
      .toUpperCase() || 'HOA'
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Receipt - ${invoiceNum}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #f8fafc;
      padding: 16px;
    }
    .receipt-card {
      max-width: 650px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 24px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.04);
    }
    .header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }
    .monogram-shield {
      width: 52px;
      height: 52px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      background: #f1f5f9;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .monogram-text {
      font-weight: 800;
      font-size: 14px;
      color: #0284c7;
      line-height: 1.1;
    }
    .monogram-sub {
      font-size: 8px;
      color: #64748b;
      font-weight: 700;
    }
    .header-center {
      text-align: center;
      flex: 1;
      padding: 0 12px;
    }
    .comm-title {
      font-size: 17px;
      font-weight: 800;
      color: #0f172a;
    }
    .comm-assoc {
      font-size: 11px;
      font-weight: 600;
      color: #334155;
      margin-top: 2px;
    }
    .comm-addr {
      font-size: 10px;
      color: #64748b;
      margin-top: 2px;
    }
    .brand-mark {
      text-align: right;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }
    .brand-logo {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .brand-icon {
      width: 12px;
      height: 12px;
      background: #ea580c;
      border-radius: 2px;
      position: relative;
    }
    .brand-icon::after {
      content: '';
      position: absolute;
      width: 5px;
      height: 5px;
      background: #38bdf8;
      bottom: 0;
      right: 0;
    }
    .brand-text {
      font-size: 18px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.5px;
    }
    .brand-sub {
      font-size: 8px;
      color: #94a3b8;
      margin-top: 2px;
    }
    .amber-divider {
      height: 3px;
      background: #f59e0b;
      margin: 12px 0 16px;
      border-radius: 2px;
    }
    .meta-box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 14px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 16px;
      font-size: 11.5px;
      margin-bottom: 14px;
      background: #ffffff;
    }
    .meta-item {
      display: flex;
      line-height: 1.4;
    }
    .meta-lbl {
      width: 110px;
      color: #475569;
    }
    .meta-val {
      font-weight: 700;
      color: #0f172a;
      flex: 1;
    }
    .ribbon-banner {
      background: #0f2942;
      color: #ffffff;
      text-align: center;
      font-weight: 700;
      font-size: 12.5px;
      padding: 6px 0;
      letter-spacing: 0.5px;
    }
    .charges-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    .charges-table th {
      background: #edf2f7;
      color: #1e293b;
      font-weight: 700;
      padding: 8px 6px;
      border-bottom: 1px solid #cbd5e1;
      text-align: center;
    }
    .charges-table th.th-desc { text-align: left; padding-left: 10px; }
    .charges-table th.th-num { text-align: right; padding-right: 10px; }
    .charges-table td {
      padding: 8px 6px;
      border-bottom: 1px solid #e2e8f0;
      color: #1e293b;
      text-align: center;
    }
    .charges-table td.td-desc { text-align: left; padding-left: 10px; font-weight: 600; }
    .charges-table td.td-num { text-align: right; padding-right: 10px; }
    .charges-table tr:nth-child(even) td { background: #f8fafc; }
    .total-band {
      background: #0f2942;
      color: #ffffff;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      font-weight: 800;
      font-size: 13px;
    }
    .in-words-row {
      padding: 8px 4px 12px;
      font-size: 11px;
      color: #334155;
    }
    .in-words-row strong {
      color: #0f172a;
    }
    .txn-box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 14px;
      font-size: 11px;
      margin-top: 4px;
      margin-bottom: 16px;
      background: #ffffff;
    }
    .txn-row {
      display: flex;
      margin-bottom: 5px;
      line-height: 1.35;
    }
    .txn-row:last-child { margin-bottom: 0; }
    .txn-lbl {
      width: 140px;
      color: #64748b;
    }
    .txn-val {
      font-weight: 700;
      color: #0f172a;
      flex: 1;
      font-family: monospace;
    }
    .footer-note {
      text-align: center;
      font-size: 9.5px;
      color: #64748b;
      font-style: italic;
      line-height: 1.4;
      border-top: 1px solid #f1f5f9;
      padding-top: 12px;
    }
    .footer-powered {
      font-size: 8.5px;
      color: #94a3b8;
      font-style: normal;
      margin-top: 3px;
    }
  </style>
</head>
<body>
  <div class="receipt-card">
    <!-- Top Header -->
    <div class="header-row">
      <div class="monogram-shield">
        <div class="monogram-text">${initials}</div>
        <div class="monogram-sub">HOA</div>
      </div>
      <div class="header-center">
        <div class="comm-title">${communityName}</div>
        <div class="comm-assoc">${associationName}</div>
        <div class="comm-addr">${communityAddress}</div>
      </div>
      <div class="brand-mark">
        <div class="brand-logo">
          <div class="brand-icon"></div>
          <div class="brand-text">nahom</div>
        </div>
        <div class="brand-sub">Smart Community App</div>
      </div>
    </div>

    <!-- Amber Accent Divider -->
    <div class="amber-divider"></div>

    <!-- Metadata 2-Column Summary Box -->
    <div class="meta-box">
      <div class="meta-item">
        <span class="meta-lbl">Owner</span>
        <span class="meta-val">: ${ownerName}</span>
      </div>
      <div class="meta-item">
        <span class="meta-lbl">Receipt Number</span>
        <span class="meta-val">: ${receiptNo}</span>
      </div>

      <div class="meta-item">
        <span class="meta-lbl">Tenant</span>
        <span class="meta-val">: ${tenantName}</span>
      </div>
      <div class="meta-item">
        <span class="meta-lbl">Receipt Date</span>
        <span class="meta-val">: ${paidDate}</span>
      </div>

      <div class="meta-item">
        <span class="meta-lbl">House</span>
        <span class="meta-val">: ${houseText}</span>
      </div>
      <div class="meta-item">
        <span class="meta-lbl">Payment Mode</span>
        <span class="meta-val">: ${paymentMode}</span>
      </div>

      <div class="meta-item">
        <span class="meta-lbl">Paid By</span>
        <span class="meta-val">: ${paidByName}</span>
      </div>
    </div>

    <!-- Section Ribbon -->
    <div class="ribbon-banner">Receipt</div>

    <!-- Charges Breakdown Table -->
    <table class="charges-table">
      <thead>
        <tr>
          <th class="th-desc">Description</th>
          <th>Charge Date</th>
          <th>Invoice No.</th>
          <th>Due Date</th>
          <th class="th-num">Charged Amount (₹)</th>
          <th class="th-num">Amount (₹)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="td-desc">${assessmentName}</td>
          <td>${invoiceDate}</td>
          <td>${invoiceNum}</td>
          <td>${dueDate}</td>
          <td class="td-num">${currentCharge.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          <td class="td-num">${currentCharge.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        </tr>
        ${previousOutstanding > 0 ? `
        <tr>
          <td class="td-desc">Previous Arrears</td>
          <td>${invoiceDate}</td>
          <td>${invoiceNum}</td>
          <td>${dueDate}</td>
          <td class="td-num">${previousOutstanding.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          <td class="td-num">${previousOutstanding.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        </tr>` : ''}
        ${lateFee > 0 ? `
        <tr>
          <td class="td-desc">Late Payment Fee</td>
          <td>${invoiceDate}</td>
          <td>${invoiceNum}</td>
          <td>${dueDate}</td>
          <td class="td-num">${lateFee.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          <td class="td-num">${lateFee.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        </tr>` : ''}
      </tbody>
    </table>

    <!-- Total Band -->
    <div class="total-band">
      <span>Total Amount Received</span>
      <span>₹ ${(paidAmount || totalDue).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
    </div>

    <!-- Amount in Words -->
    <div class="in-words-row">
      <strong>In Words:</strong> ${amountInWords}
    </div>

    <!-- Transaction Details Card -->
    <div class="txn-box">
      <div class="txn-row">
        <span class="txn-lbl">Account</span>
        <span class="txn-val">: ${bankAccount}</span>
      </div>
      <div class="txn-row">
        <span class="txn-lbl">Transaction ID</span>
        <span class="txn-val">: ${txnId}</span>
      </div>
      <div class="txn-row">
        <span class="txn-lbl">Payment Gateway</span>
        <span class="txn-val">: ${paymentGateway}</span>
      </div>
      <div class="txn-row">
        <span class="txn-lbl">Convenience Fee</span>
        <span class="txn-val">: Rs 0.00</span>
      </div>
      <div class="txn-row">
        <span class="txn-lbl">Description</span>
        <span class="txn-val" style="font-family: inherit;">: Online Payment against ${assessmentName} (Inv No - ${invoiceNum})</span>
      </div>
    </div>

    <!-- Footer Disclaimer -->
    <div class="footer-note">
      <p>This is a computer generated receipt and requires no authentication.</p>
      <p class="footer-powered">Powered by Nahom · Smart Community Living Platform</p>
    </div>
  </div>
</body>
</html>`;
}
