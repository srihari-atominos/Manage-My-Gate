import { Icon } from '@/components/ui/icon';
import { VisitorGateTimeline } from '../shared/VisitorGateTimeline';
import React, { useState } from 'react';
import { View, ScrollView, ActivityIndicator, Share, Linking, Platform, Clipboard, Alert } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePassWording } from '@/src/features/visitor/utils/passWording';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { VisitorPassCode } from '../shared/VisitorPassCode';
import { VisitorQRCode } from '../shared/VisitorQRCode';
import { ExtendedVisitorPass } from '../../mocks/visitorMocks';
import { useVisitorPass } from '../../hooks/useVisitorPass';
import { useTranslation } from '@/src/utils/i18n';
import { X, ShieldAlert, Share2, QrCode, MessageCircle, Copy, Check } from 'lucide-react-native';
import { encodeAppBarcode, buildVisitorPassShareMessage } from '@/src/utils/appBarcodeProtocol';
import { shareQrImage } from '@/src/utils/qrPngGenerator';

import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { checkIsAdmin } from '@/src/utils/rbac';
import { formatAadhaarDisplay } from '@/src/utils/aadhaar';

export interface VisitorLogDetailsModalProps {
  visible: boolean;
  pass: ExtendedVisitorPass | null;
  onClose: () => void;
  onRevokeSuccess?: () => void;
}

export const VisitorLogDetailsModal: React.FC<VisitorLogDetailsModalProps> = ({
  visible,
  pass,
  onClose,
  onRevokeSuccess,
}) => {
  const word = usePassWording();
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false);
  const [submittingRevoke, setSubmittingRevoke] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [sharingImage, setSharingImage] = useState(false);
  const [copied, setCopied] = useState(false);
  const { t } = useTranslation();
  const { user } = useAuth();
  const canViewFullAadhaar = checkIsAdmin(user);

  const { revokePass, actionStatus } = useVisitorPass();

  if (!pass) return null;

  const rawPass = pass.rawPass || {};
  const visitorDetails = rawPass.visitorDetails || (pass as any).visitorDetails || {};
  const visitorName = pass.visitorName || visitorDetails.name || 'Guest';
  const phone = pass.phone || visitorDetails.phone || '';
  const passType = pass.passType || 'GUEST';
  const shortKey =
    pass.code ||
    rawPass.shortKey ||
    rawPass.code ||
    (typeof pass._id === 'string' && pass._id.length >= 6 ? pass._id.slice(-6).toUpperCase() : '849201');

  const canRevoke = pass.status === 'PENDING' || pass.status === 'ACTIVE';

  const statusVariant =
    pass.status === 'ACTIVE'
      ? 'success'
      : pass.status === 'PENDING'
      ? 'warning'
      : pass.status === 'REVOKED'
      ? 'danger'
      : 'neutral';

  const usageText = rawPass.usageLimit
    ? `${rawPass.usageLimit.currentUses || 0} / ${rawPass.usageLimit.maxUses || 1} Uses`
    : null;

  const handleCopyCode = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareBarcodeToWhatsApp = async () => {
    if (!shortKey || sharingImage) return;
    setSharingImage(true);
    try {
      const text = buildPassText();
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        try { await navigator.clipboard.writeText(text); } catch {}
      } else if (Clipboard && typeof Clipboard.setString === 'function') {
        try { Clipboard.setString(text); } catch {}
      }

      const targetCode = String(shortKey);
      const barcodePayload = encodeAppBarcode(passType, targetCode, pass._id || rawPass._id, visitorName);
      const shared = await shareQrImage(
        barcodePayload,
        targetCode,
        `Nahom Pass - ${targetCode}`,
        [
          'NAHOM VISITOR PASS',
          `PASS CODE: ${targetCode}`,
          `VISITOR: ${visitorName}`,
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

  const buildPassText = () => {
    const targetCode = String(shortKey);
    const barcodePayload = encodeAppBarcode(passType, targetCode, pass._id || rawPass._id, visitorName);
    const destination = (pass as any).unit || (pass as any).villaNumber || (pass as any).destinationUnit;

    return buildVisitorPassShareMessage({
      passCode: targetCode,
      visitorName,
      passTypeLabel: passType,
      validUntil: pass.validUntil,
      destination,
      barcodePayload,
    });
  };

  const handleSendWhatsAppMessage = async () => {
    if (!shortKey) return;
    const text = buildPassText();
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
          title: `Nahom Visitor Pass (${shortKey})`,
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
    if (!shortKey) return;
    const text = buildPassText();

    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({
            title: `Nahom Visitor Pass (${shortKey})`,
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
        title: `Nahom Visitor Pass (${shortKey})`,
        message: text,
      });
    } catch (err) {
      console.log('Error sharing pass', err);
    }
  };

  const handleConfirmRevoke = async () => {
    if (submittingRevoke || actionStatus === 'loading') return;
    setSubmittingRevoke(true);
    setRevokeError(null);

    const targetId = pass._id || (pass as any).id || rawPass._id;
    try {
      await revokePass(targetId);
      setRevokeConfirmOpen(false);
      onRevokeSuccess?.();
      onClose();
    } catch (err: any) {
      setRevokeError(word(err.message || 'Failed to revoke visitor pass'));
    } finally {
      setSubmittingRevoke(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('visitor_pass_details', 'Visitor Pass Details')}>
      <View className="gap-4 pb-6">
            {/* Status Header */}
            <View className="flex-row items-center justify-between bg-card border border-border p-4 rounded-2xl shadow-xs">
              <View className="gap-1">
                <StatusBadge label={word(pass.status)} variant={statusVariant} dot />
                <View className="mt-0.5">
                  <StatusBadge label={passType} variant="info" />
                </View>
              </View>
              {shortKey ? <VisitorPassCode code={shortKey} /> : null}
            </View>

            <VisitorGateTimeline passId={(pass as any)._id || (pass as any).id} active={visible} />

            {/* Share Pass & QR Code Action Controls */}
            <View className="gap-3">
              {/* Primary Action: Share Visitor Pass */}
              <Button
                onPress={handleShareBarcodeToWhatsApp}
                disabled={sharingImage}
                className="w-full h-12 rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center gap-3 shadow-sm"
                accessibilityLabel="Share Visitor Pass"
              >
                {sharingImage ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Share2 size={18} color="#FFFFFF" />
                    <Text className="font-bold text-primary-foreground text-sm">
                      Share Visitor Pass
                    </Text>
                  </>
                )}
              </Button>

              {/* Secondary Action Row: Copy Code & Toggle QR */}
              <View className="flex-row flex-wrap gap-2">
                <Button
                  variant="outline"
                  onPress={handleCopyCode}
                  className="flex-1 min-w-[7.5rem] h-10 px-2 rounded-xl border-border bg-card active:bg-muted flex-row items-center justify-center gap-1"
                >
                  {copied ? (
                    <>
                      <Icon as={Check} size={15} className="text-success" />
                      <Text className="font-bold text-success text-xs">Copied</Text>
                    </>
                  ) : (
                    <>
                      <Icon as={Copy} size={15} className="text-foreground shrink-0" />
                      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} className="font-bold text-foreground text-xs">Copy Code</Text>
                    </>
                  )}
                </Button>

                <Button
                  variant="outline"
                  onPress={() => setShowQR(!showQR)}
                  className="flex-1 h-10 px-4 rounded-xl border-border bg-card active:bg-muted flex-row items-center justify-center gap-2"
                >
                  <Icon as={QrCode} size={15} className="text-foreground shrink-0" />
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} className="font-bold text-foreground text-xs">
                    {showQR ? 'Hide QR' : 'View QR'}
                  </Text>
                </Button>
              </View>
            </View>

            {/* QR Code Presentation */}
            {showQR && (
              <VisitorQRCode
                code={shortKey || '849201'}
                validityText={`Valid for ${visitorName}`}
              />
            )}

            {/* Error Banner */}
            {revokeError && (
              <View className="p-3 bg-destructive/10 border border-destructive/20 rounded-xl flex-row items-center gap-2">
                <Icon as={ShieldAlert} size={16} className="text-destructive" />
                <Text className="text-xs text-destructive flex-1 font-medium">{revokeError}</Text>
              </View>
            )}

            {/* Primary Visitor Info */}
            <DetailSection title={t('visitor_details', 'Visitor Details')} iconName="User">
              <DetailRow label={t('visitor_event', 'Visitor / Event')} value={visitorName} iconName="User" />
              <DetailRow
                label={t('phone_number', 'Phone Number')}
                value={phone || 'Not Provided'}
                iconName="Phone"
                copyable={Boolean(phone)}
              />
              {pass.purpose ? (
                <DetailRow label={t('purpose_of_visit', 'Purpose of Visit')} value={pass.purpose} iconName="Tag" />
              ) : null}
              {rawPass.visitorDetails?.idProofType ? (
                <DetailRow
                  label="ID Proof Type"
                  value={rawPass.visitorDetails.idProofType}
                  iconName="ShieldCheck"
                />
              ) : null}
              {rawPass.visitorDetails?.idProofNumber ? (
                <DetailRow
                  label="ID Proof Number"
                  value={formatAadhaarDisplay(rawPass.visitorDetails.idProofNumber, { canViewFull: canViewFullAadhaar })}
                  iconName="FileText"
                  copyable={canViewFullAadhaar}
                  isLast={!pass.vehicleNo && !pass.provider}
                />
              ) : null}
            </DetailSection>

            {/* Group Pass Guest Details (Only if named guests exist) */}
            {passType === 'GROUP' && Array.isArray(pass.guestList) && pass.guestList.length > 0 && (
              <DetailSection title="Group Guest List" iconName="Users">
                <DetailRow
                  label="Total Named Guests"
                  value={`${pass.guestList.length} Guests`}
                  iconName="Users"
                />
                <View className="p-3 bg-muted/30 rounded-xl gap-2 mt-1">
                  {pass.guestList.map((guest, idx) => (
                    <View
                      key={idx}
                      className="flex-row items-center justify-between py-1 border-b border-border last:border-b-0"
                    >
                      <Text className="text-xs font-medium text-foreground">
                        {idx + 1}. {guest.name}
                      </Text>
                      {guest.phone ? (
                        <Text className="text-xs text-muted-foreground">{guest.phone}</Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              </DetailSection>
            )}

            {/* Cab Pass Details */}
            {passType === 'CAB' && (
              <DetailSection title="Cab & Driver Details" iconName="Car">
                {pass.provider ? (
                  <DetailRow label="Cab Provider" value={pass.provider} iconName="Car" />
                ) : null}
                {pass.vehicleNo ? (
                  <DetailRow
                    label="Vehicle Plate No"
                    value={pass.vehicleNo}
                    iconName="FileText"
                    copyable
                  />
                ) : null}
                {rawPass.vehicleDetails?.vehicleType ? (
                  <DetailRow
                    label="Vehicle Type"
                    value={rawPass.vehicleDetails.vehicleType}
                    iconName="Car"
                    isLast
                  />
                ) : null}
              </DetailSection>
            )}

            {/* Delivery Pass Details */}
            {passType === 'DELIVERY' && (
              <DetailSection title="Delivery Details" iconName="Package">
                {pass.provider ? (
                  <DetailRow label="Delivery Partner" value={pass.provider} iconName="Package" />
                ) : null}
                {pass.orderId ? (
                  <DetailRow label="Order ID" value={pass.orderId} iconName="Tag" copyable />
                ) : null}
                {pass.packageCount ? (
                  <DetailRow
                    label="Package Count"
                    value={`${pass.packageCount} Package(s)`}
                    iconName="Box"
                  />
                ) : null}
                {pass.deliveryAction ? (
                  <DetailRow label="Delivery Action" value={pass.deliveryAction} iconName="Truck" />
                ) : null}
                {pass.deliveryInstructions ? (
                  <DetailRow
                    label="Instructions"
                    value={pass.deliveryInstructions}
                    iconName="FileText"
                    isLast
                  />
                ) : null}
              </DetailSection>
            )}

            {/* Service Pass Details */}
            {passType === 'SERVICE' && (
              <DetailSection title="Service & Schedule Details" iconName="Wrench">
                {pass.provider ? (
                  <DetailRow label="Service Category" value={pass.provider} iconName="Wrench" />
                ) : null}
                {pass.serviceNotes ? (
                  <DetailRow label="Service Notes" value={pass.serviceNotes} iconName="FileText" />
                ) : null}
                {Array.isArray(pass.allowedWeekdays) && pass.allowedWeekdays.length > 0 ? (
                  <DetailRow
                    label="Allowed Days"
                    value={pass.allowedWeekdays.join(', ')}
                    iconName="Calendar"
                  />
                ) : null}
                {pass.timeWindow ? (
                  <DetailRow
                    label="Daily Time Window"
                    value={`${pass.timeWindow.startTime} - ${pass.timeWindow.endTime}`}
                    iconName="Clock"
                    isLast
                  />
                ) : null}
              </DetailSection>
            )}

            {/* Validity & Usage Limits */}
            <DetailSection title="Pass Validity & Rules" iconName="Clock">
              <DetailRow
                label="Valid From"
                value={pass.validFrom ? new Date(pass.validFrom).toLocaleString() : 'Immediate'}
                iconName="Calendar"
              />
              <DetailRow
                label="Valid Until"
                value={pass.validUntil ? new Date(pass.validUntil).toLocaleString() : 'End of Day'}
                iconName="Calendar"
              />
              {usageText ? (
                <DetailRow label="Usage Counter" value={usageText} iconName="Repeat" isLast />
              ) : null}
            </DetailSection>

            {/* Revoke Action Button */}
            {/* Revoke Action Button & Inline Confirmation */}
            {canRevoke && (
              <View className="pt-2 border-t border-border mt-2">
                {revokeConfirmOpen ? (
                  <View className="p-4 bg-destructive/10 border border-destructive/30 rounded-2xl gap-3">
                    <View className="flex-row items-center gap-2">
                      <Icon as={ShieldAlert} size={20} className="text-destructive" />
                      <Text className="text-sm font-bold text-destructive">{word('Revoke Visitor Pass?')}</Text>
                    </View>
                    <Text className="text-xs text-muted-foreground">
                      This will immediately invalidate the entry pass for {visitorName || 'this visitor'}.
                    </Text>
                    <View className="flex-row gap-2 pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onPress={() => setRevokeConfirmOpen(false)}
                        className="flex-1 h-11 rounded-xl"
                        disabled={submittingRevoke}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onPress={handleConfirmRevoke}
                        disabled={submittingRevoke || actionStatus === 'loading'}
                        className="flex-1 h-11 rounded-xl flex-row items-center justify-center"
                      >
                        {submittingRevoke ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Text className="text-sm font-bold text-destructive-foreground" numberOfLines={1}>{word('Confirm Revoke')}</Text>
                        )}
                      </Button>
                    </View>
                  </View>
                ) : (
                  <Button
                    variant="destructive"
                    disabled={submittingRevoke || actionStatus === 'loading'}
                    onPress={() => setRevokeConfirmOpen(true)}
                    className="h-12 rounded-xl flex-row items-center justify-center gap-2"
                  >
                    <X size={18} color="#fff" />
                    <Text className="font-bold text-destructive-foreground text-base">
                      {word('Revoke Pass')}
                    </Text>
                  </Button>
                )}
              </View>
            )}
          </View>
      </BottomSheet>
  );
};

export default VisitorLogDetailsModal;
