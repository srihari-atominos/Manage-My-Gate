/**
 * Verifies Banking Vault credentials (Account Name, Account Number, IFSC Code).
 * @param {object} credentials - Credentials object containing accountName, accountNumber, ifscCode
 * @returns {Promise<boolean>} Resolves true if valid, throws error otherwise
 */
export async function verify(credentials) {
  const { accountName, accountNumber, ifscCode } = credentials || {};

  if (!accountName || typeof accountName !== 'string' || !accountName.trim()) {
    throw new Error('Account Name (accountName) is required for Banking Vault integration.');
  }

  if (!accountNumber || typeof accountNumber !== 'string' || !/^\d{9,18}$/.test(accountNumber.trim())) {
    throw new Error('Account Number (accountNumber) must be a numeric string between 9 and 18 digits.');
  }

  const cleanIfsc = (ifscCode || '').trim().toUpperCase();
  if (!cleanIfsc || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
    throw new Error('IFSC Code (ifscCode) must be a valid 11-character Indian Financial System Code format (e.g. SBIN0001234).');
  }

  const upi = String(credentials?.upiId || '').trim();
  if (upi && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(upi)) {
    throw new Error('UPI ID must look like name@bank.');
  }

  // Confirm the IFSC really exists (public Razorpay IFSC directory). A typo that still matches the pattern
  // is caught here. If the directory cannot be reached, the format check above is all we can enforce.
  try {
    const res = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(cleanIfsc)}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 404) {
      throw new Error(`IFSC Code ${cleanIfsc} was not found. Check the code and try again.`);
    }
  } catch (err) {
    if (String(err.message).includes('was not found')) throw err;
  }

  return true;
}

export default {
  verify,
};
