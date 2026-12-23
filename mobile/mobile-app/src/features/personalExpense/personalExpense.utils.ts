export const formatINR = (minor: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format((Number(minor) || 0) / 100);
export const rupeesToNumber = (value: string | number) => { const amount = Number(String(value).replace(/,/g, '')); if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter an amount greater than zero.'); return Math.round((amount + Number.EPSILON) * 100) / 100; };
export const localDate = (date = new Date()) => { const y = date.getFullYear(); const m = String(date.getMonth() + 1).padStart(2, '0'); const d = String(date.getDate()).padStart(2, '0'); return `${y}-${m}-${d}`; };
export const localPeriod = (date = new Date()) => localDate(date).slice(0, 7);
export const shiftPeriod = (period: string, direction: number) => { const [year, month] = period.split('-').map(Number); return localPeriod(new Date(year, month - 1 + direction, 1)); };
export const validateTransaction = (input: { amount: string; categoryId: string; transactionDate: string; paymentMethod: string }) => { if (!input.categoryId) return 'Choose a category.'; if (!input.paymentMethod) return 'Choose a payment method.'; try { rupeesToNumber(input.amount); } catch (error) { return error instanceof Error ? error.message : 'Invalid amount.'; } if (!/^\d{4}-\d{2}-\d{2}$/.test(input.transactionDate)) return 'Use YYYY-MM-DD for the transaction date.'; const parsed = new Date(`${input.transactionDate}T00:00:00.000Z`); if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== input.transactionDate) return 'Enter a valid calendar date.'; return null; };
/**
 * Reads a payment message shared as text (for example from GPay or an SMS: "Paid ₹500 to Ravi Stores")
 * into form values. Returns null when no amount is found, so unrelated shared text is never turned into an expense.
 */
export const parseSharedPaymentText = (raw: string): { amount: string; merchant: string; notes: string } | null => {
  const text = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 2000);
  if (!text) return null;
  const amountMatch = text.match(/(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!amountMatch) return null;
  const amount = amountMatch[1].replace(/,/g, '');
  if (!(Number(amount) > 0)) return null;
  const merchantMatch =
    text.match(/\b(?:paid|sent|payment)\b[^.]*?\bto\s+([A-Za-z0-9][A-Za-z0-9 &.'_-]{1,60}?)(?=\s+(?:on|via|using|from|for|ref|upi|at)\b|[.,;]|$)/i) ||
    text.match(/\bto\s+([A-Za-z0-9][A-Za-z0-9 &.'_-]{1,60}?)(?=\s+(?:on|via|using|from|for|ref|upi|at)\b|[.,;]|$)/i);
  return { amount, merchant: merchantMatch ? merchantMatch[1].trim() : '', notes: text.slice(0, 300) };
};
