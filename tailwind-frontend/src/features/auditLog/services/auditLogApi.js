import apiClient from '../../../services/apiClient.js';

/**
 * Audit Log API service to fetch system security events and manage retention settings
 */
export const fetchAuditLogs = async (page = 1, limit = 10) => {
  return await apiClient.get('/audit-logs', {
    params: { page, limit },
  });
};

export const fetchAuditLogSettings = async () => {
  return await apiClient.get('/audit-log-settings');
};

export const updateAuditLogSettings = async (payload) => {
  return await apiClient.put('/audit-log-settings', payload);
};

export const triggerAuditLogPurge = async () => {
  return await apiClient.post('/audit-log-settings/purge');
};

export const fetchDockerContainers = async () => {
  return await apiClient.get('/docker-logs/containers');
};

export const fetchDockerLogs = async (container = 'nahom-backend', lines = 100) => {
  return await apiClient.get('/docker-logs', {
    params: { container, lines },
  });
};

export default {
  fetchAuditLogs,
  fetchAuditLogSettings,
  updateAuditLogSettings,
  triggerAuditLogPurge,
  fetchDockerContainers,
  fetchDockerLogs,
};
