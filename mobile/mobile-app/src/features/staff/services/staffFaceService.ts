import { Platform } from 'react-native';
import apiClient from '../../../services/apiClient';
import type { StaffMember, StaffPhotoFile } from './staffService';

const FACE_BASE_URL = '/staff-face';
export const CURRENT_FACE_CONSENT_POLICY_VERSION = 'v1.0-2026';

export interface FaceEnrollmentStatus {
  technicianId: string;
  enrolled: boolean;
  sampleCount: number;
  maxSamples: number;
  modelVersion?: string;
  enrolledAt?: string | null;
  consentTimestamp?: string | null;
  consentPolicyVersion?: string | null;
}

export interface EnrollFaceResponse {
  technicianId: string;
  enrolled: boolean;
  sampleCount: number;
  maxSamples: number;
  modelVersion: string;
  enrolledAt: string;
}

export interface FaceCandidateSummary {
  _id: string;
  name: string;
  phone?: string;
  department?: string;
  designation?: string;
  type?: string;
  staffCategory?: string;
  staffCode?: string;
  status?: string;
  photoUrl?: string | null;
  confidence: number;
}

export interface IdentifyFaceResponse {
  matched: boolean;
  ambiguous: boolean;
  reason?: string;
  confidence?: number;
  bestScore?: number;
  technician?: StaffMember;
  associatedUnits?: Array<{ _id?: string; unitNumber?: string; blockOrBuilding?: string }>;
  faceVerificationToken?: string;
  candidates?: FaceCandidateSummary[];
}

async function buildFaceFormData(
  photo: StaffPhotoFile,
  extraFields?: Record<string, string>
): Promise<FormData> {
  const formData = new FormData();
  const name = photo.name || `face_${Date.now()}.jpg`;
  const type = photo.type || 'image/jpeg';

  if (Platform.OS === 'web') {
    if (photo.file) {
      formData.append('photo', photo.file, name);
    } else {
      const blob = await (await fetch(photo.uri)).blob();
      formData.append('photo', blob, name);
    }
  } else {
    formData.append('photo', { uri: photo.uri, name, type } as any);
  }

  if (extraFields) {
    Object.entries(extraFields).forEach(([key, value]) => {
      formData.append(key, value);
    });
  }

  return formData;
}

export const staffFaceService = {
  getStatus: async (technicianId: string): Promise<FaceEnrollmentStatus> => {
    const res: any = await apiClient.get(`${FACE_BASE_URL}/status/${technicianId}`);
    return res?.data?.data || res?.data || res;
  },

  enrollFace: async (
    technicianId: string,
    photo: StaffPhotoFile,
    options?: {
      consentPolicyVersion?: string;
      consentMethod?: 'ADMIN_ASSISTED_IN_APP' | 'STAFF_SELF_ENROLL';
    }
  ): Promise<EnrollFaceResponse> => {
    const formData = await buildFaceFormData(photo, {
      consentGiven: 'true',
      consentPolicyVersion: options?.consentPolicyVersion || CURRENT_FACE_CONSENT_POLICY_VERSION,
      consentMethod: options?.consentMethod || 'ADMIN_ASSISTED_IN_APP',
    });

    const res: any = await apiClient.post(`${FACE_BASE_URL}/enroll/${technicianId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res?.data?.data || res?.data || res;
  },

  identifyFace: async (photo: StaffPhotoFile): Promise<IdentifyFaceResponse> => {
    const formData = await buildFaceFormData(photo);
    const res: any = await apiClient.post(`${FACE_BASE_URL}/identify`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res?.data?.data || res?.data || res;
  },

  revokeFaceProfile: async (technicianId: string): Promise<{ technicianId: string; revoked: boolean }> => {
    const res: any = await apiClient.delete(`${FACE_BASE_URL}/${technicianId}`);
    return res?.data?.data || res?.data || res;
  },
};

export default staffFaceService;
