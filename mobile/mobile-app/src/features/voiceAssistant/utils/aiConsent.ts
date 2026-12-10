import { storage } from '@/src/utils/storage';

/**
 * App Store Review Guideline 5.1.2(i): apps must clearly disclose where personal data will be
 * shared with third parties, including third-party AI, and obtain explicit permission first.
 *
 * The Nahom AI Assistant sends the user's voice/text requests and the community context needed to
 * answer them (via Nahom servers) to Google's Gemini models. Consent is recorded per device and
 * versioned so the prompt re-appears if the disclosure materially changes.
 */
export const AI_CONSENT_VERSION = 1;
const AI_CONSENT_KEY = 'nahom_ai_assistant_consent_v';

// Cached after the first read so opening the assistant doesn't wait on secure storage each time.
let cachedConsent: boolean | null = null;

/** Synchronous answer when already known (null = not read yet). */
export function peekAiConsent(): boolean | null {
  return cachedConsent;
}

export async function hasAiConsent(): Promise<boolean> {
  if (cachedConsent !== null) return cachedConsent;
  try {
    cachedConsent = (await storage.getItem(`${AI_CONSENT_KEY}${AI_CONSENT_VERSION}`)) === 'granted';
  } catch {
    cachedConsent = false;
  }
  return cachedConsent;
}

export async function grantAiConsent(): Promise<void> {
  cachedConsent = true;
  await storage.setItem(`${AI_CONSENT_KEY}${AI_CONSENT_VERSION}`, 'granted');
}

export async function revokeAiConsent(): Promise<void> {
  cachedConsent = false;
  await storage.removeItem(`${AI_CONSENT_KEY}${AI_CONSENT_VERSION}`);
}
