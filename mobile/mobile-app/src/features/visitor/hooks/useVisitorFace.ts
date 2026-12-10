import { useCallback, useRef, useState } from 'react';
import visitorFaceService, {
  type VisitorFacePhoto,
  type VisitorFaceStatus,
  type VerifyVisitorFaceResponse,
} from '../services/visitorFaceService';

function extractErr(err: any, fallback: string): string {
  return err?.response?.data?.message || err?.response?.data?.error || err?.message || fallback;
}

export function useVisitorFace() {
  const [status, setStatus] = useState<VisitorFaceStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<VerifyVisitorFaceResponse | null>(null);
  const verifySeqRef = useRef(0);

  const statusSeqRef = useRef(0);

  const fetchStatus = useCallback(async (passId: string) => {
    if (!passId) return null;
    const seq = ++statusSeqRef.current;
    setStatus(null);
    setLoadingStatus(true);
    setError(null);
    try {
      const data = await visitorFaceService.getStatus(passId);
      if (seq === statusSeqRef.current) setStatus(data);
      return data;
    } catch (err: any) {
      if (seq === statusSeqRef.current) setError(extractErr(err, 'Could not load visitor face status.'));
      return null;
    } finally {
      if (seq === statusSeqRef.current) setLoadingStatus(false);
    }
  }, []);

  const enroll = useCallback(async (passId: string, photo: VisitorFacePhoto) => {
    setEnrolling(true);
    setError(null);
    try {
      const res = await visitorFaceService.enrollPassFace(passId, photo);
      setStatus(res);
      return res;
    } catch (err: any) {
      const msg = extractErr(err, 'Could not enroll visitor face.');
      setError(msg);
      throw new Error(msg);
    } finally {
      setEnrolling(false);
    }
  }, []);

  const revoke = useCallback(async (passId: string) => {
    setRevoking(true);
    setError(null);
    try {
      const res = await visitorFaceService.revokePassFace(passId);
      setStatus({ passId, enrolled: false, sampleCount: 0, maxSamples: 2 });
      return res;
    } catch (err: any) {
      const msg = extractErr(err, 'Could not remove visitor face.');
      setError(msg);
      throw new Error(msg);
    } finally {
      setRevoking(false);
    }
  }, []);

  const verifyForPass = useCallback(async (passId: string, photo: VisitorFacePhoto) => {
    const seq = ++verifySeqRef.current;
    setVerifying(true);
    setError(null);
    setVerifyResult(null);
    try {
      const res = await visitorFaceService.verifyPassFace(passId, photo);
      if (seq === verifySeqRef.current) setVerifyResult(res);
      return res;
    } catch (err: any) {
      const msg = extractErr(err, 'Face verification unavailable. Use QR/PIN entry instead.');
      if (seq === verifySeqRef.current) setError(msg);
      throw new Error(msg);
    } finally {
      if (seq === verifySeqRef.current) setVerifying(false);
    }
  }, []);

  const resetVerify = useCallback(() => {
    // Invalidate any in-flight request so a late response can't show under another pass.
    verifySeqRef.current += 1;
    setVerifying(false);
    setVerifyResult(null);
    setError(null);
  }, []);

  return {
    status,
    loadingStatus,
    enrolling,
    revoking,
    verifying,
    error,
    verifyResult,
    fetchStatus,
    enroll,
    revoke,
    verifyForPass,
    resetVerify,
    setError,
  };
}

export default useVisitorFace;
