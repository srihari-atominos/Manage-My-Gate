import { Platform } from 'react-native';
import apiClient from '../../../services/apiClient';

const uploadImage = async (path: string, photoFile: any): Promise<any> => {
  const formData = new FormData();
  const rawName = photoFile?.name || `visitor_${Date.now()}.jpg`;
  const name = /\.(jpe?g|png|webp)$/i.test(rawName) ? rawName : `${rawName}.jpg`;
  const type = photoFile?.type || 'image/jpeg';

  if (Platform.OS === 'web') {
    if (photoFile?.file) {
      formData.append('photo', photoFile.file, name);
    } else {
      const blob = await (await fetch(photoFile.uri)).blob();
      formData.append('photo', blob, name);
    }
  } else {
    formData.append('photo', {
      uri: photoFile.uri,
      name,
      type,
    } as any);
  }

  const res: any = await apiClient.post(path, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res?.data?.data || res?.data || res;
};

export const visitorService = {
  /** Step-by-step gate timeline of one pass (arrived / approved / entered / left). */
  getPassTimeline: async (passId: string) => {
    return await apiClient.get(`/visitor-logs/pass/${passId}/timeline`);
  },

  createPass: async (payload: any) => {
    return await apiClient.post('/visitor-pass', payload);
  },

  uploadPassPhoto: async (photoFile: any) => {
    const formData = new FormData();
    const rawName = photoFile?.name || `pass_${Date.now()}.jpg`;
    const name = /\.(jpe?g|png|webp)$/i.test(rawName) ? rawName : `${rawName}.jpg`;
    const type = photoFile?.type || 'image/jpeg';

    if (Platform.OS === 'web') {
      if (photoFile?.file) {
        formData.append('photo', photoFile.file, name);
      } else {
        const blob = await (await fetch(photoFile.uri)).blob();
        formData.append('photo', blob, name);
      }
    } else {
      formData.append('photo', {
        uri: photoFile.uri,
        name,
        type,
      } as any);
    }

    const res: any = await apiClient.post('/visitor-pass/photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res?.data?.data || res?.data || res;
  },

  getMyVisitorConfig: async () => {
    const res: any = await apiClient.get('/visitor-pass/my-config');
    const body = res?.data?.data ?? res?.data ?? res;
    return (body?.visitorConfig ?? null) as any;
  },

  getPassDetails: async (id: string) => {
    return await apiClient.get(`/visitor-pass/${id}`);
  },

  getPassByCode: async (code: string) => {
    return await apiClient.get(`/visitor-pass/code/${code}`);
  },

  updatePassStatus: async (id: string, status: string, reason?: string) => {
    return await apiClient.patch(`/visitor-pass/${id}/status`, { status, ...(reason ? { reason } : {}) });
  },

  getPasses: async (orgId: string, params?: any) => {
    return await apiClient.get(`/visitor-pass/org/${orgId}`, { params });
  },

  /** Passes usable in the next 24h, saved on the guard phone for offline verification. */
  getGateRoster: async () => {
    return await apiClient.get('/visitor-pass/gate-roster', { noOfflineCache: true } as any);
  },

  processPreApproved: async (payload: any) => {
    return await apiClient.post('/visitor-log/pre-approved', payload);
  },

  initiateWalkIn: async (payload: any) => {
    return await apiClient.post('/visitor-log/walk-in', payload);
  },

  uploadVisitorPhoto: (photoFile: any) => uploadImage('/visitor-log/photo', photoFile),

  /** One side of an Aadhaar card, kept private on the server. Resolves to its id. */
  uploadWalkInCard: async (photoFile: any): Promise<string> => {
    const id = (await uploadImage('/visitor-log/walk-in/id-card', photoFile))?.id;
    if (!id) throw new Error('No card id returned');
    return id;
  },

  /** Alerts the host again about a request they have not answered, or have denied. */
  askAgain: async (id: string) => {
    return await apiClient.post(`/visitor-log/walk-in/${id}/ask-again`);
  },

  /** `orgId` answers for that community, whichever one is open. */
  resolveWalkIn: async (id: string, status: string, orgId?: string | null) => {
    const action = status.toUpperCase();
    return await apiClient.patch(
      `/visitor-log/walk-in/${id}/resolve`,
      { action },
      ...(orgId ? [{ pinnedOrgId: orgId } as any] : [])
    );
  },

  checkoutVisitor: async (id: string, payload: { gateName?: string; reason?: string } = {}) => {
    return await apiClient.patch(`/visitor-log/${id}/checkout`, payload);
  },

  checkoutBatch: async (batchId: string, payload: { gateName?: string; reason?: string } = {}) => {
    return await apiClient.patch(`/visitor-log/batch/${batchId}/checkout`, payload);
  },

  getWalkInSettings: async () => {
    return await apiClient.get('/visitor-log/settings/walk-in');
  },

  getActiveVisitors: async (orgId: string) => {
    return await apiClient.get(`/visitor-log/org/${orgId}/inside`);
  },

  getHistoryLogs: async (orgId: string, params?: any) => {
    return await apiClient.get(`/visitor-log/org/${orgId}`, { params });
  },

  getWalkInBoard: async (orgId: string, since: string) => {
    return await apiClient.get(`/visitor-log/org/${orgId}/walk-ins`, { params: { since } });
  },

  getPendingApprovals: async (orgId: string) => {
    return await apiClient.get(`/visitor-log/org/${orgId}/pending`);
  },
};

export default visitorService;
