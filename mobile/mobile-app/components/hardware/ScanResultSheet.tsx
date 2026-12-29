import React from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { Avatar } from '@/components/common/Avatar';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import Animated from 'react-native-reanimated';
import { enter } from '@/lib/theme/motion';
import { useTranslation } from '@/src/utils/i18n';
import { CircleCheck, CircleX, CircleAlert, DoorOpen, RefreshCw, Clock } from 'lucide-react-native';

export interface ScanResultData {
  success: boolean;
  status?: 'VERIFIED' | 'REJECTED' | 'EXPIRED' | 'PENDING' | 'REVOKED';
  title?: string;
  message?: string;
  visitorName?: string;
  visitorPhoto?: string;
  visitorPhone?: string;
  passType?: string;
  unitOrVilla?: string;
  validityWindow?: string;
  bookingReference?: string;
  hostName?: string;
  entryTime?: string;
  amenityName?: string;
  metadata?: Record<string, string>;
  /** Overrides the status badge text (e.g. "BALANCE DUE" for a PENDING result). */
  statusLabel?: string;
  /** Extra rows shown under Pass Details. */
  details?: { label: string; value: string }[];
}

export interface ScanResultSheetProps {
  visible: boolean;
  onClose: () => void;
  result: ScanResultData | null;
  loading?: boolean;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
  /** Keeps the primary action visible but not pressable (e.g. Check In while the staff member is already inside). */
  primaryActionDisabled?: boolean;
  onSecondaryAction?: () => void;
  secondaryActionLabel?: string;
  /** Optional second action shown under the primary one (e.g. group-pass check-out next to check-in). */
  onExtraAction?: () => void;
  extraActionLabel?: string;
  extraActionDisabled?: boolean;
}

export const ScanResultSheet: React.FC<ScanResultSheetProps> = ({
  visible,
  onClose,
  result,
  loading = false,
  onPrimaryAction,
  primaryActionLabel = 'Confirm Entry',
  primaryActionDisabled = false,
  onSecondaryAction,
  secondaryActionLabel = 'Scan Next Pass',
  onExtraAction,
  extraActionLabel,
  extraActionDisabled = false,
}) => {
  const { t } = useTranslation();
  if (!result) return null;

  const isSuccess = result.success && result.status !== 'REJECTED' && result.status !== 'REVOKED' && result.status !== 'EXPIRED';
  const isExpired = result.status === 'EXPIRED';
  const requiresServerDecision = result.status === 'PENDING';

  let statusVariant: StatusVariant = 'danger';
  let statusLabel = result.statusLabel || 'ACCESS REJECTED';

  if (isSuccess) {
    statusVariant = 'success';
    statusLabel = result.statusLabel || 'VERIFIED ACCESS';
  } else if (requiresServerDecision) {
    statusVariant = 'warning';
    statusLabel = result.statusLabel || 'READY FOR ENTRY';
  } else if (isExpired) {
    statusVariant = 'neutral';
    statusLabel = 'PASS EXPIRED';
  }

  const fallbackInitial = (result.visitorName || result.hostName || 'V')[0]?.toUpperCase();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={result.title || (isSuccess ? 'Pass Verification Verified' : 'Pass Verification Refused')}
    >
      <View className="gap-4 pb-2">
        {/* Verification Status Header Banner */}
        <View className="items-center justify-center pt-2 pb-1 gap-2">
          <Animated.View
            entering={enter.pop()}
            className={`h-20 w-20 items-center justify-center rounded-full ${
              isSuccess
                ? 'bg-success-soft'
                : requiresServerDecision
                ? 'bg-warning-soft'
                : isExpired
                ? 'bg-muted'
                : 'bg-danger-soft'
            }`}
          >
            <Icon
              as={isSuccess ? CircleCheck : requiresServerDecision ? CircleAlert : isExpired ? Clock : CircleX}
              size={32}
              className={
                isSuccess
                  ? 'text-success'
                  : requiresServerDecision
                  ? 'text-warning'
                  : isExpired
                  ? 'text-muted-foreground'
                  : 'text-danger'
              }
            />
          </Animated.View>

          <StatusBadge label={statusLabel} variant={statusVariant} dot={isSuccess} size="md" />

          {Boolean(result.message) && (
            <Text
              className={`mt-0.5 px-4 text-center text-xs font-medium ${
                isSuccess || requiresServerDecision ? 'text-muted-foreground' : 'text-danger'
              }`}
            >
              {result.message}
            </Text>
          )}
        </View>

        {/* Passholder Summary Card */}
        <View className="flex-row items-center gap-3 rounded-3xl bg-muted p-4">
          <Avatar
            source={result.visitorPhoto ? { uri: result.visitorPhoto } : null}
            fallback={fallbackInitial}
            size="lg"
            className="shrink-0 bg-card"
          />

          <View className="min-w-0 flex-1">
            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
              {result.visitorName || 'Pass Holder'}
            </Text>
            {Boolean(result.visitorPhone) && (
              <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                {result.visitorPhone}
              </Text>
            )}
            <View className="mt-1 flex-row flex-wrap items-center gap-2">
              <StatusBadge
                label={result.passType || 'Standard Pass'}
                variant={isSuccess ? 'info' : 'neutral'}
                size="sm"
              />
              {Boolean(result.unitOrVilla) && (
                <Text className="text-xs font-semibold text-primary-ink">
                  {t('gate_unit_line', 'Unit: {unit}', { unit: result.unitOrVilla })}
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Detailed Metadata Section */}
        <DetailSection title="Pass Details" iconName="ShieldCheck" defaultExpanded={true}>
          {Boolean(result.amenityName) && (
            <DetailRow label="Facility / Venue" value={result.amenityName!} iconName="Building" />
          )}
          {Boolean(result.hostName) && (
            <DetailRow label="Host / Resident" value={result.hostName!} iconName="User" />
          )}
          {Boolean(result.validityWindow) && (
            <DetailRow label="Validity Window" value={result.validityWindow!} iconName="Clock" />
          )}
          {(result.details || []).map((row) => (
            <DetailRow key={row.label} label={row.label} value={row.value} />
          ))}
          {Boolean(result.bookingReference) && (
            <DetailRow
              label="Pass Code Ref"
              value={result.bookingReference!}
              iconName="QrCode"
              copyable={true}
              isLast={true}
            />
          )}
        </DetailSection>

        {/* Action Button Row */}
        <View className="gap-3 pt-1">
          {(isSuccess || requiresServerDecision) && onPrimaryAction ? (
            <Button
              onPress={onPrimaryAction}
              disabled={loading || primaryActionDisabled}
              variant="success"
              leftIcon={DoorOpen}
              className="w-full"
              accessibilityRole="button"
              accessibilityLabel={primaryActionLabel}
            >
              {loading ? 'Processing...' : primaryActionLabel}
            </Button>
          ) : null}

          {onExtraAction && extraActionLabel ? (
            <Button
              variant="outline"
              onPress={onExtraAction}
              disabled={loading || extraActionDisabled}
              className="w-full"
              accessibilityRole="button"
              accessibilityLabel={extraActionLabel}
            >
              {extraActionLabel}
            </Button>
          ) : null}

          <Button
            variant="outline"
            onPress={onSecondaryAction || onClose}
            disabled={loading}
            leftIcon={RefreshCw}
            className="w-full"
            accessibilityRole="button"
            accessibilityLabel={secondaryActionLabel}
          >
            {secondaryActionLabel}
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
};

export default ScanResultSheet;
