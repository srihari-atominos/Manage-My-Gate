import React from 'react';
import { View, TouchableOpacity, Image, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { WalkInApprovalItem } from '../../mocks/visitorMocks';
import { ShieldAlert, Clock, Check, X, Car, User, PackageCheck, Camera } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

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
  const { width } = useWindowDimensions();
  const isWide = width >= 600;
  const avatarSizeClass = isWide ? 'w-16 h-16' : 'w-12 h-12';
  return (
    <View className="bg-card border border-amber-500/30 rounded-2xl p-4 gap-3 shadow-sm shadow-black/5">
      {/* Clickable Header Banner & Visitor Info */}
      <TouchableOpacity
        onPress={() => onPressDetails(item)}
        activeOpacity={0.8}
        className="gap-3"
      >
        {/* Header Banner */}
        <View className="flex-row flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
          <View className="flex-1 min-w-0 flex-row items-center gap-2">
            <View className="w-8 h-8 rounded-full bg-amber-500/15 items-center justify-center shrink-0">
              <ShieldAlert size={16} className="text-amber-600" />
            </View>
            <View className="flex-1 min-w-0">
              <Text numberOfLines={1} className="text-[11px] font-bold font-sans text-amber-600 uppercase tracking-wider">
                {t('gate_walkin_request', 'Gate Walk-In Request')}
              </Text>
              <Text numberOfLines={1} variant="muted" className="text-[12px] font-sans">
                {translateText(item.gateName)}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-1.5 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20 shrink-0">
            <Clock size={12} className="text-amber-600 shrink-0" />
            <Text numberOfLines={1} className="text-[11px] font-bold font-sans text-amber-600">
              {t('waiting', 'Waiting')} {item.waitingDurationMinutes}{t('mins_unit', 'm')}
            </Text>
          </View>
        </View>

        {/* Visitor Info */}
        <View className="flex-row items-center gap-3">
          {item.photoUrl ? (
            <View className="relative">
              <Image
                source={{ uri: item.photoUrl }}
                className={`${avatarSizeClass} rounded-xl bg-muted border border-border`}
                resizeMode="cover"
              />
              <View className="absolute -bottom-1 -end-1 w-4 h-4 rounded-full bg-primary items-center justify-center border border-card">
                <Camera size={9} color="#ffffff" />
              </View>
            </View>
          ) : (
            <View className={`${avatarSizeClass} rounded-xl bg-primary/10 items-center justify-center border border-primary/10`}>
              <User size={22} className="text-primary" />
            </View>
          )}

          <View className="flex-1 gap-1">
            <Text className="text-[16px] font-bold font-sans text-foreground">
              {item.visitorName}
            </Text>
            <Text variant="muted" className="text-[13px] font-sans">
              {item.phone} • {translateText(item.purpose)}
            </Text>
            {item.vehicleNo ? (
              <View className="flex-row items-center gap-1 mt-0.5">
                <Car size={14} className="text-muted-foreground" />
                <Text className="text-[12px] font-medium font-sans text-foreground">
                  {item.vehicleNo}
                </Text>
              </View>
            ) : null}
          </View>

          <StatusBadge label={item.passType} variant="info" />
        </View>
      </TouchableOpacity>

      {/* Quick Action Buttons */}
      <View className="flex-row flex-wrap items-center gap-2 pt-2">
        <Button
          variant="destructive"
          onPress={() => onReject(item)}
          className="flex-1 min-w-[92px] min-h-11 h-auto py-2 px-2 rounded-xl flex-row items-center justify-center gap-1"
        >
          <X size={16} color="#fff" className="shrink-0" />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{t('deny', 'Deny')}</Text>
        </Button>

        {onLeaveAtGate ? (
          <Button
            variant="secondary"
            onPress={() => onLeaveAtGate(item)}
            className="flex-1 min-w-[92px] min-h-11 h-auto py-2 px-2 rounded-xl flex-row items-center justify-center gap-1 bg-amber-500/15 border border-amber-500/30 active:bg-amber-500/25"
          >
            <PackageCheck size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} className="text-amber-700 dark:text-amber-300 font-bold text-[13px]">{t('at_gate', 'At Gate')}</Text>
          </Button>
        ) : null}

        <Button
          variant="success"
          onPress={() => onApprove(item)}
          className="flex-1 min-w-[92px] min-h-11 h-auto py-2 px-2 rounded-xl flex-row items-center justify-center gap-1"
        >
          <Check size={16} color="#fff" className="shrink-0" />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{t('approve', 'Approve')}</Text>
        </Button>
      </View>
    </View>
  );
};

export default WalkInApprovalCard;
