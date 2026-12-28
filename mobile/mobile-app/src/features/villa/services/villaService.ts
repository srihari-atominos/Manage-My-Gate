import apiClient, { getApiBaseUrl } from '../../../services/apiClient';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import storage from '../../../utils/storage';

export interface FetchVillasParams {
  page?: number;
  limit?: number;
  search?: string;
  blockOrBuilding?: string;
  status?: string;
  type?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface VillaPayload {
  unitNumber: string;
  blockOrBuilding?: string;
  floor?: number | string;
  squareFeetArea?: number | string;
  floorAreaSqFt?: number | string;
  type?: string;
  status?: 'Vacant' | 'Occupied' | 'Under Maintenance' | string;
  name?: string;
  email?: string;
  residentType?: string;
  phone?: string;
}

export interface BatchGenerateParams {
  prefix?: string;
  startNumber: number;
  endNumber: number;
  config?: {
    blockOrBuilding?: string;
    floor?: number | string;
    type?: string;
    status?: 'Vacant' | 'Occupied' | 'Under Maintenance' | string;
    floorAreaSqFt?: number | null;
  };
}

export const fetchVillas = async (params: FetchVillasParams = {}) => {
  const query = new URLSearchParams();
  if (params.page) query.append('page', String(params.page));
  if (params.limit) query.append('limit', String(params.limit));
  if (params.search) query.append('search', params.search);
  if (params.blockOrBuilding) query.append('blockOrBuilding', params.blockOrBuilding);
  if (params.status) query.append('status', params.status);
  if (params.type) query.append('type', params.type);
  if (params.sortBy) query.append('sortBy', params.sortBy);
  if (params.sortOrder) query.append('sortOrder', params.sortOrder);

  return await apiClient.get(`/villas?${query.toString()}`);
};

export const fetchMyUnits = async () => {
  return await apiClient.get('/villas/my-units');
};

export const fetchVillaBlocks = async () => {
  return await apiClient.get('/villas/blocks');
};

export const fetchVillaById = async (id: string) => {
  return await apiClient.get(`/villas/${id}`);
};

export const fetchVillaStats = async () => {
  return await apiClient.get('/villas/stats');
};

export const createVilla = async (villaData: VillaPayload) => {
  return await apiClient.post('/villas', villaData);
};

export const updateVilla = async (id: string, villaData: VillaPayload) => {
  return await apiClient.put(`/villas/${id}`, villaData);
};

export const deleteVilla = async (id: string) => {
  return await apiClient.delete(`/villas/${id}`);
};

export const batchGenerateVillas = async (batchData: BatchGenerateParams) => {
  return await apiClient.post('/villas/batch-generate', batchData);
};

export const bulkUploadVillas = async (villas: VillaPayload[]) => {
  return await apiClient.post('/villas/bulk-upload', { villas });
};

export const downloadBulkUploadTemplate = async () => {
  return await apiClient.get('/villas/bulk-upload/template', {
    responseType: 'blob',
  });
};

export const assignExistingUser = async (villaId: string, userId: string, residencyType: string, isPrimary?: boolean) => {
  return await apiClient.post(`/villas/${villaId}/assign-resident`, {
    userId,
    residencyType,
    isPrimary,
  });
};

export const setPrimaryResident = async (villaId: string, primaryResidentId: string | null) => {
  return await apiClient.put(`/villas/${villaId}`, {
    primaryResidentId,
  });
};

export const updateResidencyType = async (villaId: string, userId: string, residencyType: string) => {
  return await apiClient.patch(`/villas/${villaId}/residents/${userId}/type`, {
    residencyType,
  });
};

export interface ResidentDues {
  totalOutstanding: number;
  hasDues: boolean;
  invoices: { invoiceId: string; invoiceNumber: string; outstandingAmount: number }[];
}

/** Sent only when an admin removes a resident who still owes money. */
export interface DuesOverride {
  acknowledgeDues: true;
  reason: string;
}

export const fetchResidentDues = async (villaId: string, userId: string): Promise<ResidentDues> => {
  const response: any = await apiClient.get(`/villas/${villaId}/residents/${userId}/dues`);
  const body = response?.success !== undefined ? response : response?.data;
  return body?.data || body;
};

export const downloadNoDuesCertificate = async (villaId: string, userId: string) => {
  const token = await storage.getItem('token');
  if (!token) throw new Error('Session expired. Please log in again.');
  const url = `${getApiBaseUrl()}/villas/${villaId}/residents/${userId}/no-dues-certificate`;
  const headers = { Authorization: `Bearer ${token}` };

  if (Platform.OS === 'web') {
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error('Could not create the certificate.');
    window.open(URL.createObjectURL(await response.blob()), '_blank');
    return;
  }

  const base = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  if (!base) throw new Error('Local file storage is unavailable on this device.');
  const result = await FileSystem.downloadAsync(url, `${base}no-dues-${userId}.pdf`, { headers });
  if (result.status !== 200) throw new Error('Could not create the certificate.');
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf', dialogTitle: 'No-dues certificate' });
  }
};

export const removeResident = async (villaId: string, userId: string, override?: DuesOverride) => {
  return await apiClient.delete(`/villas/${villaId}/residents/${userId}`, { params: override });
};

export default {
  fetchVillas,
  fetchVillaBlocks,
  fetchVillaById,
  fetchVillaStats,
  createVilla,
  updateVilla,
  deleteVilla,
  batchGenerateVillas,
  bulkUploadVillas,
  downloadBulkUploadTemplate,
  assignExistingUser,
  updateResidencyType,
  removeResident,
};
