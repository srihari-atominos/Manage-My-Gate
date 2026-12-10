import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  triggerSosThunk,
  fetchActiveSosThunk,
  fetchSosHistoryThunk,
  fetchSosAlertByIdThunk,
  acknowledgeSosThunk,
  resolveSosThunk,
  cancelSosThunk,
  fetchMyNeighborContactsThunk,
  fetchSelectableVillasThunk,
  saveNeighborContactsThunk,
  setAlarmMuted,
  clearSosError,
} from '../store/sosSlice';
import { stopGuardSosAlarm } from '../services/sosAlarmService';
import type {
  NeighborSelectionMode,
  PrimaryCallPreference,
  SosEmergencyType,
} from '../services/sosService';
import type { AppDispatch, RootState } from '../../../store/store';

export function useSos() {
  const dispatch = useDispatch<AppDispatch>();
  const sosState = useSelector((state: RootState) => (state as any).sos);

  const triggerSos = useCallback(
    (payload: { emergencyType?: SosEmergencyType; description?: string } = {}) =>
      dispatch(triggerSosThunk(payload)).unwrap(),
    [dispatch]
  );

  const loadActiveAlerts = useCallback(() => dispatch(fetchActiveSosThunk()), [dispatch]);

  const loadHistory = useCallback(
    (page = 1, limit = 20) => dispatch(fetchSosHistoryThunk({ page, limit })),
    [dispatch]
  );

  const loadAlertById = useCallback(
    (id: string) => dispatch(fetchSosAlertByIdThunk(id)),
    [dispatch]
  );

  const acknowledgeAlert = useCallback(
    (id: string) => {
      stopGuardSosAlarm();
      return dispatch(acknowledgeSosThunk(id)).unwrap();
    },
    [dispatch]
  );

  const resolveAlert = useCallback(
    (id: string, resolutionNotes = '') => {
      stopGuardSosAlarm();
      return dispatch(resolveSosThunk({ id, resolutionNotes })).unwrap();
    },
    [dispatch]
  );

  const cancelAlert = useCallback(
    (id: string) => dispatch(cancelSosThunk(id)).unwrap(),
    [dispatch]
  );

  const loadNeighborContacts = useCallback(
    () => dispatch(fetchMyNeighborContactsThunk()),
    [dispatch]
  );

  const loadSelectableVillas = useCallback(
    (page = 1, limit = 50, search = '') =>
      dispatch(fetchSelectableVillasThunk({ page, limit, search })),
    [dispatch]
  );

  const saveNeighborContacts = useCallback(
    (
      entries: Array<{ targetVillaId: string; selectionMode: NeighborSelectionMode; memberIds?: string[] }>,
      options?: { primaryCallPreference?: PrimaryCallPreference; primaryNeighborUserId?: string | null }
    ) => dispatch(saveNeighborContactsThunk({ entries, ...options })).unwrap(),
    [dispatch]
  );

  const muteAlarm = useCallback(() => {
    stopGuardSosAlarm();
    dispatch(setAlarmMuted(true));
  }, [dispatch]);

  const clearError = useCallback(() => {
    dispatch(clearSosError());
  }, [dispatch]);

  return {
    activeAlerts: sosState?.activeAlerts || [],
    selectedAlert: sosState?.selectedAlert || null,
    history: sosState?.history || [],
    historyPagination: sosState?.historyPagination || { currentPage: 1, totalPages: 1, totalRecords: 0 },
    neighborEntries: sosState?.neighborEntries || [],
    primaryCallPreference: (sosState?.primaryCallPreference || 'SECURITY') as PrimaryCallPreference,
    primaryNeighborUserId: (sosState?.primaryNeighborUserId || null) as string | null,
    selectableVillas: sosState?.selectableVillas || [],
    villasPagination: sosState?.villasPagination || { currentPage: 1, totalPages: 1, totalRecords: 0 },
    alarmMuted: Boolean(sosState?.alarmMuted),
    loading: Boolean(sosState?.loading),
    submitting: Boolean(sosState?.submitting),
    villasLoading: Boolean(sosState?.villasLoading),
    error: sosState?.error || null,
    triggerSos,
    loadActiveAlerts,
    loadHistory,
    loadAlertById,
    acknowledgeAlert,
    resolveAlert,
    cancelAlert,
    loadNeighborContacts,
    loadSelectableVillas,
    saveNeighborContacts,
    muteAlarm,
    clearError,
  };
}

export default useSos;
