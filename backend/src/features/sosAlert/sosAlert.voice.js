import logger from '../../utils/logger.utils.js';
import integrationHubService from '../integrationHub/integrationHub.service.js';

const MSG91_VOICE_URL = 'https://control.msg91.com/api/v5/voice/call';

/**
 * Normalize phone numbers to digits with country code for MSG91 Voice API (e.g. 919876543210).
 */
export function normalizeMsg91Phone(rawPhone, defaultCountryCode = process.env.MSG91_DEFAULT_COUNTRY_CODE || '91') {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length < 7) return '';
  if (digits.length === 10 && defaultCountryCode) {
    return `${String(defaultCountryCode).replace(/\D/g, '')}${digits}`;
  }
  return digits;
}

/**
 * Resolve MSG91 Voice credentials from IntegrationHub for the org, falling back to env vars.
 */
async function resolveMsg91VoiceCredentials(orgId) {
  try {
    if (orgId && typeof integrationHubService?.getDecryptedCredentials === 'function') {
      const creds = await integrationHubService.getDecryptedCredentials(orgId, 'msg91');
      if (creds?.authKey && creds?.voiceTemplate && creds?.callerId) {
        return {
          authKey: creds.authKey.trim(),
          template: creds.voiceTemplate.trim(),
          callerId: normalizeMsg91Phone(creds.callerId),
        };
      }
    }
  } catch (err) {
    logger.warn(`[SOS Voice] IntegrationHub MSG91 lookup skipped: ${err?.message}`);
  }

  const authKey = process.env.MSG91_AUTH_KEY?.trim();
  const template = process.env.MSG91_VOICE_TEMPLATE?.trim();
  const callerId = normalizeMsg91Phone(process.env.MSG91_CALLER_ID);

  if (authKey && template && callerId) {
    return { authKey, template, callerId };
  }
  return null;
}

/**
 * Build MSG91 v5 Voice API JSON payload for an SOS emergency alert.
 */
export function buildSosVoicePayload({ template, callerId, clientNumber, alert }) {
  const villaDigits = String(alert?.villaNumber || '').replace(/\D/g, '') || '0';

  return {
    template,
    caller_id: callerId,
    client_number: clientNumber,
    variables: {
      var1: {
        type: 'number',
        as_digits: true,
        value: villaDigits,
      },
    },
  };
}

/**
 * Trigger automated outbound voice calls via MSG91 v5 Voice API.
 */
export async function dispatchSosVoiceCalls({ orgId, alert, phoneNumbers = [] }, fetchImpl = globalThis.fetch) {
  const uniquePhones = [
    ...new Set(
      (phoneNumbers || [])
        .map((p) => normalizeMsg91Phone(p))
        .filter(Boolean)
    ),
  ];

  if (uniquePhones.length === 0) {
    return { attempted: 0, succeeded: 0, failed: 0, provider: 'msg91', skipped: true };
  }

  const creds = await resolveMsg91VoiceCredentials(orgId);
  if (!creds) {
    logger.warn(
      '[SOS Voice] MSG91 Voice credentials (MSG91_AUTH_KEY, MSG91_VOICE_TEMPLATE, MSG91_CALLER_ID) not configured; skipping automated voice calls.',
      { orgId, alertId: alert?._id, recipientCount: uniquePhones.length }
    );
    return { attempted: 0, succeeded: 0, failed: 0, provider: 'msg91', skipped: true };
  }

  const results = await Promise.allSettled(
    uniquePhones.map(async (clientNumber) => {
      const payload = buildSosVoicePayload({
        template: creds.template,
        callerId: creds.callerId,
        clientNumber,
        alert,
      });

      const res = await fetchImpl(MSG91_VOICE_URL, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          authkey: creds.authKey,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => res.statusText);
        throw new Error(`MSG91 Voice HTTP ${res.status}: ${text}`);
      }
      return await res.json();
    })
  );

  let succeeded = 0;
  let failed = 0;
  results.forEach((r, idx) => {
    if (r.status === 'fulfilled') {
      succeeded += 1;
    } else {
      failed += 1;
      logger.error(`[SOS Voice] MSG91 call failed for ${uniquePhones[idx]}:`, r.reason?.message || r.reason);
    }
  });

  return {
    attempted: uniquePhones.length,
    succeeded,
    failed,
    provider: 'msg91',
    skipped: false,
  };
}

export default {
  normalizeMsg91Phone,
  buildSosVoicePayload,
  dispatchSosVoiceCalls,
};
