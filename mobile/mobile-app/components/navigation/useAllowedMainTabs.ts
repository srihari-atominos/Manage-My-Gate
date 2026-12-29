import { useMemo } from 'react';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { getUiPersona } from '@/src/features/persona/persona';
import { isFeatureAllowedForUser } from '../../src/utils/rbac';
import { TABS_BY_PERSONA, type MainTab } from './tabConfig';

/** The tabs this user sees: their persona's bar, minus anything their role may not open. */
export function useAllowedMainTabs(): MainTab[] {
  const { user } = useAuth();
  return useMemo(
    () =>
      TABS_BY_PERSONA[getUiPersona(user as any)].filter(
        (tab) => !tab.feature || !user || isFeatureAllowedForUser(tab.feature, user)
      ),
    [user]
  );
}
