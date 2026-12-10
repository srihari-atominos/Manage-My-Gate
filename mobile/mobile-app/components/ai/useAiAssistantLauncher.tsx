import React, { useCallback, useState } from 'react';
import {
  useVoiceAssistant,
  AiDataConsentModal,
  hasAiConsent,
  grantAiConsent,
} from '@/src/features/voiceAssistant';
import { peekAiConsent } from '@/src/features/voiceAssistant/utils/aiConsent';

/** Residents and admins can use the AI assistant (same rule as the header button). */
export function canUseAiAssistant(user: any): boolean {
  const roleLower = ((user?.role || (Array.isArray(user?.roles) ? user?.roles[0] : '') || '') as string).toLowerCase();
  const isResidentRole = /resident|tenant|owner|family/i.test(roleLower);
  const isAdminRole = /admin|superadmin|manager|executive|director/i.test(roleLower) || user?.isPlatform === true;
  return isResidentRole || isAdminRole;
}

/**
 * Opens the AI assistant. Guideline 5.1.2(i): the data-sharing consent is asked once before
 * the first session. Render `consentModal` once in the screen that calls `launch`.
 */
export function useAiAssistantLauncher() {
  const { startSession } = useVoiceAssistant();
  const [consentVisible, setConsentVisible] = useState(false);

  // Warm the consent cache so the first tap/swipe opens instantly.
  React.useEffect(() => {
    void hasAiConsent();
  }, []);

  const launch = useCallback(async () => {
    // Known consent: open straight away without waiting on storage.
    if (peekAiConsent() === true || (await hasAiConsent())) {
      void startSession();
    } else {
      setConsentVisible(true);
    }
  }, [startSession]);

  const agree = useCallback(async () => {
    await grantAiConsent();
    setConsentVisible(false);
    void startSession();
  }, [startSession]);

  const consentModal = (
    <AiDataConsentModal
      visible={consentVisible}
      onAgree={agree}
      onDecline={() => setConsentVisible(false)}
    />
  );

  return { launch, consentModal };
}
