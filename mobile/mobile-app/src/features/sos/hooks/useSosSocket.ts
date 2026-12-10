import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAppSocket } from '../../../hooks/useAppSocket';
import { useAuth } from '../../auth/hooks/useAuth';
import { sosSocketAlertReceived } from '../store/sosSlice';
import { startGuardSosAlarm, stopGuardSosAlarm } from '../services/sosAlarmService';
import type { SosAlertItem } from '../services/sosService';
import type { RootState } from '../../../store/store';

const GUARD_PERMISSIONS = new Set(['*', 'sos:respond', 'sos:manage', 'visitor:guard', 'visitor:admin']);

export function useSosSocket() {
  const { socket } = useAppSocket();
  const dispatch = useDispatch();
  const { user } = useAuth();
  const activeAlerts = useSelector((state: RootState) => (state as any).sos?.activeAlerts || []);
  const alarmMuted = useSelector((state: RootState) => Boolean((state as any).sos?.alarmMuted));

  const permissions: string[] = Array.isArray((user as any)?.permissions) ? (user as any).permissions : [];
  const isGuardOrResponder = permissions.some((p) => GUARD_PERMISSIONS.has(p));

  useEffect(() => {
    if (!socket) return;

    const handleTriggered = (alert: SosAlertItem) => {
      dispatch(sosSocketAlertReceived(alert));
      if (isGuardOrResponder && alert?.status === 'ACTIVE') {
        startGuardSosAlarm(alert.villaNumber, alert.residentName);
      }
    };

    const handleUpdated = (alert: SosAlertItem) => {
      dispatch(sosSocketAlertReceived(alert));
      if (alert?.status !== 'ACTIVE') {
        stopGuardSosAlarm();
      }
    };

    socket.on('SOS_TRIGGERED', handleTriggered);
    socket.on('SOS_ACKNOWLEDGED', handleUpdated);
    socket.on('SOS_RESOLVED', handleUpdated);
    socket.on('SOS_CANCELLED', handleUpdated);

    return () => {
      socket.off('SOS_TRIGGERED', handleTriggered);
      socket.off('SOS_ACKNOWLEDGED', handleUpdated);
      socket.off('SOS_RESOLVED', handleUpdated);
      socket.off('SOS_CANCELLED', handleUpdated);
    };
  }, [socket, dispatch, isGuardOrResponder]);

  useEffect(() => {
    if (!isGuardOrResponder) return;
    const hasUnacknowledged = activeAlerts.some((a: SosAlertItem) => a.status === 'ACTIVE');
    if (!hasUnacknowledged || alarmMuted) {
      stopGuardSosAlarm();
    }
  }, [activeAlerts, alarmMuted, isGuardOrResponder]);
}

export default useSosSocket;
