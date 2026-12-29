import { Icon } from '@/components/ui/icon';
import React, { useEffect, useState } from 'react';
import { VisitorGateTimeline } from './shared/VisitorGateTimeline';
import { View, Share, ActivityIndicator, Linking, Alert, Platform, Clipboard, Image } from 'react-native';
import { i18n } from '@/src/utils/i18n';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { usePassWording } from '@/src/features/visitor/utils/passWording';
import { DetailRow } from '@/components/ui/DetailRow';
import { VisitorPass } from '../store/visitorPassSlice';
import { VisitorQRCode } from './shared/VisitorQRCode';
import { QrCode, ShieldAlert, Copy, Check, Share2, ScanFace, Trash2, FileText } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';

import { PASS_TYPE_META, encodeAppBarcode, buildVisitorPassShareMessage } from '@/src/utils/appBarcodeProtocol';
import { shareQrImage } from '@/src/utils/qrPngGenerator';
import { getImageUrl } from '@/src/utils/imageUrl';
import { formatPassDurationLabel, sharePassDocumentPdf } from '../utils/passDocumentGenerator';
import { useVisitorPass } from '../hooks/useVisitorPass';
import { type VisitorPhotoFile, VisitorPhotoCapture } from './guard/VisitorPhotoCapture';
import { useVisitorFace } from '../hooks/useVisitorFace';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { checkIsAdmin } from '@/src/utils/rbac';
import { formatAadhaarDisplay } from '@/src/utils/aadhaar';

export interface VisitorPassDetailsModalProps {
  visible: boolean;
  pass: VisitorPass | null;
  onClose: () => void;
  onRevokePress?: (pass: VisitorPass) => void;
  /** Recorded with the revocation, e.g. when an admin revokes a resident's pass. */
  revokeReason?: string;
}

const mapPassStatusVariant = (status: string): StatusVariant => {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'REVOKED':
      return 'danger';
    case 'EXPIRED':
      return 'neutral';
    default:
      return 'neutral';
  }
};

export const VisitorPassDetailsModal: React.FC<VisitorPassDetailsModalProps> = ({
  visible,
  pass,
  onClose,
  onRevokePress,
  revokeReason,
}) => {
  const [copied, setCopied] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const word = usePassWording();
  const [revokeConfirm, setRevokeConfirm] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [sharingImage, setSharingImage] = useState(false);
  const [sharingPdf, setSharingPdf] = useState(false);
  const [facePhoto, setFacePhoto] = useState<VisitorPhotoFile | null>(null);
  const [faceMsg, setFaceMsg] = useState<string | null>(null);

  const { revokePass } = useVisitorPass();
  const { colors } = useTheme();
  const { user } = useAuth();
  const canViewFullAadhaar = checkIsAdmin(user);
  const {
    status: faceStatus,
    loadingStatus: loadingFaceStatus,
    enrolling: enrollingFace,
    revoking: revokingFace,
    error: faceError,
    fetchStatus: fetchFaceStatus,
    enroll: enrollFace,
    revoke: revokeFace,
    setError: setFaceError,
  } = useVisitorFace();

  const currentPassId = pass ? pass._id || (pass as any).id || '' : '';

  useEffect(() => {
    if (visible && currentPassId && (pass?.status === 'ACTIVE' || pass?.status === 'PENDING')) {
      setFacePhoto(null);
      setFaceMsg(null);
      setFaceError(null);
      fetchFaceStatus(currentPassId);
    }
  }, [visible, currentPassId, pass?.status, fetchFaceStatus, setFaceError]);

  if (!pass) return null;

  const rawId = (pass as any).shortKey || pass.code || pass._id || (pass as any).id || '';
  const rawCode = (pass as any).shortKey || pass.code || (typeof rawId === 'string' && rawId.length >= 6 ? rawId.slice(-6) : rawId);
  const passCode = String(rawCode).replace(/^PASS-?/i, '').toUpperCase() || '849201';
  const rawType = ((pass as any).passType || (pass as any).type || 'GUEST').toUpperCase();
  const passTypeMeta = PASS_TYPE_META[rawType] || PASS_TYPE_META.GUEST;
  const visitorDetails = (pass as any).visitorDetails || (pass as any).rawPass?.visitorDetails || {};
  const visitorName = pass.visitorName || visitorDetails.name || 'Guest';
  const phone = pass.phone || visitorDetails.phone || '';
  const idProofType = visitorDetails.idProofType || (pass as any).idProofType || '';
  const rawIdProofNumber = visitorDetails.idProofNumber || (pass as any).idProofNumber || '';
  const displayIdProofNumber = rawIdProofNumber
    ? formatAadhaarDisplay(rawIdProofNumber, { canViewFull: canViewFullAadhaar })
    : '';
  const photoUrl = (pass as any).photoUrl || visitorDetails.photoUrl || '';
  const targetDestinations = Array.isArray((pass as any).targetDestinations)
    ? (pass as any).targetDestinations
    : Array.isArray((pass as any).rawPass?.targetDestinations)
    ? (pass as any).rawPass.targetDestinations
    : [];
  const multiDestinationLabel = targetDestinations.length > 0
    ? targetDestinations
        .map((d: any) => d?.villaLabel)
        .filter(Boolean)
        .filter((v: string, idx: number, arr: string[]) => arr.indexOf(v) === idx)
        .join(', ')
    : '';
  const arrivalMode: 'BY_WALK' | 'VEHICLE' | undefined =
    (pass as any).arrivalMode ||
    (pass as any).vehicleDetails?.arrivalMode ||
    (pass as any).rawPass?.vehicleDetails?.arrivalMode;
  const serviceCategory =
    (pass as any).category ||
    (pass as any).serviceDetails?.category ||
    (pass as any).rawPass?.serviceDetails?.category ||
    '';
  const durationLabel = formatPassDurationLabel(pass.validFrom, pass.validUntil);
  const allowedWeekdays: string[] | undefined = (pass as any).allowedWeekdays;

  // Generate official Nahom Barcode image URL
  const passIdVal = pass._id || (pass as any).id || '';
  const barcodePayload = encodeAppBarcode(rawType, passCode, passIdVal, visitorName);
  const barcodeImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&margin=12&data=${encodeURIComponent(barcodePayload)}`;

  const destination =
    multiDestinationLabel ||
    (pass as any).destinationUnit ||
    (pass as any).villaNumber ||
    (pass as any).villaName ||
    (pass as any).unit ||
    (pass as any).villaId?.unitNumber ||
    (pass as any).villaId?.number ||
    (pass as any).villaId?.name;

  const vehicleNo =
    (pass as any).vehicleNo ||
    (pass as any).vehicleNumber ||
    (pass as any).vehicleDetails?.number;

  const arrivalDisplay =
    arrivalMode === 'BY_WALK'
      ? 'By Walk'
      : vehicleNo
      ? `Vehicle (${vehicleNo})`
      : arrivalMode === 'VEHICLE'
      ? 'Vehicle'
      : '';

  const provider = (pass as any).provider || (pass as any).cabProvider;
  const guestCount = (pass as any).guestCount || (pass as any).guestList?.length;
  const notes = pass.purpose || (pass as any).serviceNotes || (pass as any).deliveryInstructions;

  const handleConfirmRevoke = async () => {
    if (revoking) return;
    setRevoking(true);
    const targetId = pass._id || (pass as any).id || pass.code || '';
    setRevokeError(null);
    try {
      const result: any = await revokePass(targetId, revokeReason);
      // The thunk resolves with a rejected action instead of throwing; keep the sheet open and say why.
      if (result?.meta?.requestStatus === 'rejected') {
        setRevokeError(word(String(result.payload || 'Could not revoke this pass. Please try again.')));
        return;
      }
      setRevokeConfirm(false);
      onRevokePress?.(pass);
      onClose();
    } finally {
      setRevoking(false);
    }
  };

  const handleCopyCode = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const buildShareText = () => {
    return buildVisitorPassShareMessage({
      passCode,
      visitorName,
      passTypeLabel: passTypeMeta.label,
      validUntil: pass.validUntil,
      destination,
      barcodePayload,
    });
  };

  const handleShareBarcodeToWhatsApp = async () => {
    if (!passCode || sharingImage) return;
    setSharingImage(true);
    try {
      const text = buildShareText();
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        try { await navigator.clipboard.writeText(text); } catch {}
      } else if (Clipboard && typeof Clipboard.setString === 'function') {
        try { Clipboard.setString(text); } catch {}
      }

      const shared = await shareQrImage(
        barcodePayload,
        passCode,
        `Nahom Pass - ${passCode}`,
        [
          'NAHOM VISITOR PASS',
          `PASS CODE: ${passCode}`,
          `VISITOR: ${visitorName}`,
          ...(serviceCategory ? [`CATEGORY: ${serviceCategory}`] : []),
          ...(destination ? [`VILLA: ${destination}`] : []),
          ...(arrivalDisplay ? [`ARRIVAL: ${arrivalDisplay}`] : []),
          ...(durationLabel ? [`DURATION: ${durationLabel}`] : []),
          `VALID UNTIL: ${pass.validUntil ? new Date(pass.validUntil).toLocaleString() : 'TODAY'}`,
          'PRESENT CODE OR SCAN AT COMMUNITY GATE',
        ],
      );
      if (!shared) {
        await handleSendWhatsAppMessage();
      }
    } catch (e) {
      console.log('Error sharing barcode image:', e);
      await handleSendWhatsAppMessage();
    } finally {
      setSharingImage(false);
    }
  };

  const handleSharePdfDocument = async () => {
    if (!passCode || sharingPdf) return;
    setSharingPdf(true);
    try {
      await sharePassDocumentPdf({
        passCode,
        passTypeLabel: passTypeMeta.label,
        visitorName,
        barcodePayload,
        category: serviceCategory || provider,
        phone: phone || undefined,
        villaLabel: destination || undefined,
        arrivalMode,
        vehicleNo,
        provider,
        validFrom: pass.validFrom,
        validUntil: pass.validUntil,
        allowedWeekdays,
        notes,
        aadhaarMasked: displayIdProofNumber || undefined,
        photoUrl: photoUrl || undefined,
      });
    } finally {
      setSharingPdf(false);
    }
  };

  const handleSendWhatsAppMessage = async () => {
    if (!passCode) return;
    const text = buildShareText();
    const cleanPhone = phone ? phone.replace(/[^0-9]/g, '') : '';

    const nativeWhatsappUrl = cleanPhone
      ? `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`
      : `whatsapp://send?text=${encodeURIComponent(text)}`;

    if (Platform.OS !== 'web') {
      // 1. Try launching native WhatsApp app directly
      try {
        await Linking.openURL(nativeWhatsappUrl);
        return;
      } catch (err) {
        console.log('Could not open WhatsApp directly:', err);
      }

      // 2. WhatsApp not installed: fallback to native OS share sheet (never open broken wa.me in browser!)
      try {
        await Share.share({
          title: `Nahom Visitor Pass (${passCode})`,
          message: text,
        });
        return;
      } catch (shareErr) {
        console.log('Error opening native share sheet:', shareErr);
      }
    }

    // 3. Web browser environment
    const webWhatsAppUrl = cleanPhone
      ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;

    try {
      if (typeof window !== 'undefined') {
        window.open(webWhatsAppUrl, '_blank', 'noopener,noreferrer');
      } else {
        await Linking.openURL(webWhatsAppUrl);
      }
    } catch {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      } else if (Clipboard && typeof Clipboard.setString === 'function') {
        Clipboard.setString(text);
      }
      Alert.alert('Pass Copied', 'Visitor pass details copied to clipboard.');
    }
  };

  const handleSharePassText = async () => {
    if (!passCode) return;
    const text = buildShareText();

    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({
            title: `Nahom Visitor Pass (${passCode})`,
            text,
          });
          return;
        } catch (e: any) {
          if (e.name === 'AbortError') return;
        }
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      } else if (Clipboard && typeof Clipboard.setString === 'function') {
        Clipboard.setString(text);
      }
      Alert.alert('Pass Copied', 'Visitor pass details copied to clipboard!');
      return;
    }

    try {
      await Share.share({
        title: `Nahom Visitor Pass (${passCode})`,
        message: text,
      });
    } catch (err) {
      console.log('Error sharing pass', err);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Visitor Pass Details">
      <View className="gap-4 p-2 pb-6">
        {/* Pass ticket: keycode + status */}
        <View className="items-center gap-2 rounded-2xl bg-secondary p-5">
          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
            {passTypeMeta.label} Keycode
          </Text>
          <Text
            className="font-mono text-3xl font-extrabold tracking-widest text-foreground"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {passCode}
          </Text>
          <View className="mt-1 w-full flex-row items-center justify-between gap-3 border-t border-dashed border-input pt-3">
            <Text className="text-xs font-semibold text-muted-foreground">
              Pass Status
            </Text>
            <StatusBadge label={word(pass.status)} variant={mapPassStatusVariant(pass.status)} dot className="self-center" />
          </View>
        </View>

        {/* Action Controls */}
        <View className="gap-3">
          {/* Primary Action: Share Visitor Pass */}
          <Button
            onPress={handleShareBarcodeToWhatsApp}
            disabled={sharingImage}
            size="lg"
            className="w-full"
            accessibilityLabel="Share Visitor Pass"
          >
            {sharingImage ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <>
                <Share2 size={18} color={colors.onPrimary} />
                <Text className="text-sm font-bold text-primary-foreground">
                  Share QR Pass (Image)
                </Text>
              </>
            )}
          </Button>

          <Button
            variant="secondary"
            onPress={handleSharePdfDocument}
            disabled={sharingPdf}
            size="sm"
            className="w-full"
            accessibilityLabel="Share Pass Document PDF"
          >
            {sharingPdf ? (
              <ActivityIndicator size="small" color={colors.primaryInk} />
            ) : (
              <>
                <FileText size={16} color={colors.primaryInk} />
                <Text className="text-xs font-bold text-primary-ink">
                  Share Pass Document (PDF)
                </Text>
              </>
            )}
          </Button>

          {/* Secondary Action Row: Copy Code & Toggle QR */}
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              onPress={handleCopyCode}
              className="flex-1 px-2"
            >
              {copied ? (
                <>
                  <Icon as={Check} size={16} className="text-success" />
                  <Text className="text-xs font-bold text-success" numberOfLines={1}>Copied</Text>
                </>
              ) : (
                <>
                  <Icon as={Copy} size={16} className="text-foreground" />
                  <Text className="text-xs font-bold text-foreground" numberOfLines={1}>Copy Code</Text>
                </>
              )}
            </Button>

            <Button
              variant="outline"
              onPress={() => setShowQR(!showQR)}
              className="flex-1 px-2"
            >
              <Icon as={QrCode} size={16} className="text-foreground" />
              <Text className="text-xs font-bold text-foreground" numberOfLines={1}>
                {showQR ? 'Hide QR' : 'View QR'}
              </Text>
            </Button>
          </View>
        </View>

        {/* QR Code Presentation */}
        {showQR && (
          <VisitorQRCode
            code={passCode}
            passId={pass._id || (pass as any).id}
            visitorName={visitorName}
            type={rawType}
            validityText={`Valid for ${visitorName}`}
          />
        )}

        {/* Uploaded Pass Photo */}
        {photoUrl ? (
          <View className="rounded-2xl border border-border/60 bg-card p-3 gap-2 shadow-xs">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-semibold text-foreground">Pass Photo</Text>
              <StatusBadge label={serviceCategory || passTypeMeta.label} variant="info" size="sm" />
            </View>
            <View className="w-full h-48 rounded-xl overflow-hidden bg-muted items-center justify-center">
              <Image
                accessible
                accessibilityLabel={`${visitorName} pass photo`}
                source={{ uri: getImageUrl(photoUrl) }}
                className="w-full h-full"
                resizeMode="cover"
              />
            </View>
          </View>
        ) : null}

        {/* Detailed Attribute Rows */}
        <View className="gap-2 rounded-2xl border border-border bg-card p-4 shadow-xs">
          <DetailRow label="Invitation Type" value={passTypeMeta.label} />
          {serviceCategory ? <DetailRow label="Service Category" value={serviceCategory} /> : null}
          <DetailRow label="Visitor Name" value={visitorName} />
          <DetailRow label="Phone Number" value={phone || 'Not provided'} />
          {displayIdProofNumber ? (
            <DetailRow
              label={idProofType || 'Aadhaar Number'}
              value={displayIdProofNumber}
              copyable={canViewFullAadhaar}
            />
          ) : null}
          {destination ? <DetailRow label="Destination Unit" value={destination} /> : null}
          {arrivalDisplay ? <DetailRow label="Arrival / Vehicle" value={arrivalDisplay} /> : null}
          {!arrivalDisplay && vehicleNo ? <DetailRow label="Vehicle Plate No" value={vehicleNo} /> : null}
          {provider && provider !== serviceCategory ? <DetailRow label="Service / Provider" value={provider} /> : null}
          {guestCount ? <DetailRow label="Total Guests" value={`${guestCount} Guests`} /> : null}
          {notes ? <DetailRow label="Purpose / Instructions" value={notes} /> : null}
          {durationLabel ? <DetailRow label="Pass Expiry Duration" value={durationLabel} /> : null}
          {allowedWeekdays && allowedWeekdays.length > 0 ? (
            <DetailRow label="Allowed Days" value={allowedWeekdays.join(', ')} />
          ) : null}
          {pass.validFrom ? (
            <DetailRow
              label="Valid From"
              value={new Date(pass.validFrom).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
            />
          ) : null}
          {pass.validUntil ? (
            <DetailRow
              label="Valid Until"
              value={new Date(pass.validUntil).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
            />
          ) : null}
        </View>

        <VisitorGateTimeline passId={passIdVal} active={visible} />

        {/* Visitor Face Enrollment (Optional, auto-expires after visit) */}
        {(pass.status === 'ACTIVE' || pass.status === 'PENDING') && passIdVal ? (
          <View className="mt-2 p-3.5 rounded-2xl bg-card border border-border gap-2.5">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Icon as={ScanFace} size={16} className="text-primary me-2" />
                <Text className="text-xs font-bold text-foreground uppercase tracking-wide">
                  Visitor Face Verification
                </Text>
              </View>
              {loadingFaceStatus ? (
                <ActivityIndicator size="small" />
              ) : (
                <StatusBadge
                  label={
                    faceStatus?.enrolled
                      ? i18n.t('pass_face_enrolled', 'Enrolled ({count}/{max})', { count: faceStatus.sampleCount, max: faceStatus.maxSamples })
                      : 'Optional'
                  }
                  variant={faceStatus?.enrolled ? 'success' : 'neutral'}
                  size="sm"
                />
              )}
            </View>
            <Text className="text-[0.6875rem] text-muted-foreground">
              Only matches this specific pass at the gate and automatically deletes after the pass expires.
            </Text>

            {!(faceStatus?.enrolled && (faceStatus.sampleCount || 0) >= (faceStatus.maxSamples || 2)) ? (
              <VisitorPhotoCapture
                photo={facePhoto}
                disabled={enrollingFace || revokingFace}
                onChange={async (picked) => {
                  setFacePhoto(picked);
                  if (!picked) return;
                  setFaceMsg(null);
                  try {
                    const res = await enrollFace(passIdVal, picked);
                    setFacePhoto(null);
                    setFaceMsg(`Visitor face enrolled (${res.sampleCount}/${res.maxSamples}).`);
                  } catch {
                    // Error surfaced via faceError
                  }
                }}
              />
            ) : null}

            {faceStatus?.enrolled ? (
              <Button
                variant="outline"
                size="sm"
                disabled={enrollingFace || revokingFace}
                onPress={async () => {
                  setFaceMsg(null);
                  try {
                    await revokeFace(passIdVal);
                    setFaceMsg('Visitor face data removed.');
                  } catch {
                    // Error surfaced via faceError
                  }
                }}
                className="flex-row items-center justify-center gap-1.5"
              >
                <Icon as={Trash2} size={14} className="text-destructive" />
                <Text className="text-xs font-semibold text-destructive">Remove Visitor Face Data</Text>
              </Button>
            ) : null}

            {faceMsg ? <Text className="text-xs text-success dark:text-success">{faceMsg}</Text> : null}
            {faceError ? <Text className="text-xs text-destructive">{faceError}</Text> : null}
          </View>
        ) : null}

        {/* Action Button: Revoke Pass & Inline Confirmation */}
        {pass.status === 'ACTIVE' || pass.status === 'PENDING' ? (
          revokeConfirm ? (
            <View className="mt-2 gap-3 rounded-2xl border border-danger/20 bg-danger-soft p-4">
              <View className="flex-row items-center gap-2">
                <Icon as={ShieldAlert} size={20} className="text-danger" />
                <Text className="flex-1 text-sm font-bold text-danger">{word('Revoke Visitor Pass?')}</Text>
              </View>
              <Text className="text-xs font-medium text-foreground">
                This will immediately invalidate the entry pass for {visitorName || 'this visitor'}.
              </Text>
              {revokeError ? (
                <Text className="text-xs font-semibold text-danger" accessibilityRole="alert">
                  {revokeError}
                </Text>
              ) : null}
              <View className="flex-row gap-3 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onPress={() => {
                    setRevokeConfirm(false);
                    setRevokeError(null);
                  }}
                  className="flex-1"
                  disabled={revoking}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onPress={handleConfirmRevoke}
                  disabled={revoking}
                  className="flex-1"
                >
                  {revoking ? (
                    <ActivityIndicator size="small" color={colors.onDestructive} />
                  ) : (
                    <Text className="text-sm font-bold text-destructive-foreground" numberOfLines={1}>{word('Revoke Pass')}</Text>
                  )}
                </Button>
              </View>
            </View>
          ) : (
            <Button
              variant="destructive-outline"
              onPress={() => setRevokeConfirm(true)}
              className="mt-2"
            >
              <Icon as={ShieldAlert} size={18} className="text-danger" />
              <Text className="text-sm font-bold text-danger">{word('Revoke Visitor Pass')}</Text>
            </Button>
          )
        ) : null}
      </View>
    </BottomSheet>
  );
};

export default VisitorPassDetailsModal;
