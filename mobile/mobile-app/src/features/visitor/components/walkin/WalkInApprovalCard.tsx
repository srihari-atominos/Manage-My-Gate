import { Icon } from '@/components/ui/icon';
import React from 'react';
import { getImageUrl } from '@/src/utils/imageUrl';
import { View, TouchableOpacity, Image } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { WalkInApprovalItem } from '../../mocks/visitorMocks';
import { ShieldAlert, Clock, Check, X, Car, User, PackageCheck, Camera } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme, brand } from '@/lib/theme';
import { DROP_OFF_LABELS, PASS_TYPE_LABELS } from '../../utils/walkInTypes';

export interface WalkInApprovalCardProps {
  item: WalkInApprovalItem;
  onApprove: (item: WalkInApprovalItem) => void;
  onReject: (item: WalkInApprovalItem) => void;
  onLeaveAtGate?: (item: WalkInApprovalItem) => void;
  onPressDetails: (item: WalkInApprovalItem) => void;
}

export const WalkInApprovalCard: React.FC<WalkInApprovalCardProps> = ({
  item,
  onApprove,
  onReject,
  onLeaveAtGate,
  onPressDetails,
}) => {
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();
  const { walkIn } = item;
  const details = [
    walkIn?.provider,
    walkIn?.dropOff && DROP_OFF_LABELS[walkIn.dropOff],
    walkIn?.agencyName,
    walkIn?.peopleCount && t('gate_n_people', '{count} people', { count: walkIn.peopleCount }),
  ]
    .filter(Boolean)
    .map((text) => translateText(String(text)))
    .join(' • ');
  return (
    <View className="bg-card border border-border rounded-2xl p-4 gap-3 shadow-xs">
      {/* Clickable Header Banner & Visitor Info */}
      <TouchableOpacity
        onPress={() => onPressDetails(item)}
        activeOpacity={0.8}
        accessibilityRole="button"
        className="gap-3"
      >
        {/* Header Banner */}
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-1 min-w-0 flex-row items-center gap-3">
            <View className="w-9 h-9 rounded-xl bg-warning-soft items-center justify-center shrink-0">
              <Icon as={ShieldAlert} size={16} className="text-warning" />
            </View>
            <View className="flex-1 min-w-0">
              <Text numberOfLines={1} className="text-micro font-bold uppercase tracking-widest text-warning">
                {t('gate_walkin_request', 'Gate Walk-In Request')}
              </Text>
              <Text numberOfLines={2} className="text-2xs font-medium text-muted-foreground">
                {translateText(item.gateName)}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-2 bg-warning-soft px-3 py-1 rounded-full shrink-0">
            <Icon as={Clock} size={12} className="text-warning" />
            <Text className="text-2xs font-bold text-warning">
              {t('waiting', 'Waiting')} {item.waitingDurationMinutes}{t('mins_unit', 'm')}
            </Text>
          </View>
        </View>

        <View className="h-px bg-border" />

        {/* Visitor Info */}
        <View className="flex-row items-center gap-3">
          {item.photoUrl ? (
            <View className="relative">
              <Image
                accessible accessibilityLabel="Visitor photo"
                source={{ uri: getImageUrl(item.photoUrl) }}
                className="w-14 h-14 rounded-xl bg-muted"
                resizeMode="cover"
              />
              <View className="absolute -bottom-1 -end-1 w-5 h-5 rounded-full bg-primary items-center justify-center border-2 border-card">
                <Camera size={10} color={colors.onPrimary} />
              </View>
            </View>
          ) : (
            <View className="w-14 h-14 rounded-xl bg-primary/10 items-center justify-center">
              <Icon as={User} size={24} className="text-primary" />
            </View>
          )}

          <View className="flex-1 min-w-0 gap-0.5">
            <Text numberOfLines={1} className="text-lg font-bold tracking-tight text-foreground">
              {item.visitorName}
            </Text>
            <Text numberOfLines={2} className="text-xs font-medium text-muted-foreground">
              {[item.phone, translateText(item.purpose)].filter(Boolean).join(' • ')}
            </Text>
            {details ? (
              <Text numberOfLines={2} className="text-xs font-semibold text-foreground">{details}</Text>
            ) : null}
            {item.vehicleNo ? (
              <View className="flex-row items-center gap-1 mt-0.5">
                <Icon as={Car} size={14} className="text-muted-foreground" />
                <Text className="text-xs font-semibold text-foreground">
                  {item.vehicleNo}
                </Text>
              </View>
            ) : null}
          </View>

          <StatusBadge label={item.walkIn ? PASS_TYPE_LABELS[item.passType] : item.passType} variant="info" />
        </View>
      </TouchableOpacity>

      {/* Quick Action Buttons */}
      <View className="flex-row items-center gap-2 pt-1">
        <Button
          variant="destructive"
          onPress={() => onReject(item)}
          className="flex-1 px-2 gap-1"
        >
          <X size={18} color={colors.onDestructive} />
          <Text>{t('deny', 'Deny')}</Text>
        </Button>

        {onLeaveAtGate ? (
          <Button
            variant="warning"
            onPress={() => onLeaveAtGate(item)}
            className="flex-1 px-2 gap-1"
          >
            <Icon as={PackageCheck} size={18} className="text-warning" />
            <Text>{t('at_gate', 'At Gate')}</Text>
          </Button>
        ) : null}

        <Button
          variant="success"
          onPress={() => onApprove(item)}
          className="flex-1 px-2 gap-1"
        >
          <Check size={18} color={colors.successForeground} />
          <Text>{t('approve', 'Approve')}</Text>
        </Button>
      </View>
    </View>
  );
};

export default WalkInApprovalCard;
