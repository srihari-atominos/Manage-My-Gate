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

export async function hasAiConsent(): Promise<boolean> {
  try {
    return (await storage.getItem(`${AI_CONSENT_KEY}${AI_CONSENT_VERSION}`)) === 'granted';
  } catch {
    return false;
  }
}

export async function grantAiConsent(): Promise<void> {
  await storage.setItem(`${AI_CONSENT_KEY}${AI_CONSENT_VERSION}`, 'granted');
}

export async function revokeAiConsent(): Promise<void> {
  await storage.removeItem(`${AI_CONSENT_KEY}${AI_CONSENT_VERSION}`);
}
