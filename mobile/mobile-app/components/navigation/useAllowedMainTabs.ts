import { useMemo } from 'react';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '../../src/utils/rbac';
import { MAIN_TABS, type MainTab } from './tabConfig';

/** The tabs this user may open. Directory follows the same permission it always has. */
export function useAllowedMainTabs(): MainTab[] {
  const { user } = useAuth();
  return useMemo(
    () =>
      MAIN_TABS.filter((tab) =>
        tab.key === 'directory' && user
          ? isFeatureAllowedForUser({ id: 'community_directory', permission: 'directory:read' }, user)
          : true
      ),
    [user]
  );
}
