import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import type { ScanResultData } from '@/components/hardware/ScanResultSheet';
import type { ScanVerdict } from '@/components/hardware/QRScannerModal';
import { selectActiveOrgId } from '@/src/features/auth/store/authSelectors';
import staffService, { resolveStaffPhotoUrl, getDepartmentLabel, type StaffScanLookup } from '@/src/features/staff/services/staffService';
import { isGateOfflineNow, useOfflineGate } from '@/src/features/visitor/offline/useOfflineGate';
import { useVisitorPass } from '@/src/features/visitor/hooks/useVisitorPass';
import { usePassWording } from '@/src/features/visitor/utils/passWording';
import visitorService from '@/src/features/visitor/services/visitorService';
import { parseAndValidateAppBarcode } from '@/src/utils/appBarcodeProtocol';
import { useTranslation } from '@/src/utils/i18n';

/**
 * Everything a gate desk does with a pass: scan or type a code, admit, check out,
 * record staff attendance, work offline, and send walk-in requests.
 *
 * Shared by the Gate Console and the guard's Home. `GateConsoleModals` and
 * `GateScanPanel` draw it; the screen decides the layout.
 */
export function useGateConsole({ onWalkInSent }: { onWalkInSent?: () => void } = {}) {
  const { t } = useTranslation();
  const word = usePassWording();
  const activeOrgId = useSelector(selectActiveOrgId);
  const {
    passes,
    fetchPasses,
    activePass,
    activeVisitors,
    fetchPassDetails,
    walkIns,
    walkInSettings,
    loadPendingWalkIns,
    loadWalkInSettings,
    submitWalkIn,
    fetchActiveVisitors,
    processPreApproved,
    checkoutVisitor,
  } = useVisitorPass();
  // Offline gate mode: verify against the saved pass list and queue entries when the server is unreachable.
  const offlineGate = useOfflineGate(activeOrgId);

  const [passCode, setPassCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [admitLoading, setAdmitLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [scanResultSheetOpen, setScanResultSheetOpen] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResultData | null>(null);
  const [isInsideAction, setIsInsideAction] = useState(false);
  // Verified staff pass awaiting the guard's explicit Check In / Check Out choice.
  const [staffScan, setStaffScan] = useState<{ payload: string; key: string; lookup: StaffScanLookup } | null>(null);
  const [activeLogId, setActiveLogId] = useState<string | null>(null);
  // Group passes: one QR admits many people, so check-in and check-out are both offered while some are inside.
  const [groupCheckoutLogId, setGroupCheckoutLogId] = useState<string | null>(null);
  const [groupAdmitAllowed, setGroupAdmitAllowed] = useState(true);
  const [walkInModalOpen, setWalkInModalOpen] = useState(false);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [faceScannerOpen, setFaceScannerOpen] = useState(false);
  const [visitorFaceVerifyOpen, setVisitorFaceVerifyOpen] = useState(false);
  const [visitorFacePickerOpen, setVisitorFacePickerOpen] = useState(false);
  const [visitorFaceFilter, setVisitorFaceFilter] = useState('');
  const [selectedFacePass, setSelectedFacePass] = useState<{
    passId: string;
    code?: string;
    visitorName?: string;
  } | null>(null);
  const [walkInLoading, setWalkInLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  // A scan from the camera is answered on the scanner itself: a wrong code stays there with its
  // reason, and a correct one opens the result sheet once the scanner has closed.
  const qrOpenRef = useRef(false);
  const sheetAfterScannerRef = useRef(false);
  const openQrScanner = () => {
    qrOpenRef.current = true;
    sheetAfterScannerRef.current = false;
    setQrScannerOpen(true);
  };
  const closeQrScanner = () => {
    qrOpenRef.current = false;
    setQrScannerOpen(false);
    if (sheetAfterScannerRef.current) {
      sheetAfterScannerRef.current = false;
      // Let the full-screen scanner finish closing before the sheet slides up.
      setTimeout(() => setScanResultSheetOpen(true), 350);
    }
  };
  /** True while this scan came from the camera scanner and that scanner is still open. */
  const answerInScanner = (fromScanner: boolean) => fromScanner && qrOpenRef.current;
  const openResultSheet = (fromScanner: boolean) => {
    if (answerInScanner(fromScanner)) sheetAfterScannerRef.current = true;
    else setScanResultSheetOpen(true);
  };
  /** A wrong code: told on the scanner when it came from there, otherwise shown on the console. */
  const refuse = (fromScanner: boolean, title: string, message: string, showOnConsole: () => void): ScanVerdict => {
    if (!answerInScanner(fromScanner)) showOnConsole();
    return { ok: false, title, message };
  };


  const loadData = useCallback(async () => {
    if (!activeOrgId) return;
    setRefreshing(true);
    await Promise.all([
      loadPendingWalkIns(activeOrgId),
      fetchActiveVisitors(activeOrgId),
      loadWalkInSettings(),
    ]);
    setRefreshing(false);
  }, [loadPendingWalkIns, fetchActiveVisitors, loadWalkInSettings, activeOrgId]);

  useEffect(() => {
    if (activeOrgId) {
      loadData();
    }
  }, [loadData, activeOrgId]);

  // The face-check picker lists passes from the store, which this screen doesn't otherwise load.
  useEffect(() => {
    if (!visitorFacePickerOpen || !activeOrgId) return;
    fetchPasses({ orgId: activeOrgId, limit: 100, statuses: 'PENDING,ACTIVE' });
  }, [visitorFacePickerOpen, activeOrgId, fetchPasses]);

  const extractCodeFromRaw = (raw: string): string => {
    let text = (raw || '').trim();
    if (text.startsWith('{') && text.endsWith('}')) {
      try {
        const parsed = JSON.parse(text);
        text = parsed.code || parsed.shortKey || parsed.token || parsed.passId || text;
      } catch {}
    }
    if (text.includes('?')) {
      const urlParams = text.split('?')[1];
      const match = urlParams.match(/(?:code|token|passId|id)=([^&]+)/i);
      if (match && match[1]) {
        text = match[1];
      }
    } else if (text.includes('/')) {
      const parts = text.split('/');
      text = parts[parts.length - 1] || text;
    }
    return text.replace(/^PASS-?/i, '').replace(/[\s-]/g, '').trim();
  };

  const isStaffResult = scanResult?.passType === 'STAFF';

  const insideSince = (time: string, gate?: string) =>
    gate
      ? t('gate_inside_since_via', 'Inside since {time} via {gate}', { time, gate })
      : t('gate_inside_since', 'Inside since {time}', { time });

  /** Shows the result of checking a code against the saved pass list (offline gate mode). */
  const showOfflineResult = async (cleanCode: string, raw: string, fromScanner = false): Promise<ScanVerdict> => {
    const found = await offlineGate.lookupOffline(cleanCode);
    setLoading(false);
    // Probe the server in the background: if it answers, the gate leaves offline mode by itself.
    void offlineGate.refresh();
    if (found.kind === 'no_list') {
      const msg = t(
        'gate_no_connection_no_list',
        'No connection and no recent pass list on this phone. Call the resident or the office to confirm this visitor.'
      );
      return refuse(fromScanner, 'No connection', msg, () => setStatusMessage(msg));
    }
    const savedTime = new Date(found.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (found.kind === 'not_found') {
      const msg = t('gate_offline_no_pass', 'Offline: no pass "{code}" in the list saved at {time}. Call the resident to confirm.', { code: raw, time: savedTime });
      return refuse(fromScanner, 'Pass not found', msg, () => setStatusMessage(msg));
    }
    const { pass, failure } = found;
    setIsInsideAction(false);
    setActiveLogId(null);
    setGroupCheckoutLogId(null);
    setGroupAdmitAllowed(true);
    const offlineResult: ScanResultData = {
      success: false,
      status: failure ? 'REJECTED' : 'PENDING',
      statusLabel: failure ? 'OFFLINE · NOT VALID' : 'VERIFIED OFFLINE',
      title: failure ? 'Pass not valid (offline check)' : 'Pass verified offline',
      message: failure
        ? failure
        : t('gate_offline_checked', 'Checked against the pass list saved at {time}. Passes cancelled after that time cannot be detected offline. The entry will be sent to the server when the connection returns.', { time: savedTime }),
      visitorName: pass.visitorName || 'Guest Visitor',
      passType: pass.passType || 'GUEST',
      bookingReference: pass.codes[0] || cleanCode,
      validityWindow: `${new Date(pass.validity.startDate).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })} - ${new Date(pass.validity.endDate).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}`,
      metadata: { passId: pass.passId, code: pass.codes[0] || cleanCode, offline: '1' },
    };
    if (failure) {
      return refuse(fromScanner, 'Pass not valid (offline check)', failure, () => {
        setScanResult(offlineResult);
        setScanResultSheetOpen(true);
      });
    }
    setScanResult(offlineResult);
    openResultSheet(fromScanner);
    return { ok: true };
  };

  const handleVerifyPass = async (codeToVerify?: string, fromScanner = false): Promise<ScanVerdict> => {
    const unreadable = (): ScanVerdict => ({
      ok: false,
      title: 'Code not recognised',
      message: 'This code could not be read as a pass. Try again or type the code.',
    });
    const raw = (codeToVerify || passCode).trim();
    if (!raw) return unreadable();
    let code = raw;
    let barcodeMeta: any = null;
    const validation = parseAndValidateAppBarcode(raw);
    if (validation.isValid) {
      code = validation.code || validation.passId || raw;
      barcodeMeta = validation;
    }
    const cleanCode = extractCodeFromRaw(code);
    if (!cleanCode) return unreadable();

    // Group-pass sheet state must not leak into staff or non-group results.
    setGroupCheckoutLogId(null);
    setGroupAdmitAllowed(true);

    // Detect Staff Pass / Service barcode
    const isStaffBarcode =
      barcodeMeta?.type === 'SERVICE' ||
      /^MMG[:\-_]SERVICE/i.test(raw) ||
      /^STF:/i.test(raw) ||
      (raw.startsWith('{') && (raw.includes('"SERVICE"') || raw.includes('"staffCode"')));

    if (isStaffBarcode) {
      setLoading(true);
      setStatusMessage(null);
      // Staff attendance is recorded by the scan itself. Clear any visitor check-in/out state left over
      // from a previous scan so the result sheet can never act on another visitor's log.
      setIsInsideAction(false);
      setActiveLogId(null);
      setStaffScan(null);
      try {
        const lookup = await staffService.lookupStaffScan(raw);
        const tech = lookup.technician;
        const assignedUnitsStr =
          lookup.associatedUnits && lookup.associatedUnits.length > 0
            ? lookup.associatedUnits.map((u) => u.unitNumber).join(', ')
            : 'Community-Wide / General';
        const fmt = (iso?: string) =>
          iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

        setStaffScan({ payload: raw, key: `${tech._id}-${Date.now()}`, lookup });

        const result: ScanResultData = {
          success: true,
          // PENDING makes the sheet show the action buttons: nothing is recorded until the guard chooses.
          status: 'PENDING',
          statusLabel: lookup.isInside ? 'INSIDE' : 'OUTSIDE',
          title: 'Staff Pass Verified',
          message: lookup.canCheckIn
            ? 'Tap Check In to record entry.'
            : lookup.canCheckOut
            ? 'Staff member is inside. Tap Check Out to record exit.'
            : 'This staff member cannot be checked in.',
          visitorName: tech?.name || 'Staff Member',
          visitorPhone: tech?.phone,
          // Face next to the QR result lets the guard confirm the person holding the pass is the staff member.
          visitorPhoto: resolveStaffPhotoUrl((tech as any)?.photoUrl),
          passType: 'STAFF',
          unitOrVilla: assignedUnitsStr,
          // The sheet is shared with visitor passes: staff facts go in `details`, not Host / Validity rows.
          bookingReference: tech?.staffCode || undefined,
          details: [
            {
              label: 'Current Status',
              value: lookup.isInside
                ? insideSince(fmt(lookup.openSession?.checkInTime), lookup.openSession?.checkInGate)
                : 'Outside',
            },
            { label: 'Department', value: getDepartmentLabel(tech) || '-' },
            ...(tech?.designation ? [{ label: 'Role', value: tech.designation }] : []),
            ...(tech?.staffCode ? [] : [{ label: 'Staff Code', value: 'Not assigned' }]),
            { label: 'Authorized Units', value: assignedUnitsStr },
          ],
        };
        setScanResult(result);
        openResultSheet(fromScanner);
        setLoading(false);
        return { ok: true };
      } catch (staffErr: any) {
        setLoading(false);
        const errMsg = staffErr?.response?.data?.message || staffErr?.message || 'Staff attendance check failed.';
        const result: ScanResultData = {
          success: false,
          status: 'REJECTED',
          title: 'Staff Verification Denied',
          message: errMsg,
          passType: 'STAFF',
          bookingReference: cleanCode,
        };
        return refuse(fromScanner, 'Staff Verification Denied', errMsg, () => {
          setScanResult(result);
          setScanResultSheetOpen(true);
        });
      }
    }

    setLoading(true);
    setStatusMessage(null);

    // No connection to the server: skip the online lookups (each would wait for a timeout).
    if (isGateOfflineNow()) {
      return showOfflineResult(cleanCode, raw, fromScanner);
    }

    let passData: any = null;

    try {
      // 1. Try Redux thunk fetch
      const res: any = await fetchPassDetails(cleanCode);
      if (res?.meta?.requestStatus === 'fulfilled' && res?.payload) {
        passData = res.payload.data || res.payload;
      } else if (res?.payload) {
        passData = res.payload;
      }
    } catch {
      // Fallback
    }

    // 2. Direct service lookups fallback by Code
    if (!passData || (!passData._id && !passData.visitorName && !passData.visitorDetails)) {
      try {
        const res = await visitorService.getPassByCode(cleanCode);
        const body = res && (res as any).success !== undefined ? res : (res as any)?.data;
        passData = body?.data || body;
      } catch {}
    }

    // 3. Direct service lookup by ID
    if (!passData || (!passData._id && !passData.visitorName && !passData.visitorDetails)) {
      try {
        const res = await visitorService.getPassDetails(cleanCode);
        const body = res && (res as any).success !== undefined ? res : (res as any)?.data;
        passData = body?.data || body;
      } catch {}
    }

    // 4. In-memory fallback across passes list (Search by Vehicle Plate Number or Visitor Name)
    if ((!passData || (!passData._id && !passData.visitorName && !passData.visitorDetails)) && Array.isArray(passes)) {
      const q = raw.toLowerCase().trim();
      const matched = passes.find(
        (p: any) =>
          p.vehicleDetails?.number?.toLowerCase().replace(/[\s-]/g, '').includes(cleanCode.toLowerCase()) ||
          p.vehicleNo?.toLowerCase().replace(/[\s-]/g, '').includes(cleanCode.toLowerCase()) ||
          p.visitorDetails?.name?.toLowerCase().includes(q) ||
          p.visitorName?.toLowerCase().includes(q) ||
          p.phone?.includes(cleanCode) ||
          p.visitorDetails?.phone?.includes(cleanCode)
      );
      if (matched) {
        passData = matched;
      }
    }

    // The connection dropped during the lookups: fall back to the saved list.
    if (!(passData && (passData._id || passData.visitorName || passData.visitorDetails)) && isGateOfflineNow()) {
      return showOfflineResult(cleanCode, raw, fromScanner);
    }

    setLoading(false);

    if (passData && (passData._id || passData.visitorName || passData.visitorDetails)) {
      const isGroupPass = Boolean(passData.isGroupPass);
      const targetId = (passData._id || passData.id)?.toString();

      // Check if visitor is currently INSIDE
      let isCurrentlyInside = false;
      let matchedLogId: string | null = null;
      let groupInsideLogs: any[] = [];

      try {
        // Group passes need a fresh list: other gates admit and release people from the same pass.
        const currentActiveList = !isGroupPass && activeVisitors && activeVisitors.length > 0
          ? activeVisitors
          : await fetchActiveVisitors(activeOrgId);
        const logs = Array.isArray(currentActiveList) ? currentActiveList : [];
        const matches = logs.filter((l: any) => {
          const lPassId = (l.passId?._id || l.passId)?.toString();
          return lPassId && targetId && lPassId === targetId;
        });
        if (isGroupPass) {
          // Oldest check-in first: group members share one identity, so release in arrival order.
          groupInsideLogs = [...matches].sort(
            (a: any, b: any) => new Date(a.checkInTime || 0).getTime() - new Date(b.checkInTime || 0).getTime()
          );
        } else if (matches[0]) {
          isCurrentlyInside = true;
          matchedLogId = matches[0]._id || matches[0].id;
        }
      } catch {}

      const isRevoked = passData.status === 'REVOKED';
      const isExpired =
        passData.status === 'EXPIRED' ||
        (passData.validUntil && new Date(passData.validUntil).getTime() < Date.now());

      const groupInsideCount = groupInsideLogs.length;
      const maxUses = passData.usageLimit?.maxUses || 1;
      const usesLeft = Math.max(0, maxUses - (passData.usageLimit?.currentUses || 0));
      const groupCanAdmit = isGroupPass && !isRevoked && !isExpired && usesLeft > 0;
      const groupHasInside = isGroupPass && groupInsideCount > 0;
      if (groupHasInside) isCurrentlyInside = true;

      // Group: the primary button stays Confirm Entry; check-out is the extra button.
      setIsInsideAction(isGroupPass ? false : isCurrentlyInside);
      setActiveLogId(matchedLogId);
      setGroupCheckoutLogId(groupHasInside ? groupInsideLogs[0]._id || groupInsideLogs[0].id : null);
      setGroupAdmitAllowed(!groupHasInside || groupCanAdmit);

      const requiresServerDecision = isGroupPass
        ? groupCanAdmit
        : !isCurrentlyInside && !isRevoked && !isExpired;

      // A visitor already inside is a verified pass awaiting check-out, not a refusal.
      const status: 'VERIFIED' | 'REJECTED' | 'EXPIRED' | 'PENDING' | 'REVOKED' = groupHasInside
        ? (groupCanAdmit ? 'PENDING' : 'VERIFIED')
        : isCurrentlyInside
        ? 'VERIFIED'
        : isRevoked
        ? 'REVOKED'
        : isExpired
        ? 'EXPIRED'
        : requiresServerDecision
        ? 'PENDING'
        : 'REJECTED';

      const result: ScanResultData = {
        success: isCurrentlyInside,
        status,
        ...(groupHasInside ? { statusLabel: t('gate_group_inside_badge', 'GROUP PASS · {count} INSIDE', { count: groupInsideCount }) } : {}),
        title: groupHasInside
          ? 'Group Pass: Guests On-Premises'
          : isCurrentlyInside
          ? 'Visitor Currently On-Premises'
          : requiresServerDecision
          ? 'Pass Located'
          : 'Access Verification Denied',
        message: groupHasInside
          ? `${
              groupInsideCount === 1
                ? t('gate_group_one_inside', '1 of this group is inside.')
                : t('gate_group_many_inside', '{count} of this group are inside.', { count: groupInsideCount })
            } ${
              groupCanAdmit
                ? usesLeft === 1
                  ? t('gate_group_one_left', '1 entry left: admit the next guest or check one out.')
                  : t('gate_group_many_left', '{count} entries left: admit the next guest or check one out.', { count: usesLeft })
                : t('gate_group_none_left', 'No entries left: check guests out as they leave.')
            }`
          : isCurrentlyInside
          ? 'Visitor is currently inside the community. Tap below to log gate check-out.'
          : isRevoked
          ? word('Pass has been revoked by host resident or community admin.')
          : isExpired
          ? 'This visitor pass has expired.'
          : requiresServerDecision
          ? 'Pass found. Tap Confirm Gate Entry to let the visitor in.'
          : 'Pass is not eligible for entry.',
        visitorName: passData.visitorDetails?.name || passData.visitorName || 'Guest Visitor',
        visitorPhone: passData.visitorDetails?.phone || passData.phone,
        passType: passData.passType || 'GUEST',
        unitOrVilla: passData.villaId?.unitNumber
          ? `Villa ${passData.villaId.unitNumber}${passData.villaId.blockOrBuilding ? ` (${passData.villaId.blockOrBuilding})` : ''}`
          : passData.villaId?.name || passData.villaId?.number || passData.unit || 'Community / Common Area',
        hostName: passData.createdById?.name || passData.hostName || 'Host Resident',
        bookingReference: passData.shortKey || passData.code || cleanCode,
        validityWindow:
          passData.validity?.startDate && passData.validity?.endDate
            ? `${new Date(passData.validity.startDate).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })} - ${new Date(passData.validity.endDate).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}`
            : 'Today',
        metadata: {
          passId: passData._id || passData.id,
          code: passData.shortKey || passData.code || cleanCode,
        },
      };

      if (status === 'REJECTED' || status === 'EXPIRED' || status === 'REVOKED') {
        const refusedTitle =
          status === 'REVOKED' ? word('Pass Revoked') : status === 'EXPIRED' ? 'Pass Expired' : 'Entry Not Allowed';
        return refuse(fromScanner, refusedTitle, result.message || 'Pass is not eligible for entry.', () => {
          setScanResult(result);
          setScanResultSheetOpen(true);
        });
      }
      setScanResult(result);
      openResultSheet(fromScanner);
      return { ok: true };
    }
    const notFoundMsg = t('gate_no_pass_matching', 'No active pass found matching "{code}".', { code: raw });
    return refuse(fromScanner, 'Pass not found', notFoundMsg, () => setStatusMessage(notFoundMsg));
  };

  const handleStaffAttendanceAction = async (action: 'ENTRY' | 'EXIT') => {
    if (!staffScan) return;
    setAdmitLoading(true);
    try {
      const res = await staffService.scanAttendance({
        scannedPayload: staffScan.payload,
        gateId: t('default_gate_name', 'Main gate'),
        action,
        // Stable per scan+action so a double tap or network retry cannot record twice.
        idempotencyKey: `${staffScan.key}-${action}`,
      });
      const name = res.technician?.name || staffScan.lookup.technician?.name || 'Staff member';

      if (action === 'ENTRY') {
        const checkedInAt = res.session?.checkInTime || new Date().toISOString();
        const checkInGate = res.session?.checkInGate || t('default_gate_name', 'Main gate');
        setStaffScan((current) =>
          current
            ? {
                ...current,
                lookup: {
                  ...current.lookup,
                  isInside: true,
                  canCheckIn: false,
                  canCheckOut: true,
                  openSession: {
                    _id: res.session?._id || current.lookup.openSession?._id || '',
                    checkInTime: checkedInAt,
                    checkInGate,
                  },
                },
              }
            : current,
        );
        setScanResult((current) =>
          current
            ? {
                ...current,
                status: 'PENDING',
                statusLabel: 'INSIDE',
                message: t('gate_staff_in_tap_out', '{name} is checked in. Tap Check Out to record exit.', { name }),
                details: current.details?.map((detail) =>
                  detail.label === 'Current Status'
                    ? {
                        ...detail,
                        value: insideSince(
                          new Date(checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                          checkInGate
                        ),
                      }
                    : detail,
                ),
              }
            : current,
        );
        setStatusMessage(t('gate_staff_checked_in', '{name} checked in successfully.', { name }));
      } else {
        setScanResultSheetOpen(false);
        setStaffScan(null);
        setPassCode('');
        setStatusMessage(t('gate_staff_checked_out', '{name} checked out successfully.', { name }));
      }
      await loadData();
    } catch (err: any) {
      setScanResultSheetOpen(false);
      setStaffScan(null);
      setStatusMessage(err?.response?.data?.message || err?.message || 'Failed to record staff attendance.');
    } finally {
      setAdmitLoading(false);
    }
  };

  const handleAdmitVisitor = async () => {
    // Staff results use handleStaffAttendanceAction; they are never visitor passes to admit.
    if (scanResult?.passType === 'STAFF') {
      setScanResultSheetOpen(false);
      return;
    }
    if (!scanResult?.metadata?.passId && !scanResult?.bookingReference) {
      setScanResultSheetOpen(false);
      return;
    }

    setAdmitLoading(true);
    const gateName = t('default_gate_name', 'Main gate');
    const admitOffline = async (passId: string) => {
      await offlineGate.admitOffline({ passId, gateName });
      setScanResultSheetOpen(false);
      setPassCode('');
      setStatusMessage(
        t('gate_admitted_offline', 'Visitor {name} admitted offline. The entry will be sent when the connection returns.', { name: scanResult.visitorName || '' })
      );
    };
    try {
      if (scanResult.metadata?.offline === '1' && scanResult.metadata?.passId) {
        await admitOffline(scanResult.metadata.passId);
        return;
      }
      try {
        await processPreApproved({
          passId: scanResult.metadata?.passId,
          code: scanResult.metadata?.code || scanResult.bookingReference,
          orgId: activeOrgId,
          gateName,
        });
      } catch (onlineErr) {
        // The pass was already verified online; if only the connection failed, save the entry for later.
        const passId = scanResult.metadata?.passId;
        if (passId && isGateOfflineNow()) {
          await admitOffline(passId);
          return;
        }
        throw onlineErr;
      }

      setScanResultSheetOpen(false);
      setPassCode('');
      setStatusMessage(t('gate_admitted', 'Visitor {name} successfully admitted!', { name: scanResult.visitorName || '' }));
      await loadData();
    } catch (err: any) {
      // Close the sheet so the refusal reason is visible on the console.
      setScanResultSheetOpen(false);
      setStatusMessage(err?.response?.data?.message || err?.message || 'Failed to admit visitor.');
    } finally {
      setAdmitLoading(false);
    }
  };

  const handleCheckOutFromConsole = async () => {
    const logIdToRelease = groupCheckoutLogId && !isInsideAction ? groupCheckoutLogId : activeLogId;
    if (!logIdToRelease) {
      setScanResultSheetOpen(false);
      return;
    }

    setAdmitLoading(true);
    try {
      await checkoutVisitor(logIdToRelease);
      setScanResultSheetOpen(false);
      setPassCode('');
      setStatusMessage(t('gate_checked_out', 'Visitor {name} checked out successfully!', { name: scanResult?.visitorName || '' }));
      await loadData();
    } catch (err: any) {
      setStatusMessage(err?.response?.data?.message || err?.message || 'Failed to checkout visitor.');
    } finally {
      setAdmitLoading(false);
    }
  };

  const handleWalkInSubmit = async (data: {
    visitorName: string;
    phone: string;
    destinations: Array<{ villaId: string; villaName: string; residentId?: string; residentName?: string }>;
    villaId?: string;
    villaName?: string;
    residentId?: string;
    residentName?: string;
    idProofNumber?: string;
    vehicleNumber?: string;
    photo?: any;
  }): Promise<{ ok: boolean; message: string }> => {
    setWalkInLoading(true);
    try {
      let photoUrl: string | undefined = undefined;
      if (data.photo) {
        try {
          const uploadRes = await visitorService.uploadVisitorPhoto(data.photo);
          photoUrl = uploadRes?.photoUrl || uploadRes?.data?.photoUrl;
        } catch (uploadErr) {
          console.warn('[GateConsole] Failed to upload visitor photo, proceeding with walk-in:', uploadErr);
        }
      }

      const apiDestinations = data.destinations.map((d) => ({
        villaId: d.villaId,
        ...(d.residentId ? { residentId: d.residentId } : {}),
      }));

      await submitWalkIn({
        orgId: activeOrgId,
        destinations: apiDestinations,
        entryType: 'WALK_IN',
        gateName: t('default_gate_name', 'Main gate'),
        snapshot: {
          visitorName: data.visitorName,
          phone: data.phone?.trim() || undefined,
          idProofNumber: data.idProofNumber,
          vehicleNumber: data.vehicleNumber,
          photoUrl,
        },
      });
      const summaryLabel =
        data.destinations.length === 1
          ? data.destinations[0].residentName || data.destinations[0].villaName
          : t('gate_villas_list', '{count} villas ({names})', { count: data.destinations.length, names: data.destinations.map((d) => d.villaName).join(', ') });
      const message = t('gate_request_sent_to', 'Walk-in gate approval request sent to {flat}', { flat: summaryLabel || '' });
      setStatusMessage(message);
      onWalkInSent?.();
      loadData();
      return { ok: true, message };
    } catch (err: any) {
      const details = err?.response?.data?.details;
      const detailMsg = details && details.length > 0 ? details[0].message : null;
      const message = detailMsg || err?.response?.data?.message || err?.message || 'Failed to send request.';
      setStatusMessage(message);
      return { ok: false, message };
    } finally {
      setWalkInLoading(false);
    }
  };

  return {
    passes,
    activePass,
    activeVisitors,
    walkIns,
    walkInSettings,
    processPreApproved,
    checkoutVisitor,
    activeOrgId,
    offlineGate,
    openQrScanner,
    closeQrScanner,
    loadData,
    isStaffResult,
    handleVerifyPass,
    handleStaffAttendanceAction,
    handleAdmitVisitor,
    handleCheckOutFromConsole,
    handleWalkInSubmit,
    passCode,
    setPassCode,
    loading,
    admitLoading,
    refreshing,
    detailsModalOpen,
    setDetailsModalOpen,
    scanResultSheetOpen,
    setScanResultSheetOpen,
    scanResult,
    isInsideAction,
    staffScan,
    groupCheckoutLogId,
    groupAdmitAllowed,
    walkInModalOpen,
    setWalkInModalOpen,
    qrScannerOpen,
    faceScannerOpen,
    setFaceScannerOpen,
    visitorFaceVerifyOpen,
    setVisitorFaceVerifyOpen,
    visitorFacePickerOpen,
    setVisitorFacePickerOpen,
    visitorFaceFilter,
    setVisitorFaceFilter,
    selectedFacePass,
    setSelectedFacePass,
    walkInLoading,
    statusMessage,
    setStatusMessage,
  };
}

export type GateConsole = ReturnType<typeof useGateConsole>;
