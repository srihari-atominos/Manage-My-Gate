/** Hides all but the last three digits, e.g. "••••••210". The real number is only used to place a call. */
export const maskPhone = (phone?: string | null): string => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits ? `••••••${digits.slice(-3)}` : '';
};
