import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, ScrollView, Share, Clipboard, ActivityIndicator, TouchableOpacity, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { VisitorQRCode } from './VisitorQRCode';
import { VisitorPassCode } from './VisitorPassCode';
import { CheckCircle2, Share2, Home, Copy, Check, ChevronLeft, FileText } from 'lucide-react-native';
import { useTheme, EnterView } from '@/lib/theme';
import { useFormContentStyle } from './useFormContentStyle';
import { PassTypeKey } from '../../mocks/visitorMocks';
import { encodeAppBarcode, buildVisitorPassShareMessage } from '@/src/utils/appBarcodeProtocol';
import { shareQrImage } from '@/src/utils/qrPngGenerator';
import { getImageUrl } from '@/src/utils/imageUrl';
import { formatPassDurationLabel, sharePassDocumentPdf } from '../../utils/passDocumentGenerator';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface GeneratedPassData {
  id: string;
  passType: PassTypeKey;
  visitorName: string;
  phone?: string;
  code: string;
  validFrom: string;
  validUntil: string;
  purpose?: string;
  provider?: string;
  category?: string;
  villaLabel?: string;
  arrivalMode?: 'BY_WALK' | 'VEHICLE';
  vehicleNo?: string;
  photoUrl?: string;
  aadhaarMasked?: string;
  guestCount?: number;
  guestList?: Array<{ name: string; phone?: string }>;
  allowedWeekdays?: string[];
  timeWindow?: { startTime: string; endTime: string };
  deliveryInstructions?: string;
  faceEnrolled?: boolean;
  faceEnrollError?: string | null;
}

export interface GeneratedPassViewProps {
  passData: GeneratedPassData;
  onDone: () => void;
  onShare?: () => void;
  onCreateAnother?: () => void;
}

const PASS_TYPE_NAMES: Record<string, string> = {
  GUEST: 'Guest Pass',
  ADMIN_GUEST: 'Guest Pass',
  COMMUNITY_GUEST: 'Guest Pass',
  GROUP: 'Group Visit Pass',
  CAB: 'Cab / Taxi Pre-Approval',
  DELIVERY: 'Delivery Entry Pass',
  SERVICE: 'Staff / Service Pass',
};

export const GeneratedPassView: React.FC<GeneratedPassViewProps> = ({
  passData,
  onDone,
  onShare,
  onCreateAnother,
}) => {
  const [copied, setCopied] = useState(false);
  const [sharingImage, setSharingImage] = useState(false);
  const [sharingPdf, setSharingPdf] = useState(false);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const contentStyle = useFormContentStyle();

  const rawType = (passData.passType || 'GUEST').toUpperCase();
  const barcodePayload = encodeAppBarcode(rawType, passData.code, passData.id, passData.visitorName || 'Guest');
  const durationLabel = formatPassDurationLabel(passData.validFrom, passData.validUntil);
  const arrivalDisplay = passData.arrivalMode === 'BY_WALK'
    ? 'By Walk'
    : passData.vehicleNo
    ? `Vehicle (${passData.vehicleNo})`
    : passData.arrivalMode === 'VEHICLE'
    ? 'Vehicle'
    : '';

  const handleSharePdf = async () => {
    if (sharingPdf) return;
    setSharingPdf(true);
    try {
      await sharePassDocumentPdf({
        passCode: passData.code,
        passTypeLabel: PASS_TYPE_NAMES[passData.passType] || rawType,
        visitorName: passData.visitorName || 'Guest',
        barcodePayload,
        category: passData.category || passData.provider,
        phone: passData.phone,
        villaLabel: passData.villaLabel,
        arrivalMode: passData.arrivalMode,
        vehicleNo: passData.vehicleNo,
        provider: passData.provider,
        validFrom: passData.validFrom,
        validUntil: passData.validUntil,
        allowedWeekdays: passData.allowedWeekdays,
        notes: passData.purpose,
        aadhaarMasked: passData.aadhaarMasked,
        photoUrl: passData.photoUrl,
      });
    } finally {
      setSharingPdf(false);
    }
  };

  const handleSharePass = async () => {
    if (sharingImage) return;
    setSharingImage(true);
    try {
      const shareMessage = buildVisitorPassShareMessage({
        passCode: passData.code,
        visitorName: passData.visitorName || 'Guest',
        passTypeLabel: PASS_TYPE_NAMES[passData.passType] || rawType,
        validUntil: passData.validUntil,
        barcodePayload,
      });

      // Automatically copy pass details to clipboard for convenience
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        try { await navigator.clipboard.writeText(shareMessage); } catch {}
      } else if (Clipboard && typeof Clipboard.setString === 'function') {
        try { Clipboard.setString(shareMessage); } catch {}
      }

      // Generate the scannable QR ticket card (Image 2) and trigger OS system share sheet
      const cardDetails = [
        'NAHOM VISITOR PASS',
        `PASS CODE: ${passData.code}`,
        `VISITOR: ${passData.visitorName || 'GUEST'}`,
        ...(passData.category ? [`CATEGORY: ${passData.category}`] : []),
        ...(passData.villaLabel ? [`VILLA: ${passData.villaLabel}`] : []),
        ...(arrivalDisplay ? [`ARRIVAL: ${arrivalDisplay}`] : []),
        ...(durationLabel ? [`DURATION: ${durationLabel}`] : []),
        `VALID UNTIL: ${passData.validUntil ? new Date(passData.validUntil).toLocaleString() : 'TODAY'}`,
        'PRESENT CODE OR SCAN AT COMMUNITY GATE',
      ];
      const shared = await shareQrImage(
        barcodePayload,
        passData.code,
        `Nahom Visitor Pass - ${passData.code}`,
        cardDetails,
      );

      // Fallback if file sharing not available (e.g. web browser)
      if (!shared) {
        if (typeof navigator !== 'undefined' && (navigator as any).share) {
          try {
            await (navigator as any).share({
              title: `Nahom Visitor Pass (${passData.code})`,
              text: shareMessage,
            });
            return;
          } catch {}
        }
        await Share.share({
          title: `Nahom Visitor Pass (${passData.code})`,
          message: shareMessage,
        });
      }
    } catch (err) {
      console.log('Error sharing visitor pass:', err);
    } finally {
      setSharingImage(false);
    }
  };

  const handleCopyCode = () => {
    setCopied(true);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(passData.code);
    } else if (Clipboard && typeof Clipboard.setString === 'function') {
      Clipboard.setString(passData.code);
    }
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <View className="flex-1 bg-background">
      {/* The pass fills the screen on its own, so it carries its own header:
          without one this page was the only place in the app with no back
          affordance in the top-left, just a button at the foot of a long scroll. */}
      <View
        className="flex-row items-center gap-3 border-b border-border bg-card px-4 pb-3"
        style={{ paddingTop: Math.max(insets.top, 12) }}
      >
        <TouchableOpacity
          onPress={onDone}
          activeOpacity={0.7}
          className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted"
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ChevronLeft size={20} color={colors.foreground} strokeWidth={2.5} />
        </TouchableOpacity>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          className="min-w-0 flex-1 text-xl font-extrabold tracking-tight text-foreground"
        >
          Visitor Pass
        </Text>
      </View>

    <ScrollView {...screenScrollProps}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 gap-4 pb-12"
      contentContainerStyle={contentStyle}
    >
      {/* Success Badge Banner */}
      <EnterView index={0} className="bg-success-soft border border-success/20 p-4 rounded-2xl items-center gap-2">
        <View className="w-12 h-12 rounded-full bg-success/15 items-center justify-center">
          <Icon as={CheckCircle2} size={28} className="text-success" />
        </View>
        <Text className="text-lg font-bold tracking-tight text-foreground text-center">
          Pass Generated Successfully!
        </Text>
        <Text className="text-xs font-medium text-muted-foreground text-center">
          Share this pass or QR code with your visitor for seamless gate entry.
        </Text>
      </EnterView>

      {/* Main Pass Digital Ticket */}
      <EnterView index={1} className="bg-card border border-border rounded-3xl p-4 gap-4 shadow-sm">
        {/* Pass Header with Optional Photo */}
        <View className="flex-row items-center justify-between gap-3">
          {passData.photoUrl ? (
            <Image
              accessible
              accessibilityLabel={`${passData.visitorName} photo`}
              source={{ uri: getImageUrl(passData.photoUrl) }}
              className="h-14 w-14 rounded-2xl bg-muted border border-border shrink-0"
              resizeMode="cover"
            />
          ) : null}
          <View className="flex-1 min-w-0 gap-0.5">
            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
              {PASS_TYPE_NAMES[passData.passType]}
              {passData.category ? ` • ${passData.category}` : ''}
            </Text>
            <Text numberOfLines={2} className="text-xl font-bold tracking-tight text-foreground">
              {passData.visitorName}
            </Text>
            {passData.villaLabel ? (
              <Text numberOfLines={1} className="text-xs font-semibold text-primary-ink">
                {passData.villaLabel}
              </Text>
            ) : null}
          </View>
          <View className="shrink-0">
            <StatusBadge label="ACTIVE" variant="success" dot />
          </View>
        </View>

        <View className="h-px bg-border" />

        {/* QR Code Presentation */}
        <VisitorQRCode
          code={passData.code}
          passId={passData.id}
          visitorName={passData.visitorName}
          type={passData.passType}
          validityText={
            durationLabel
              ? `Valid ${durationLabel} • Until ${new Date(passData.validUntil).toLocaleDateString()}`
              : `Valid on ${new Date(passData.validFrom).toLocaleDateString()} (Full Day)`
          }
        />

        {/* 6-Digit Pass Code */}
        <VisitorPassCode code={passData.code} />
      </EnterView>

        {passData.faceEnrolled ? (
          <View className="flex-row items-center justify-center gap-2 py-2 px-3 rounded-xl bg-success/10 border border-success/20">
            <StatusBadge label="Face Enrolled for Gate Verification" variant="success" size="sm" dot />
          </View>
        ) : passData.faceEnrollError ? (
          <View className="p-3 rounded-xl bg-warning-soft border border-warning/25">
            <Text className="text-xs font-semibold text-warning-ink">
              Pass created, but visitor face was not saved: {passData.faceEnrollError} You can upload the face photo again from Pass Details.
            </Text>
          </View>
        ) : null}

        {/* Pass Details breakdown */}
      {/* Pass Details breakdown */}
      <EnterView index={2} className="gap-4">
        <DetailSection title="Pass Details" iconName="FileText">
          <DetailRow label="Visitor Name" value={passData.visitorName} iconName="User" />
          {passData.category ? (
            <DetailRow label="Category" value={passData.category} iconName="Wrench" />
          ) : null}
          {passData.villaLabel ? (
            <DetailRow label="Villa / Unit" value={passData.villaLabel} iconName="Home" />
          ) : null}
          {passData.phone ? (
            <DetailRow label="Phone Number" value={passData.phone} iconName="Phone" copyable />
          ) : null}
          {passData.aadhaarMasked ? (
            <DetailRow label="Aadhaar Number" value={passData.aadhaarMasked} iconName="ShieldCheck" />
          ) : null}
          {arrivalDisplay ? (
            <DetailRow label="Arrival / Vehicle" value={arrivalDisplay} iconName="Car" />
          ) : null}
          {!passData.category && passData.provider ? (
            <DetailRow label="Provider / Service" value={passData.provider} iconName="Briefcase" />
          ) : null}
          {!arrivalDisplay && passData.vehicleNo ? (
            <DetailRow label="Vehicle Number" value={passData.vehicleNo} iconName="Car" copyable />
          ) : null}
          {durationLabel ? (
            <DetailRow label="Pass Expiry Duration" value={durationLabel} iconName="Clock" />
          ) : null}
          {passData.guestCount ? (
            <DetailRow
              label={passData.passType === 'GROUP' ? 'Total Passes Issued' : 'Total Guests'}
              value={`${passData.guestCount} ${passData.passType === 'GROUP' ? 'Passes' : 'Visitors'}`}
              iconName={passData.passType === 'GROUP' ? 'Ticket' : 'Users'}
            />
          ) : null}
          {passData.purpose ? (
            <DetailRow label="Purpose / Note" value={passData.purpose} iconName="Tag" />
          ) : null}
          {passData.allowedWeekdays ? (
            <DetailRow label="Allowed Days" value={passData.allowedWeekdays.join(', ')} iconName="Calendar" />
          ) : null}
          {passData.timeWindow ? (
            <DetailRow
              label="Daily Time Slot"
              value={`${passData.timeWindow.startTime} - ${passData.timeWindow.endTime}`}
              iconName="Clock"
            />
          ) : null}
          <DetailRow
            label="Valid From"
            value={new Date(passData.validFrom).toLocaleDateString()}
            iconName="Calendar"
          />
          <DetailRow
            label="Valid Until"
            value={new Date(passData.validUntil).toLocaleDateString()}
            iconName="Calendar"
            isLast
          />
        </DetailSection>

        {passData.guestList && passData.guestList.length > 0 ? (
          <DetailSection title="Approved Attendees" iconName="Users">
            {passData.guestList.map((g, idx) => (
              <DetailRow
                key={idx}
                label={`${idx + 1}. ${g.name}`}
                value={g.phone || 'Guest'}
                iconName="User"
                isLast={idx === passData.guestList!.length - 1}
              />
            ))}
          </DetailSection>
        ) : null}
      </EnterView>

      {/* Primary Action Controls */}
      <View className="gap-3 pt-2">
        {/* Universal Pass Share Buttons */}
        <Button
          onPress={handleSharePass}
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
              <Text className="font-bold text-primary-foreground text-base">
                Share QR Pass (Image)
              </Text>
            </>
          )}
        </Button>

        <Button
          variant="secondary"
          onPress={handleSharePdf}
          disabled={sharingPdf}
          size="lg"
          className="w-full"
          accessibilityLabel="Share Pass Document PDF"
        >
          {sharingPdf ? (
            <ActivityIndicator size="small" color={colors.primaryInk} />
          ) : (
            <>
              <FileText size={18} color={colors.primaryInk} />
              <Text className="font-bold text-primary-ink text-base">
                Share Pass Document (PDF)
              </Text>
            </>
          )}
        </Button>

        {onCreateAnother ? (
          <Button variant="outline" size="lg" onPress={onCreateAnother} className="w-full" testID="pass-create-another">
            <Text className="text-base font-semibold text-foreground">Create another</Text>
          </Button>
        ) : null}

        {/* Secondary Action Row: Copy Code & Back to Dashboard */}
        <View className="flex-row gap-3">
          <Button
            variant="outline"
            onPress={handleCopyCode}
            className="flex-1 px-3"
          >
            {copied ? (
              <>
                <Icon as={Check} size={16} className="text-success" />
                <Text className="font-semibold text-success text-xs">Copied</Text>
              </>
            ) : (
              <>
                <Icon as={Copy} size={16} className="text-foreground" />
                <Text className="font-semibold text-foreground text-xs">Copy Code</Text>
              </>
            )}
          </Button>

          <Button
            variant="outline"
            onPress={onDone}
            className="flex-1 px-3"
          >
            <Icon as={Home} size={16} className="text-foreground" />
            <Text numberOfLines={1} className="shrink font-semibold text-foreground text-xs">
              Back to Dashboard
            </Text>
          </Button>
        </View>
      </View>
    </ScrollView>
    </View>
  );
};
