import { useDispatch, useSelector } from 'react-redux';
import {
  loadAuditLogs,
  loadAuditLogSettings,
  saveAuditLogSettings,
  executeAuditLogPurge,
  clearAuditLogError,
  clearPurgeMessage,
  loadDockerContainers,
  loadDockerLogs,
  setDockerActiveContainer,
  clearDockerLogsError,
} from '../store/auditLogSlice.js';

/**
 * Custom hook serving as the controller for Audit Log Viewer states, retention settings, and decoupled Docker log monitoring.
 */
export const useAuditLog = () => {
  const dispatch = useDispatch();

  const logs = useSelector((state) => state.auditLog.list);
  const total = useSelector((state) => state.auditLog.total);
  const page = useSelector((state) => state.auditLog.page);
  const limit = useSelector((state) => state.auditLog.limit);
  const totalPages = useSelector((state) => state.auditLog.totalPages);
  const loading = useSelector((state) => state.auditLog.loading);
  const error = useSelector((state) => state.auditLog.error);

  const settings = useSelector((state) => state.auditLog.settings);
  const settingsLoading = useSelector((state) => state.auditLog.settingsLoading);
  const savingSettings = useSelector((state) => state.auditLog.savingSettings);
  const purging = useSelector((state) => state.auditLog.purging);
  const purgeMessage = useSelector((state) => state.auditLog.purgeMessage);

  // Docker Log Monitoring State (Decoupled from MongoDB AuditLog)
  const dockerContainers = useSelector((state) => state.auditLog.dockerContainers || []);
  const dockerPolicy = useSelector((state) => state.auditLog.dockerPolicy || null);
  const dockerActiveContainer = useSelector((state) => state.auditLog.dockerActiveContainer || 'nahom-backend');
  const dockerLogs = useSelector((state) => state.auditLog.dockerLogs || []);
  const dockerLogsLoading = useSelector((state) => state.auditLog.dockerLogsLoading || false);
  const dockerLogsError = useSelector((state) => state.auditLog.dockerLogsError || null);

  const fetchLogs = (pageNumber = 1, limitNumber = 10) => {
    dispatch(loadAuditLogs({ page: pageNumber, limit: limitNumber }));
  };

  const fetchSettings = () => {
    dispatch(loadAuditLogSettings());
  };

  const updateSettings = async (settingsData) => {
    return await dispatch(saveAuditLogSettings(settingsData));
  };

  const purgeLogs = async () => {
    return await dispatch(executeAuditLogPurge());
  };

  const clearError = () => {
    dispatch(clearAuditLogError());
  };

  const clearPurgeMsg = () => {
    dispatch(clearPurgeMessage());
  };

  const fetchDockerContainersList = () => {
    dispatch(loadDockerContainers());
  };

  const fetchContainerLogs = (container = dockerActiveContainer, lines = 100) => {
    dispatch(loadDockerLogs({ container, lines }));
  };

  const setActiveContainer = (container) => {
    dispatch(setDockerActiveContainer(container));
  };

  const clearDockerError = () => {
    dispatch(clearDockerLogsError());
  };

  return {
    logs,
    total,
    page,
    limit,
    totalPages,
    loading,
    error,
    settings,
    settingsLoading,
    savingSettings,
    purging,
    purgeMessage,
    dockerContainers,
    dockerPolicy,
    dockerActiveContainer,
    dockerLogs,
    dockerLogsLoading,
    dockerLogsError,
    fetchLogs,
    fetchSettings,
    updateSettings,
    purgeLogs,
    clearError,
    clearPurgeMsg,
    fetchDockerContainersList,
    fetchContainerLogs,
    setActiveContainer,
    clearDockerError,
  };
};

export default useAuditLog;
