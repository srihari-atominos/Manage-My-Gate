import { useCallback } from 'react';
import { useDispatch, useStore } from 'react-redux';
import { addMessage, openModal, setMode } from '@/src/features/voiceAssistant/store/voiceAssistantSlice';
import { buildWelcomeMessage } from '@/src/features/voiceAssistant/utils/welcomeMessage';

/** Residents and admins can use the AI assistant (same rule as the header button). */
export function canUseAiAssistant(user: any): boolean {
  const roleLower = ((user?.role || (Array.isArray(user?.roles) ? user?.roles[0] : '') || '') as string).toLowerCase();
  const isResidentRole = /resident|tenant|owner|family/i.test(roleLower);
  const isAdminRole = /admin|superadmin|manager|executive|director/i.test(roleLower) || user?.isPlatform === true;
  return isResidentRole || isAdminRole;
}

/**
 * Opens the AI assistant straight away with plain store updates. It deliberately does not use
 * useVoiceAssistant: that hook subscribes to the whole assistant state, which would re-render the
 * tab bar on every message. The one-time data-sharing consent (Guideline 5.1.2(i)) is shown inside
 * the assistant before anything can be sent.
 */
export function useAiAssistantLauncher() {
  const dispatch = useDispatch();
  const store = useStore<any>();
  const launch = useCallback(() => {
    const state = store.getState();
    if (!state.voiceAssistant?.messages?.length) {
      dispatch(addMessage(buildWelcomeMessage(state.auth?.user)));
    }
    dispatch(setMode('chat'));
    dispatch(openModal());
  }, [dispatch, store]);
  return { launch };
}
