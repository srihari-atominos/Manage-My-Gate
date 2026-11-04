import { amountToWordsIndian, generateInvoiceHtml } from '../utils/invoicePdfUtility';

describe('invoicePdfUtility Mobile Generator', () => {
  describe('amountToWordsIndian', () => {
    it('converts amounts to exact Indian currency words', () => {
      expect(amountToWordsIndian(1750)).toBe('Rupees One Thousand Seven Hundred Fifty Only');
      expect(amountToWordsIndian(100)).toBe('Rupees One Hundred Only');
      expect(amountToWordsIndian(1650.50)).toBe('Rupees One Thousand Six Hundred Fifty and Fifty Paise Only');
      expect(amountToWordsIndian(0)).toBe('Rupees Zero Only');
      expect(amountToWordsIndian(-10)).toBe('Rupees Zero Only');
    });
  });

  describe('generateInvoiceHtml', () => {
    it('generates HTML matching the MyGate reference layout with Nahom branding', () => {
      const invoice = {
        _id: 'inv-12345678',
        invoiceNumber: '2586',
        currentCharge: 1650,
        totalDue: 1750,
        paidAmount: 1750,
        lateFeeAmount: 100,
        previousOutstanding: 0,
        status: 'PAID',
        paymentMethod: 'RAZORPAY',
        offlineReference: 'dfc85b1f27b349d4a02c9667055765cb',
        assessmentName: 'Maintenance Charges',
        unitNumber: '106',
        blockOrBuilding: 'A1',
        ownerName: 'Guru',
        tenantName: 'Naveen',
        paidBy: 'Guru',
        gateway: 'paytm',
      };

      const html = generateInvoiceHtml(invoice, {
        communityName: 'Asian Gardens',
        communityAddress: '253A/108, MTH road, Villivakkam, Chennai - 600049',
        bankAccount: 'INDIAN BANK 2397',
      });

      expect(html).toContain('Asian Gardens');
      expect(html).toContain('253A/108, MTH road, Villivakkam');
      expect(html).toContain('nahom');
      expect(html).toContain('Owner');
      expect(html).toContain('Guru');
      expect(html).toContain('Tenant');
      expect(html).toContain('Naveen');
      expect(html).toContain('BLOCK A1-106');
      expect(html).toContain('Receipt');
      expect(html).toContain('Total Amount Received');
      expect(html).toContain('1,750.00');
      expect(html).toContain('Rupees One Thousand Seven Hundred Fifty Only');
      expect(html).toContain('INDIAN BANK 2397');
      expect(html).toContain('dfc85b1f27b349d4a02c9667055765cb');
      expect(html).toContain('This is a computer generated receipt and requires no authentication.');
      expect(html).toContain('Powered by Nahom');
    });
  });
});
