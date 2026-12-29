import { successHaptic } from '@/lib/feedback';
import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../../store/store';
import { useVisitorSocket } from './useVisitorSocket';
import { selectActiveOrgId } from '../../auth/store/authSelectors';
import visitorService from '../services/visitorService';
import { mapBackendWalkInToApprovalItem } from '../utils/mapBackendWalkInToApprovalItem';
import {
  getPasses,
  getPassDetails,
  fetchPassByCode,
  createPass,
  updatePassStatus,
  clearPassStatus,
  setActivePass,
  fetchDashboardSummary,
  fetchPendingWalkIns,
  resolveWalkInRequest,
  walkInPendingReceived,
  fetchActiveVisitorsThunk,
  processPreApprovedThunk,
  checkoutVisitorThunk,
  checkoutBatchThunk,
  VisitorPass,
} from '../store/visitorPassSlice';
import { fetchWalkInSettings, DEFAULT_WALK_IN_SETTINGS } from '../store/adminVisitorThunks';

export const useVisitorPass = () => {
  const dispatch = useDispatch<AppDispatch>();

  // Activate real-time Visitor Management Socket.IO event listeners
  useVisitorSocket();

  // 1. Selector mapping
  const {
    passes,
    activePass,
    activeVisitors,
    activeVisitorsStatus,
    dashboard,
    walkIns,
    admin,
    pagination,
    status,
    actionStatus,
    error,
  } = useSelector((state: RootState) => (state as any).visitorPass);

  // Retrieve organization ID using centralized selector
  const activeOrgId = useSelector(selectActiveOrgId);

  // 2. Action dispatchers wrapped in useCallback
  const fetchPasses = useCallback(
    (params?: any) => {
      const orgId = params?.orgId || activeOrgId;
      if (!orgId) {
        console.warn('Cannot fetch passes: organization context is not loaded.');
        return;
      }
      return dispatch(getPasses({ orgId, params }));
    },
    [dispatch, activeOrgId]
  );

  const fetchDashboardData = useCallback(
    (orgIdParam?: string) => {
      const orgId = orgIdParam || activeOrgId;
      if (!orgId) {
        console.warn('Cannot fetch dashboard summary: organization context is not loaded.');
        return;
      }
      return dispatch(fetchDashboardSummary(orgId));
    },
    [dispatch, activeOrgId]
  );

  const loadPendingWalkIns = useCallback(
    (orgIdParam?: string) => {
      const orgId = orgIdParam || activeOrgId;
      if (!orgId) {
        return;
      }
      return dispatch(fetchPendingWalkIns(orgId));
    },
    [dispatch, activeOrgId]
  );

  const resolveWalkIn = useCallback(
    (id: string, action: 'APPROVE' | 'REJECT') => {
      return dispatch(resolveWalkInRequest({ id, action }));
    },
    [dispatch]
  );

  const fetchPassDetails = useCallback(
    (codeOrId: string) => {
      const clean = (codeOrId || '')
        .trim()
        .replace(
          /^MMG[:\-_](GUEST|GROUP|CAB|DELIVERY|SERVICE|STAFF|AUTO|TAXI|VISITOR|RESIDENT|AMENITY|VIS|RES)[:\-_]/i,
          ''
        );
      const parts = clean.split(/[:\-_]/);
      const targetCode = parts[0] || clean;
      const targetId = parts[1];

      if (targetId && /^[0-9a-fA-F]{24}$/.test(targetId)) {
        return dispatch(getPassDetails(targetId));
      }
      if (/^[0-9a-fA-F]{24}$/.test(targetCode)) {
        return dispatch(getPassDetails(targetCode));
      }
      return dispatch(fetchPassByCode(targetCode));
    },
    [dispatch]
  );

  const createNewPass = useCallback(
    (payload: any) => {
      const orgId = payload?.orgId || activeOrgId;
      const enrichedPayload = { ...payload, orgId };
      const result: any = dispatch(createPass(enrichedPayload));
      // Vibrate once the pass really exists (not when the request fails)
      Promise.resolve(result)
        .then((r: any) => {
          if (r?.meta?.requestStatus === 'fulfilled') successHaptic();
        })
        .catch(() => undefined);
      return result;
    },
    [dispatch, activeOrgId]
  );

  const revokePass = useCallback(
    (id: string, reason?: string) => {
      return dispatch(updatePassStatus({ id, status: 'REVOKED', reason }));
    },
    [dispatch]
  );

  const resetPassStatus = useCallback(() => {
    dispatch(clearPassStatus());
  }, [dispatch]);

  const selectPass = useCallback(
    (pass: VisitorPass | null) => {
      dispatch(setActivePass(pass));
    },
    [dispatch]
  );

  const loadWalkInSettings = useCallback(() => {
    return dispatch(fetchWalkInSettings());
  }, [dispatch]);

  const submitWalkIn = useCallback(
    async (payload: any) => {
      const orgId = payload?.orgId || activeOrgId;
      const res = await visitorService.initiateWalkIn({ ...payload, orgId });
      const body = res && (res as any).success !== undefined ? res : (res as any)?.data;
      const created = body?.data || body;
      const logsList = Array.isArray(created?.logs)
        ? created.logs
        : created && (created._id || created.id)
        ? [created]
        : [];
      for (const createdLog of logsList) {
        if (createdLog && (createdLog._id || createdLog.id)) {
          const mappedItem = mapBackendWalkInToApprovalItem(createdLog);
          dispatch(walkInPendingReceived({ mappedItem, rawLog: createdLog }));
        }
      }
      return res;
    },
    [dispatch, activeOrgId]
  );

  /** Alerts every host in the list again. Rejects with a message when none of them could be asked. */
  const askWalkInAgain = useCallback(
    async (ids: string[]) => {
      const results = await Promise.allSettled(ids.map((id) => visitorService.askAgain(id)));
      for (const result of results) {
        if (result.status !== 'fulfilled') continue;
        const body: any = (result.value as any)?.success !== undefined ? result.value : (result.value as any)?.data;
        const log = body?.data || body;
        if (log?._id) dispatch(walkInPendingReceived({ mappedItem: mapBackendWalkInToApprovalItem(log), rawLog: log }));
      }
      if (results.every((result) => result.status === 'rejected')) {
        const reason = (results[0] as PromiseRejectedResult | undefined)?.reason;
        throw new Error(reason?.response?.data?.message || '');
      }
    },
    [dispatch]
  );

  const fetchActiveVisitors = useCallback(
    async (orgIdParam?: string) => {
      const orgId = orgIdParam || activeOrgId;
      if (!orgId) return [];
      const res = await dispatch(fetchActiveVisitorsThunk(orgId));
      return (res as any)?.payload || [];
    },
    [dispatch, activeOrgId]
  );

  const processPreApproved = useCallback(
    async (payload: any) => {
      const orgId = payload?.orgId || activeOrgId;
      const res = await dispatch(processPreApprovedThunk({ ...payload, orgId }));
      // Gate decisions must fail loudly: a refused entry is never reported as admitted.
      if (processPreApprovedThunk.rejected.match(res)) {
        throw new Error(String(res.payload || 'Failed to check in visitor'));
      }
      return res.payload;
    },
    [dispatch, activeOrgId]
  );

  const checkoutVisitor = useCallback(
    async (logId: string, payload?: { gateName?: string; reason?: string }) => {
      const res = await dispatch(
        checkoutVisitorThunk(payload ? { logId, ...payload } : logId)
      );
      if (checkoutVisitorThunk.rejected.match(res)) {
        throw new Error(String(res.payload || 'Failed to checkout visitor'));
      }
      return res.payload;
    },
    [dispatch]
  );

  const checkoutBatch = useCallback(
    async (batchId: string, payload?: { gateName?: string; reason?: string }) => {
      const res = await dispatch(checkoutBatchThunk({ batchId, ...payload }));
      if (checkoutBatchThunk.rejected.match(res)) {
        throw new Error(String(res.payload || 'Failed to check out batch'));
      }
      return res.payload;
    },
    [dispatch]
  );

  return {
    // State properties
    passes,
    activePass,
    activeVisitors,
    activeVisitorsStatus,
    dashboard,
    walkIns,
    walkInSettings: admin?.walkInSettings || DEFAULT_WALK_IN_SETTINGS,
    pagination,
    status,
    actionStatus,
    error,

    // Dispatcher methods
    fetchPasses,
    fetchDashboardData,
    loadPendingWalkIns,
    resolveWalkIn,
    fetchPassDetails,
    createNewPass,
    revokePass,
    resetPassStatus,
    selectPass,
    setActivePass: selectPass,
    submitWalkIn,
    askWalkInAgain,
    loadWalkInSettings,
    fetchActiveVisitors,
    processPreApproved,
    checkoutVisitor,
    checkoutBatch,
  };
};

export default useVisitorPass;
