import { parseSharedPaymentText } from '../personalExpense.utils';

describe('parseSharedPaymentText', () => {
  it('reads amount and merchant', () => {
    expect(parseSharedPaymentText('Paid ₹1,250.50 to Ravi Stores on 12 Dec via UPI')).toMatchObject({ amount: '1250.50', merchant: 'Ravi Stores' });
  });
  it('accepts Rs and INR', () => {
    expect(parseSharedPaymentText('You sent Rs. 500 to Anita')?.amount).toBe('500');
    expect(parseSharedPaymentText('INR 75 paid to Cafe One.')).toMatchObject({ amount: '75', merchant: 'Cafe One' });
  });
  it('ignores text without an amount', () => {
    expect(parseSharedPaymentText('Hello, see you at 5')).toBeNull();
    expect(parseSharedPaymentText('')).toBeNull();
  });
});
