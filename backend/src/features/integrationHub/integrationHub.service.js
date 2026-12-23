import integrationHubRepository from './integrationHub.repository.js';
import { verifyProviderConnection } from './utils/providers/index.js';
import { encryptGCM, decrypt, decryptGCM } from './utils/crypto.util.js';
import { getCatalogEntry, PLATFORM_ONLY_PROVIDERS } from './integrationHub.catalog.js';
import auditLogService from '../auditLog/auditLog.services.js';
import logger from '../../utils/logger.utils.js';
import HttpError from '../../utils/httpError.utils.js';
import User from '../user/user.model.js';
import { notifyIntegrationChange } from './integrationHub.notify.js';

const maskAccountNumber = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length > 4 ? `${'X'.repeat(digits.length - 4)}${digits.slice(-4)}` : digits ? 'XXXX' : '';
};

const actorDisplayName = async (userId) => {
  if (!userId) return '';
  try {
    const u = await User.findById(userId).select('name username').lean();
    return u?.name || u?.username || '';
  } catch {
    return '';
  }
};

const decryptCredentialDoc = (cred, orgId) =>
  cred.authTag
    ? decryptGCM(cred.encryptedValue, cred.iv, cred.authTag, cred.kv === 2 ? orgId : null)
    : decrypt(cred.encryptedValue, cred.iv, cred.authTag);

/** Never put a credential value in a log or an audit entry: only names and outcomes. */
const audit = async (action, { orgId, userId, connection, details = {} }) => {
  try {
    await auditLogService.logEvent({
      actorId: userId || undefined,
      action: `Integration Hub: ${action}`,
      targetId: orgId,
      metadata: {
        connectionId: String(connection?._id || ''),
        provider: connection?.provider || '',
        accountLabel: connection?.accountLabel || '',
        ...details,
      },
    });
  } catch (err) {
    logger.warn(`[IntegrationHub] audit log failed: ${err.message}`);
  }
};

const sanitizeConnection = (connection) => ({
  id: connection._id,
  provider: connection.provider,
  accountLabel: connection.accountLabel,
  status: connection.status,
  configuredKeys: (connection.credentials || []).map((c) => c.key),
  lastCheck: connection.lastCheck || null,
});

/**
 * Service class for orchestrating the business logic of integrationHub.
 */
export class IntegrationHubService {
  /** Platform-level providers (login OTP, platform mail, ...) may only be configured by platform admins. */
  assertMayConfigure(provider, isPlatform) {
    if (PLATFORM_ONLY_PROVIDERS.includes(String(provider).toLowerCase()) && !isPlatform) {
      throw new HttpError(403, 'Only platform administrators can configure this integration.');
    }
  }

  /**
   * Keep only the fields this provider defines and drop empty optional ones, so junk keys are never stored.
   * Required fields are checked by the validator and the provider verifier.
   */
  pickKnownFields(provider, credentials = {}) {
    const entry = getCatalogEntry(provider);
    if (!entry) throw new HttpError(400, `Unsupported provider: ${provider}`);
    const picked = {};
    for (const field of entry.fields) {
      const value = credentials[field.name];
      if (value === undefined || value === null || String(value).trim() === '') continue;
      picked[field.name] = String(value).trim();
    }
    return picked;
  }

  /** Banking credentials get a per-community key (kv 2); everything else keeps the shared vault key. */
  encryptAll(credentials, orgId = null, provider = '') {
    const perCommunity = provider === 'banking' && Boolean(orgId);
    return Object.entries(credentials).map(([key, value]) => {
      const { encryptedValue, iv, authTag } = encryptGCM(String(value), perCommunity ? orgId : null);
      return { key, encryptedValue, iv, authTag, kv: perCommunity ? 2 : 1 };
    });
  }

  /** What may be stored in the clear for display: masked number and last 4 digits only. */
  bankSummaryPatch(provider, credentials) {
    if (provider !== 'banking') return {};
    const masked = maskAccountNumber(credentials.accountNumber);
    return { bankSummary: { accountNumberMasked: masked, last4: String(credentials.accountNumber || '').slice(-4) } };
  }

  decryptAll(connection) {
    const out = {};
    for (const cred of connection.credentials || []) out[cred.key] = decryptCredentialDoc(cred, connection.orgId);
    return out;
  }

  /**
   * Connect an integration by validating the connection and saving the credentials.
   */
  async connect(userId, orgId, provider, accountLabel, credentials, { isPlatform = false } = {}) {
    if (!userId || !orgId || !provider || !accountLabel || !credentials) {
      throw new HttpError(400, 'User ID, Organization ID, provider, accountLabel, and credentials are required.');
    }
    const providerLower = provider.toLowerCase();
    this.assertMayConfigure(providerLower, isPlatform);

    const clean = this.pickKnownFields(providerLower, credentials);
    if (Object.keys(clean).length === 0) {
      throw new HttpError(400, 'No credential values were provided.');
    }

    try {
      await verifyProviderConnection(providerLower, clean);
    } catch (err) {
      throw new HttpError(400, err.message);
    }

    const connection = await integrationHubRepository.upsertConnection(
      userId,
      orgId,
      providerLower,
      accountLabel,
      this.encryptAll(clean, orgId, providerLower),
      'connected',
      undefined,
      this.bankSummaryPatch(providerLower, clean)
    );

    await audit('Integration Connected', { orgId, userId, connection, details: { keys: Object.keys(clean) } });
    await notifyIntegrationChange({
      orgId, actorId: userId, actorName: await actorDisplayName(userId), connection, action: 'connected',
      changedKeys: Object.keys(clean),
      extra: providerLower === 'banking' ? `New account ${maskAccountNumber(clean.accountNumber)} (${clean.ifscCode}).` : '',
    });
    return sanitizeConnection(connection);
  }

  /**
   * Paginated connections for a community, without secrets.
   */
  async getList(orgId, provider, page = 1, limit = 10) {
    if (!orgId) {
      throw new HttpError(400, 'Organization ID is required.');
    }
    const safeLimit = Math.min(Math.max(1, Number(limit) || 10), 100);
    const safePage = Math.max(1, Number(page) || 1);
    const { data, totalRecords } = await integrationHubRepository.getConnectionsPaginated(
      orgId,
      provider,
      (safePage - 1) * safeLimit,
      safeLimit
    );

    const bankingSummaries = {};
    for (const conn of data.filter((c) => c.provider === 'banking')) {
      if (conn.bankSummary?.accountNumberMasked) {
        bankingSummaries[String(conn._id)] = { accountNumberMasked: conn.bankSummary.accountNumberMasked, last4: conn.bankSummary.last4 };
        continue;
      }
      try {
        const full = await integrationHubRepository.getConnectionById(conn._id, orgId);
        const c = this.decryptAll(full);
        bankingSummaries[String(conn._id)] = {
          accountName: c.accountName || '',
          accountNumberMasked: maskAccountNumber(c.accountNumber),
          ifscCode: c.ifscCode || '',
        };
      } catch (err) {
        logger.warn(`[IntegrationHub] banking summary failed: ${err.message}`);
      }
    }

    return {
      data: data.map((conn) => ({
        bankSummary: bankingSummaries[String(conn._id)] || undefined,
        id: conn._id,
        provider: conn.provider,
        accountLabel: conn.accountLabel,
        status: conn.status,
        configuredKeys: conn.configuredKeys || [],
        lastCheck: conn.lastCheck || null,
        createdAt: conn.createdAt,
        updatedAt: conn.updatedAt,
      })),
      pagination: {
        totalRecords,
        currentPage: safePage,
        totalPages: Math.ceil(totalRecords / safeLimit) || 1,
        limit: safeLimit,
      },
    };
  }

  /**
   * Delete a connection after checking it is not in use by any role of THIS community.
   */
  async deleteConnection(connectionId, orgId, { userId = null, isPlatform = false } = {}) {
    if (!connectionId || !orgId) {
      throw new HttpError(400, 'Connection ID and Organization ID are required.');
    }
    const existing = await integrationHubRepository.getConnectionById(connectionId, orgId);
    if (!existing) throw new HttpError(404, `No connection found for ID: ${connectionId}`);
    this.assertMayConfigure(existing.provider, isPlatform);

    // Dynamic import to prevent circular dependency
    const roleService = (await import('../role/role.services.js')).default;
    if (await roleService.isConnectionInUse(connectionId)) {
      throw new HttpError(409, 'Cannot delete. This connection is currently mapped to an active role. Update its credentials instead, or remove it from the role first.');
    }

    const connection = await integrationHubRepository.deleteConnectionById(connectionId, orgId);
    if (!connection) throw new HttpError(404, `No connection found for ID: ${connectionId}`);

    await audit('Integration Disconnected', { orgId, userId, connection });
    await notifyIntegrationChange({
      orgId, actorId: userId, actorName: await actorDisplayName(userId), connection, action: 'disconnected',
    });
    return { id: connection._id, provider: connection.provider, status: 'disconnected' };
  }

  /**
   * Change the label and/or rotate credentials. Blank credential fields keep the stored value, so an admin can
   * replace just the secret without re-typing everything; the result is verified before it is saved.
   */
  async updateConnection(connectionId, orgId, { accountLabel, credentials } = {}, { userId = null, isPlatform = false } = {}) {
    if (!connectionId || !orgId) {
      throw new HttpError(400, 'Connection ID and Organization ID are required.');
    }
    const existing = await integrationHubRepository.getConnectionById(connectionId, orgId);
    if (!existing) throw new HttpError(404, `No connection found for ID: ${connectionId}`);
    this.assertMayConfigure(existing.provider, isPlatform);

    const patch = {};
    if (accountLabel) patch.accountLabel = String(accountLabel).trim();

    let changedKeys = [];
    let accountChange = '';
    if (credentials && Object.keys(credentials).length > 0) {
      const incoming = this.pickKnownFields(existing.provider, credentials);
      changedKeys = Object.keys(incoming);
      if (changedKeys.length > 0) {
        const previous = this.decryptAll(existing);
        const merged = { ...previous, ...incoming };
        if (existing.provider === 'banking') {
          accountChange =
            `Account ${maskAccountNumber(previous.accountNumber)} (${previous.ifscCode}) -> ` +
            `${maskAccountNumber(merged.accountNumber)} (${merged.ifscCode}).`;
        }
        try {
          await verifyProviderConnection(existing.provider, merged);
        } catch (err) {
          throw new HttpError(400, err.message);
        }
        patch.credentials = this.encryptAll(merged, orgId, existing.provider);
        Object.assign(patch, this.bankSummaryPatch(existing.provider, merged));
        patch.lastCheck = { ok: true, at: new Date(), message: 'Verified when updated' };
      }
    }
    if (Object.keys(patch).length === 0) {
      throw new HttpError(400, 'Nothing to update.');
    }

    let connection;
    try {
      connection = await integrationHubRepository.updateConnection(connectionId, orgId, patch);
    } catch (err) {
      if (err?.code === 11000) {
        throw new HttpError(409, 'Another connection of this provider already uses that label.');
      }
      throw err;
    }
    if (!connection) throw new HttpError(404, `No connection found for ID: ${connectionId}`);

    await audit(changedKeys.length ? 'Integration Credentials Updated' : 'Integration Label Updated', {
      orgId,
      userId,
      connection,
      details: { keys: changedKeys, labelChanged: Boolean(accountLabel) },
    });
    await notifyIntegrationChange({
      orgId, actorId: userId, actorName: await actorDisplayName(userId), connection,
      action: changedKeys.length ? 'updated' : 'relabelled', changedKeys, extra: accountChange,
    });
    return sanitizeConnection(connection);
  }

  /** Backwards-compatible alias: label-only update. */
  async updateConnectionLabel(connectionId, orgId, newLabel, options = {}) {
    if (!newLabel) throw new HttpError(400, 'Connection ID, Organization ID, and new label are required.');
    return this.updateConnection(connectionId, orgId, { accountLabel: newLabel }, options);
  }

  /**
   * "Test connection": re-verifies the STORED credentials with the provider and records the outcome.
   * Does not change `status`, so a temporary network problem never switches a working integration off.
   */
  async testConnection(connectionId, orgId, { userId = null, isPlatform = false } = {}) {
    const existing = await integrationHubRepository.getConnectionById(connectionId, orgId);
    if (!existing) throw new HttpError(404, `No connection found for ID: ${connectionId}`);
    this.assertMayConfigure(existing.provider, isPlatform);

    let ok = true;
    let message = 'Connection works.';
    try {
      await verifyProviderConnection(existing.provider, this.decryptAll(existing));
    } catch (err) {
      ok = false;
      message = String(err.message || 'Verification failed').slice(0, 300);
    }
    const check = { ok, at: new Date(), message };
    await integrationHubRepository.recordCheck(connectionId, orgId, check);
    await audit('Integration Tested', { orgId, userId, connection: existing, details: { ok } });
    return { id: existing._id, provider: existing.provider, ...check };
  }

  /**
   * Retrieve and decrypt credentials for a specific connection.
   * Strictly for internal cross-feature use. Supports both GCM and CBC decryption.
   * @param {string} connectionId - ID of the connection
   * @param {string} [expectedOrgId=null] - Optional expected Organization ID to enforce tenant isolation
   * @returns {Promise<object>} Raw decrypted credentials key-value object
   */
  async getDecryptedCredentialsById(connectionId, expectedOrgId = null) {
    if (!connectionId) {
      throw new HttpError(400, 'Connection ID is required.');
    }
    const connection = await integrationHubRepository.getConnectionById(connectionId);
    if (!connection) {
      throw new HttpError(404, `Connection with ID ${connectionId} not found.`);
    }

    if (connection.orgId && !connection.isGlobal) {
      if (!expectedOrgId) {
        throw new HttpError(400, 'Tenant context (expectedOrgId) is required for tenant-scoped integration credentials.');
      }
      if (String(connection.orgId) !== String(expectedOrgId)) {
        throw new HttpError(403, 'Access denied: Integration connection belongs to another organization.');
      }
    }

    const decryptedCredentials = {};
    for (const cred of connection.credentials) {
      if (cred.authTag) {
        decryptedCredentials[cred.key] = decryptGCM(cred.encryptedValue, cred.iv, cred.authTag, cred.kv === 2 ? connection.orgId : null);
      } else {
        decryptedCredentials[cred.key] = decrypt(cred.encryptedValue, cred.iv, cred.authTag);
      }
    }

    return decryptedCredentials;
  }

  /**
   * Whether a community has a usable Razorpay connection.
   */
  async isProviderConfigured(orgId, provider = 'razorpay') {
    if (!orgId) return false;
    const connection = await integrationHubRepository.findConnectionByOrgAndProvider(orgId, provider);
    if (!connection || connection.status !== 'connected' || !Array.isArray(connection.credentials)) {
      return false;
    }
    const credKeys = connection.credentials.map((c) => c.key);
    const hasKeyId = credKeys.includes('keyId') || credKeys.includes('key_id');
    const hasKeySecret = credKeys.includes('keySecret') || credKeys.includes('key_secret');
    return hasKeyId && hasKeySecret;
  }

  /**
   * Decrypted credentials for a community by provider key (payments and other internal services).
   */
  async getDecryptedCredentials(orgId, provider = 'razorpay') {
    if (!orgId) {
      throw new HttpError(400, 'Organization ID is required.');
    }

    const connection = await integrationHubRepository.findConnectionByOrgAndProvider(orgId, provider);
    let decryptedCredentials = {};
    let isConfigured = false;

    if (connection && connection.status === 'connected' && connection.credentials) {
      decryptedCredentials = this.decryptAll(connection);
      const keyId = decryptedCredentials.keyId || decryptedCredentials.key_id;
      const keySecret = decryptedCredentials.keySecret || decryptedCredentials.key_secret;
      if (keyId && keySecret) {
        isConfigured = true;
      }
    }

    const keyId = decryptedCredentials.keyId || decryptedCredentials.key_id || '';
    const keySecret = decryptedCredentials.keySecret || decryptedCredentials.key_secret || '';

    return {
      ...decryptedCredentials,
      keyId,
      keySecret,
      key_id: keyId,
      key_secret: keySecret,
      isConfigured,
    };
  }

  /** Masked community bank account for screens, invoices, receipts and reports. Null when none is saved. */
  async getBankSummary(orgId) {
    if (!orgId) return null;
    const connection = await integrationHubRepository.findConnectionByOrgAndProvider(orgId, 'banking');
    if (!connection || connection.status !== 'connected') return null;
    try {
      const c = this.decryptAll(connection);
      return {
        accountName: c.accountName || '',
        accountNumberMasked: maskAccountNumber(c.accountNumber),
        ifscCode: c.ifscCode || '',
        upiId: c.upiId || '',
      };
    } catch (err) {
      logger.warn(`[IntegrationHub] bank summary failed: ${err.message}`);
      return null;
    }
  }

  /**
   * FULL account details, for server-side payout calls only (vendor / staff payments). Never return this to a
   * client: use getBankSummary for anything shown on screen.
   */
  async getDestinationAccount(orgId) {
    const connection = await integrationHubRepository.findConnectionByOrgAndProvider(orgId, 'banking');
    if (!connection || connection.status !== 'connected') throw new HttpError(409, 'No community bank account is saved.');
    const c = this.decryptAll(connection);
    return { accountName: c.accountName, accountNumber: c.accountNumber, ifscCode: c.ifscCode };
  }

  /**
   * "Pay by bank transfer" card for residents: masked by default, plus a UPI QR when a UPI ID is saved.
   * Pass { reveal: true } to include the full account number; every reveal is audit-logged.
   */
  async getTransferDetails(orgId, { userId = null, reveal = false, amount, invoiceNumber } = {}) {
    const summary = await this.getBankSummary(orgId);
    if (!summary) return null;

    const out = { ...summary };
    if (reveal) {
      const full = await this.getDestinationAccount(orgId);
      out.accountNumber = full.accountNumber;
      await audit('Bank Account Revealed', {
        orgId,
        userId,
        connection: { provider: 'banking', accountLabel: '' },
        details: {},
      });
    }

    if (summary.upiId) {
      const params = new URLSearchParams({ pa: summary.upiId, pn: summary.accountName, cu: 'INR' });
      const amt = Number(amount);
      if (Number.isFinite(amt) && amt > 0) params.set('am', amt.toFixed(2));
      if (invoiceNumber) params.set('tn', `Maintenance ${String(invoiceNumber).slice(0, 40)}`);
      out.upiLink = `upi://pay?${params.toString()}`;
      const QRCode = (await import('qrcode')).default;
      out.upiQrDataUrl = await QRCode.toDataURL(out.upiLink, { margin: 1, width: 280 });
    }
    return out;
  }

  /** Treasurer dashboard: readiness, saved account, latest payouts and this month's reconciliation. */
  async getTreasurerSummary(orgId) {
    const readiness = await this.getPaymentsReadiness(orgId);
    const now = new Date();
    const summary = { readiness, settlements: [], reconciliation: null, razorpayError: null };
    if (readiness.razorpayConnected) {
      try {
        summary.settlements = (await this.getSettlements(orgId, { count: 5 })).slice(0, 5);
        const r = await this.reconcileSettlements(orgId, { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 });
        summary.reconciliation = {
          period: r.period,
          matched: r.matched,
          notYetSettledCount: r.notYetSettled.length,
          notYetSettledAmount: r.notYetSettled.reduce((t, p) => t + (p.amount || 0), 0),
          settledNotRecordedCount: r.settledNotRecorded.length,
        };
      } catch (err) {
        summary.razorpayError = String(err.message || 'Could not reach Razorpay').slice(0, 200);
      }
    }
    return summary;
  }

  /** Onboarding check: can this community collect and receive online payments? */
  async getPaymentsReadiness(orgId) {
    const [razorpay, bank] = await Promise.all([this.isProviderConfigured(orgId, 'razorpay'), this.getBankSummary(orgId)]);
    const missing = [];
    if (!razorpay) missing.push('Connect Razorpay to collect online payments.');
    if (!bank) missing.push('Save the community bank account to receive settlements.');
    return { ready: missing.length === 0, razorpayConnected: razorpay, bankAccountSaved: Boolean(bank), bankAccount: bank, missing };
  }

  async razorpayGet(orgId, path) {
    const creds = await this.getDecryptedCredentials(orgId, 'razorpay');
    if (!creds.isConfigured) throw new HttpError(409, 'Razorpay is not connected for this community.');
    const res = await fetch(`https://api.razorpay.com${path}`, {
      headers: { Authorization: 'Basic ' + Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64') },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new HttpError(502, `Razorpay request failed (${res.status}).`);
    return res.json();
  }

  /** Payout status shown to admins: Razorpay's own settlements to the community bank account. */
  async getSettlements(orgId, { count = 20, skip = 0 } = {}) {
    const safeCount = Math.min(Math.max(1, Number(count) || 20), 100);
    const data = await this.razorpayGet(orgId, `/v1/settlements?count=${safeCount}&skip=${Math.max(0, Number(skip) || 0)}`);
    return (data.items || []).map((s) => ({
      id: s.id,
      amount: (s.amount || 0) / 100,
      fees: (s.fees || 0) / 100,
      tax: (s.tax || 0) / 100,
      status: s.status,
      utr: s.utr || null,
      createdAt: s.created_at ? new Date(s.created_at * 1000) : null,
    }));
  }

  /**
   * Reconcile one month: Razorpay payments that were settled to the bank against successful online payments
   * recorded in this system.
   */
  async reconcileSettlements(orgId, { year, month }) {
    const y = Number(year);
    const m = Number(month);
    if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
      throw new HttpError(400, 'A valid year and month are required.');
    }
    const recon = await this.razorpayGet(orgId, `/v1/settlements/recon/combined?year=${y}&month=${m}&count=1000`);
    const settledIds = new Set((recon.items || []).filter((i) => i.type === 'payment').map((i) => i.entity_id));

    const Payment = (await import('../payment/payment.model.js')).default;
    const from = new Date(Date.UTC(y, m - 1, 1));
    const to = new Date(Date.UTC(y, m, 1));
    const local = await Payment.find({
      orgId,
      gateway: 'razorpay',
      status: { $in: ['success', 'PAID'] },
      type: 'Payment',
      paymentDate: { $gte: from, $lt: to },
    })
      .select('gatewayTransactionId amount paymentDate')
      .lean();

    const localIds = new Set(local.map((p) => p.gatewayTransactionId).filter(Boolean));
    const notYetSettled = local.filter((p) => p.gatewayTransactionId && !settledIds.has(p.gatewayTransactionId));
    const settledNotRecorded = [...settledIds].filter((id) => !localIds.has(id));

    return {
      period: { year: y, month: m },
      recordedOnlinePayments: local.length,
      settledPayments: settledIds.size,
      notYetSettled: notYetSettled.map((p) => ({ paymentId: p.gatewayTransactionId, amount: p.amount, paymentDate: p.paymentDate })),
      settledNotRecorded,
      matched: local.length - notYetSettled.length,
    };
  }

  async findSmtpConnection(orgId, session = null) {
    if (!orgId) {
      throw new HttpError(400, 'Organization ID is required.');
    }
    return await integrationHubRepository.findSmtpConnection(orgId, session);
  }

  /**
   * Community-level connection by orgId and provider (connected status only).
   */
  async getConnectionByOrgAndProvider(orgId, provider, session = null) {
    if (!orgId || !provider) return null;
    return await integrationHubRepository.findConnectionByOrgAndProvider(orgId, provider, session);
  }

  /**
   * Platform-level connection by provider (read from the PLATFORM organisation only, never from a community).
   */
  async getGlobalConnectionByProvider(provider, session = null) {
    if (!provider) {
      throw new HttpError(400, 'Provider is required.');
    }
    return await integrationHubRepository.findPlatformConnection(provider, { session });
  }
}

export default new IntegrationHubService();
