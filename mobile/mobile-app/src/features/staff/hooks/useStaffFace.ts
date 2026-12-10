import { useCallback, useRef, useState } from 'react';
import {
  CURRENT_FACE_CONSENT_POLICY_VERSION,
  staffFaceService,
  type FaceEnrollmentStatus,
  type IdentifyFaceResponse,
} from '../services/staffFaceService';
import type { StaffPhotoFile } from '../services/staffService';

function extractErrorMessage(err: any, fallback: string): string {
  return (
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallback
  );
}

export interface FaceProbeOutcome {
  ok: boolean;
  result?: IdentifyFaceResponse;
  errorCode?: string;
  statusCode?: number;
  message?: string;
}

export function useStaffFace() {
  const [status, setStatus] = useState<FaceEnrollmentStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [identifying, setIdentifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [identifyResult, setIdentifyResult] = useState<IdentifyFaceResponse | null>(null);
  const identifySeqRef = useRef(0);

  const statusSeqRef = useRef(0);

  const fetchStatus = useCallback(async (technicianId: string) => {
    if (!technicianId) return null;
    const seq = ++statusSeqRef.current;
    setStatus(null);
    setLoadingStatus(true);
    setError(null);
    try {
      const data = await staffFaceService.getStatus(technicianId);
      if (seq === statusSeqRef.current) setStatus(data);
      return data;
    } catch (err: any) {
      if (seq === statusSeqRef.current) setError(extractErrorMessage(err, 'Could not load face enrollment status.'));
      return null;
    } finally {
      if (seq === statusSeqRef.current) setLoadingStatus(false);
    }
  }, []);

  const enroll = useCallback(
    async (
      technicianId: string,
      photo: StaffPhotoFile,
      consentMethod: 'ADMIN_ASSISTED_IN_APP' | 'STAFF_SELF_ENROLL' = 'ADMIN_ASSISTED_IN_APP'
    ) => {
      setEnrolling(true);
      setError(null);
      try {
        const res = await staffFaceService.enrollFace(technicianId, photo, {
          consentPolicyVersion: CURRENT_FACE_CONSENT_POLICY_VERSION,
          consentMethod,
        });
        setStatus((prev) => ({
          technicianId,
          enrolled: res.enrolled,
          sampleCount: res.sampleCount,
          maxSamples: res.maxSamples,
          modelVersion: res.modelVersion,
          enrolledAt: res.enrolledAt,
          consentPolicyVersion: CURRENT_FACE_CONSENT_POLICY_VERSION,
          consentTimestamp: prev?.consentTimestamp || res.enrolledAt,
        }));
        return res;
      } catch (err: any) {
        const msg = extractErrorMessage(err, 'Could not enroll face. Please try again.');
        setError(msg);
        throw new Error(msg);
      } finally {
        setEnrolling(false);
      }
    },
    []
  );

  const revoke = useCallback(async (technicianId: string) => {
    setRevoking(true);
    setError(null);
    try {
      const res = await staffFaceService.revokeFaceProfile(technicianId);
      setStatus({
        technicianId,
        enrolled: false,
        sampleCount: 0,
        maxSamples: 3,
      });
      return res;
    } catch (err: any) {
      const msg = extractErrorMessage(err, 'Could not remove face profile.');
      setError(msg);
      throw new Error(msg);
    } finally {
      setRevoking(false);
    }
  }, []);

  const identify = useCallback(async (photo: StaffPhotoFile) => {
    const seq = ++identifySeqRef.current;
    setIdentifying(true);
    setError(null);
    setIdentifyResult(null);
    try {
      const res = await staffFaceService.identifyFace(photo);
      if (seq === identifySeqRef.current) setIdentifyResult(res);
      return res;
    } catch (err: any) {
      const msg = extractErrorMessage(err, 'Face recognition is unavailable. Use QR scan instead.');
      if (seq === identifySeqRef.current) setError(msg);
      throw new Error(msg);
    } finally {
      if (seq === identifySeqRef.current) setIdentifying(false);
    }
  }, []);

  /**
   * Non-throwing face probe for auto-detection loops.
   * Preserves HTTP status and backend error code without mutating fatal error UI state.
   */
  const probeIdentify = useCallback(async (photo: StaffPhotoFile): Promise<FaceProbeOutcome> => {
    try {
      const res = await staffFaceService.identifyFace(photo);
      return { ok: true, result: res };
    } catch (err: any) {
      return {
        ok: false,
        errorCode: err?.response?.data?.code,
        statusCode: err?.response?.status,
        message: extractErrorMessage(err, 'Face recognition is unavailable. Use QR scan instead.'),
      };
    }
  }, []);

  const resetIdentify = useCallback(() => {
    // Invalidate any in-flight request so a late response can't show the previous person.
    identifySeqRef.current += 1;
    setIdentifying(false);
    setIdentifyResult(null);
    setError(null);
  }, []);

  return {
    status,
    loadingStatus,
    enrolling,
    revoking,
    identifying,
    error,
    identifyResult,
    fetchStatus,
    enroll,
    revoke,
    identify,
    probeIdentify,
    setIdentifyResult,
    resetIdentify,
    setError,
  };
}

export default useStaffFace;
