import { useEffect, useMemo, useState } from 'react';
import visitorService from '../services/visitorService';

/**
 * The signed-in user with their role's visitor configuration read fresh from the server.
 * The copy inside the login session is a snapshot, so a role edited after login (new provider list,
 * pass types) would not show until the next login. If the request fails the session copy is used.
 */
export const useLiveVisitorConfig = (user: any) => {
  const [liveConfig, setLiveConfig] = useState<any | null>(null);

  useEffect(() => {
    let cancelled = false;
    visitorService
      .getMyVisitorConfig()
      .then((config) => {
        if (!cancelled && config) setLiveConfig(config);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return useMemo(
    () => (user ? { ...user, visitorConfig: liveConfig ?? user.visitorConfig } : user),
    [user, liveConfig]
  );
};

export default useLiveVisitorConfig;
