import apiClient from '../../../services/apiClient';

export interface AuditLogEntry {
  _id: string;
  action: string;
  createdAt: string;
  ipAddress?: string;
  actor?: { _id: string; username?: string; email?: string };
  targetOrg?: { _id: string; name?: string };
}

export interface AuditLogPage {
  logs: AuditLogEntry[];
  total: number;
  totalPages: number;
}

export const auditLogService = {
  /** The server restricts this to platform administrators. */
  list: async (page: number, limit: number): Promise<AuditLogPage> => {
    const response: any = await apiClient.get('/audit-logs', { params: { page, limit } });
    const body = response?.success !== undefined ? response : response?.data;
    const data = body?.data ?? body;
    const logs: AuditLogEntry[] = Array.isArray(data?.logs) ? data.logs : [];
    const total = Number(data?.total) || logs.length;
    return { logs, total, totalPages: Number(data?.totalPages) || Math.max(1, Math.ceil(total / limit)) };
  },
};
