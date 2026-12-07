import { useEffect } from 'react';
import { Alert, AppState } from 'react-native';
import { useSelector } from 'react-redux';
import { flushQueue } from '@/src/services/offlineQueue';
import { useNetworkStatus } from '@/src/features/network/NetworkRecoveryProvider';
// Registers the queue handlers.
import '@/src/features/complaints/services/complaintOfflineQueue';
import '@/src/features/visitor/offline/gateCheckinQueue';

const DROP_LABELS: Record<string, string> = {
  'complaint:create': 'complaint',
  'gate:checkin': 'gate entry',
};

/** Sends saved offline actions at start, when the connection returns and when the app is reopened. */
export const useOfflineQueueSync = () => {
  const user = useSelector((state: any) => state?.auth?.user);
  const isAuthenticated = useSelector((state: any) => state?.auth?.isAuthenticated);
  const network = useNetworkStatus();
  const userId = String(user?.id || user?._id || '');
  const healthy = network.isOnline && !network.issue;

  useEffect(() => {
    if (!isAuthenticated || !userId || !healthy) return;
    const run = () =>
      flushQueue(userId, (action) => {
        const label = DROP_LABELS[action.kind] || 'request';
        Alert.alert(
          `Saved ${label} could not be sent`,
          `A ${label} you made while offline was not accepted by the server. Please submit it again.`
        );
      });
    run();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => sub.remove();
  }, [isAuthenticated, userId, healthy, network.recoveredAt]);
};

export default useOfflineQueueSync;
