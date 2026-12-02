import apiClient from '../../../services/apiClient';

export type SosEmergencyType = 'GENERAL' | 'MEDICAL' | 'FIRE' | 'SECURITY';
export type SosAlertStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED' | 'CANCELLED';
export type NeighborSelectionMode = 'ALL_MEMBERS' | 'SELECTED_MEMBERS';
export type PrimaryCallPreference = 'SECURITY' | 'NEIGHBOR';

export interface SosAlertItem {
  _id: string;
  orgId: string;
  triggeredBy: string;
  residentName: string;
  residentPhone?: string;
  guardContactPhone?: string;
  primaryCallPhone?: string;
  primaryCallName?: string;
  primaryCallTarget?: PrimaryCallPreference;
  villaId?: string | null;
  villaNumber?: string;
  blockOrBuilding?: string;
  emergencyType: SosEmergencyType;
  description?: string;
  status: SosAlertStatus;
  notifiedNeighborIds?: string[];
  acknowledgedByName?: string;
  acknowledgedAt?: string;
  resolvedByName?: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SelectableVillaResident {
  userId: string;
  name: string;
  residencyType?: string;
}

export interface SelectableVilla {
  _id: string;
  unitNumber: string;
  blockOrBuilding?: string;
  floor?: string;
  residents: SelectableVillaResident[];
}

export interface SosContactEntry {
  targetVillaId: string | { _id: string; unitNumber?: string; blockOrBuilding?: string };
  selectionMode: NeighborSelectionMode;
  memberIds?: Array<string | { _id: string; name?: string; phone?: string }>;
}

const sosService = {
  async triggerSos(payload: { emergencyType?: SosEmergencyType; description?: string } = {}) {
    const res: any = await apiClient.post('/sos-alerts', payload);
    return res;
  },

  async getActiveAlerts() {
    const res: any = await apiClient.get('/sos-alerts/active');
    return res?.data || [];
  },

  async listAlerts(params: { page?: number; limit?: number; status?: SosAlertStatus } = {}) {
    const res: any = await apiClient.get('/sos-alerts', { params });
    return res;
  },

  async getAlertById(id: string) {
    const res: any = await apiClient.get(`/sos-alerts/${id}`);
    return res?.data;
  },

  async acknowledgeAlert(id: string) {
    const res: any = await apiClient.patch(`/sos-alerts/${id}/acknowledge`);
    return res?.data;
  },

  async resolveAlert(id: string, resolutionNotes = '') {
    const res: any = await apiClient.patch(`/sos-alerts/${id}/resolve`, { resolutionNotes });
    return res?.data;
  },

  async cancelAlert(id: string) {
    const res: any = await apiClient.patch(`/sos-alerts/${id}/cancel`);
    return res?.data;
  },

  async getMyNeighborContacts() {
    const res: any = await apiClient.get('/sos-contacts');
    return res?.data || { entries: [] };
  },

  async listSelectableVillas(params: { page?: number; limit?: number; search?: string } = {}) {
    const res: any = await apiClient.get('/sos-contacts/villas', { params });
    return res;
  },

  async updateMyNeighborContacts(
    entries: Array<{
      targetVillaId: string;
      selectionMode: NeighborSelectionMode;
      memberIds?: string[];
    }>,
    options?: {
      primaryCallPreference?: PrimaryCallPreference;
      primaryNeighborUserId?: string | null;
    }
  ) {
    const res: any = await apiClient.put('/sos-contacts', {
      entries,
      ...(options?.primaryCallPreference ? { primaryCallPreference: options.primaryCallPreference } : {}),
      ...(options?.primaryNeighborUserId !== undefined ? { primaryNeighborUserId: options.primaryNeighborUserId } : {}),
    });
    return res?.data;
  },
};

export default sosService;
