import { Platform } from 'react-native';
import apiClient from '../../../services/apiClient';
import type { UploadableImage } from '@/src/utils/imageUpload';

const VISITOR_FACE_BASE_URL = '/visitor-face';
export const CURRENT_VISITOR_FACE_POLICY_VERSION = 'v1.0-2026';

export interface VisitorFacePhoto extends UploadableImage {
  file?: any;
}

export interface VisitorFaceStatus {
  passId: string;
  enrolled: boolean;
  sampleCount: number;
  maxSamples: number;
  expiresAt?: string | null;
  enrolledAt?: string | null;
}

export interface VerifyVisitorFaceResponse {
  passId: string;
  enrolled: boolean;
  matched: boolean;
  confidence?: number;
  reason?: string;
  passSummary?: {
    _id: string;
    code?: string;
    visitorName: string;
    phone?: string;
    passType: string;
    validUntil?: string | null;
  };
  faceVerificationToken?: string;
}

export interface BlacklistFaceWarning {
  blacklistId: string;
  name: string;
  reason: string;
  photoUrl?: string | null;
  confidence: number;
}

export interface GateFaceIdentifyResponse {
  matched: boolean;
  /** Face resembles a blacklisted visitor. A warning for the guard only, never a block. */
  blacklistWarning?: BlacklistFaceWarning | null;
  kind?: 'VISITOR' | 'STAFF';
  action?: 'ENTRY' | 'EXIT';
  activeLogId?: string | null;
  ambiguous?: boolean;
  reason?: string;
  message?: string;
  confidence?: number;
  faceVerificationToken?: string;
  /** Head-turn step: present when reason is LIVENESS_CHALLENGE or TURN_MORE. */
  challenge?: { token: string; direction: 'LEFT' | 'RIGHT'; expiresInSec?: number };
  /** True once the photo check and the head-turn step have both passed. */
  livenessPassed?: boolean;
  passSummary?: {
    _id: string;
    code?: string;
    visitorName: string;
    phone?: string;
    passType: string;
    validUntil?: string | null;
  };
  technician?: {
    _id: string;
    name: string;
    phone?: string;
    department?: string;
    designation?: string;
    staffCode?: string;
    photoUrl?: string | null;
  };
  openSession?: { _id: string } | null;
}

async function buildVisitorFaceFormData(
  photo: VisitorFacePhoto,
  extraFields?: Record<string, string>
): Promise<FormData> {
  const formData = new FormData();
  const name = photo.name || `visitor_face_${Date.now()}.jpg`;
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
    Object.entries(extraFields).forEach(([k, v]) => formData.append(k, v));
  }
  return formData;
}

export const visitorFaceService = {
  validatePhoto: async (photo: VisitorFacePhoto): Promise<{ valid: boolean; detScore: number; blurVariance: number }> => {
    const formData = await buildVisitorFaceFormData(photo);
    const res: any = await apiClient.post(`${VISITOR_FACE_BASE_URL}/validate`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res?.data?.data || res?.data || res;
  },

  getStatus: async (passId: string): Promise<VisitorFaceStatus> => {
    const res: any = await apiClient.get(`${VISITOR_FACE_BASE_URL}/status/${passId}`);
    return res?.data?.data || res?.data || res;
  },

  enrollPassFace: async (passId: string, photo: VisitorFacePhoto): Promise<VisitorFaceStatus> => {
    const formData = await buildVisitorFaceFormData(photo, {
      consentGiven: 'true',
      consentPolicyVersion: CURRENT_VISITOR_FACE_POLICY_VERSION,
    });
    const res: any = await apiClient.post(`${VISITOR_FACE_BASE_URL}/enroll/${passId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res?.data?.data || res?.data || res;
  },

  gateIdentify: async (photo: VisitorFacePhoto, challengeToken?: string | null): Promise<GateFaceIdentifyResponse> => {
    const formData = await buildVisitorFaceFormData(photo, challengeToken ? { challengeToken } : undefined);
    const res: any = await apiClient.post(`${VISITOR_FACE_BASE_URL}/gate-identify`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res?.data?.data || res?.data || res;
  },

  verifyPassFace: async (passId: string, photo: VisitorFacePhoto): Promise<VerifyVisitorFaceResponse> => {
    const formData = await buildVisitorFaceFormData(photo);
    const res: any = await apiClient.post(`${VISITOR_FACE_BASE_URL}/verify/${passId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res?.data?.data || res?.data || res;
  },

  revokePassFace: async (passId: string): Promise<{ passId: string; revoked: boolean }> => {
    const res: any = await apiClient.delete(`${VISITOR_FACE_BASE_URL}/${passId}`);
    return res?.data?.data || res?.data || res;
  },
};

export default visitorFaceService;
