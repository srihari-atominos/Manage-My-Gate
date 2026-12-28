import { Icon } from '@/components/ui/icon';
import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  ShieldAlert,
  PackageCheck,
  Check,
  X,
  Clock,
  Car,
  Bike,
  User,
} from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { GATE_TRIPWIRE_ACTIONS, resolveTripwireAction } from '../../services/gateTripwireService';
import { useTheme, brand } from '@/lib/theme';
import { unlessReducedMotion } from '@/lib/theme/motion';

export interface LiveActivityTripwireBannerProps {
  logId: string;
  visitorName: string;
  category?: 'Delivery' | 'Cab' | 'Guest' | 'Service' | string;
  vehicleNumber?: string;
  gateName?: string;
  guardName?: string;
  waitingSince?: string;
  onResolved?: (action: 'APPROVE' | 'LEAVE_AT_GATE' | 'REJECT') => void;
  onDismiss?: () => void;
}

export const LiveActivityTripwireBanner: React.FC<LiveActivityTripwireBannerProps> = ({
  logId,
  visitorName,
  category = 'Delivery',
  vehicleNumber,
  gateName = 'Main Barrier Gate',
  guardName = 'Guard on Duty',
  waitingSince,
  onResolved,
  onDismiss,
}) => {
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Live Waiting Counter Ticker
  useEffect(() => {
    const startTime = waitingSince ? new Date(waitingSince).getTime() : Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((now - startTime) / 1000));
      setElapsedSeconds(diff);
    }, 1000);

    return () => clearInterval(interval);
  }, [waitingSince]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleAction = async (action: 'APPROVE' | 'LEAVE_AT_GATE' | 'REJECT') => {
    if (submittingAction) return;
    setSubmittingAction(action);

    try {
      if (action === 'APPROVE') {
        await resolveTripwireAction(GATE_TRIPWIRE_ACTIONS.APPROVE, logId);
      } else if (action === 'LEAVE_AT_GATE') {
        await resolveTripwireAction(GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE, logId);
      } else {
        await resolveTripwireAction(GATE_TRIPWIRE_ACTIONS.DENY, logId);
      }
      onResolved?.(action);
    } catch (err) {
      console.warn('[LiveActivityTripwireBanner] Error submitting action:', err);
    } finally {
      setSubmittingAction(null);
    }
  };

  const isDelivery = category.toLowerCase().includes('delivery') || visitorName.toLowerCase().includes('swiggy') || visitorName.toLowerCase().includes('blinkit');
  const CategoryIcon = isDelivery ? Bike : vehicleNumber ? Car : User;

  return (
    <Animated.View
      entering={unlessReducedMotion(FadeInUp.springify().damping(16))}
      exiting={unlessReducedMotion(FadeOutUp.duration(160))}
      className="bg-card border border-primary/30 rounded-3xl p-4 gap-3 shadow-xl mx-3 my-2"
    >
      {/* Top Bar: Dynamic Island Indicator & Timer */}
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1 min-w-0 flex-row items-center gap-3">
          <View className="size-9 rounded-xl bg-primary/10 items-center justify-center shrink-0">
            <Icon as={ShieldAlert} size={17} className="text-primary" />
          </View>
          <View className="flex-1 min-w-0">
            <View className="flex-row items-center gap-2">
              <Text numberOfLines={1} className="shrink text-micro font-bold uppercase tracking-widest text-primary-ink">
                {t('gate_tripwire_live', 'Gate Clearance • Live')}
              </Text>
              <View className="size-2 rounded-full bg-success" />
            </View>
            <Text numberOfLines={2} className="text-2xs font-medium text-muted-foreground">
              {translateText(gateName)} • {guardName}
            </Text>
          </View>
        </View>

        {/* Live Waiting Badge */}
        <View className="flex-row items-center gap-2 bg-warning-soft px-3 py-1 rounded-full shrink-0">
          <Icon as={Clock} size={12} className="text-warning" />
          <Text className="text-2xs font-bold text-warning">
            {formatTimer(elapsedSeconds)}
          </Text>
        </View>
      </View>

      {/* Visitor Specs Card */}
      <View className="flex-row items-center gap-3 bg-muted p-3 rounded-2xl">
        <View className="size-12 rounded-xl bg-primary/10 items-center justify-center shrink-0">
          <Icon as={CategoryIcon as any} size={24} className="text-primary" />
        </View>

        <View className="flex-1 min-w-0 gap-1">
          <Text className="text-base font-bold text-foreground leading-snug" numberOfLines={1}>
            {visitorName}
          </Text>
          <View className="flex-row items-center gap-2 flex-wrap">
            <StatusBadge label={category} variant="info" />
            {vehicleNumber ? (
              <View className="flex-row items-center gap-1">
                <Icon as={Car} size={13} className="text-muted-foreground" />
                <Text className="text-2xs font-semibold text-muted-foreground">
                  {vehicleNumber}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {/* 3-Way Instant Action Button Row */}
      <View className="flex-row items-center gap-2 pt-1">
        {/* 1. Allow Entry */}
        <Button
          variant="success"
          onPress={() => handleAction('APPROVE')}
          disabled={Boolean(submittingAction)}
          className="flex-1 px-2 gap-2"
          accessibilityRole="button"
          accessibilityLabel={t('allow_entry', 'Allow Entry')}
        >
          {submittingAction === 'APPROVE' ? (
            <ActivityIndicator size="small" color={colors.successForeground} />
          ) : (
            <>
              <Check size={18} color={colors.successForeground} />
              <Text className="text-success-foreground font-bold text-xs">{t('allow', 'Allow')}</Text>
            </>
          )}
        </Button>

        {/* 2. Leave at Gate (Crucial for deliveries!) */}
        <Button
          variant="warning"
          onPress={() => handleAction('LEAVE_AT_GATE')}
          disabled={Boolean(submittingAction)}
          className="flex-1 px-2 gap-2"
          accessibilityRole="button"
          accessibilityLabel={t('leave_at_gate', 'Leave at Gate')}
        >
          {submittingAction === 'LEAVE_AT_GATE' ? (
            <ActivityIndicator size="small" color={colors.warning} />
          ) : (
            <>
              <Icon as={PackageCheck} size={18} className="text-warning" />
              <Text className="text-warning font-bold text-xs">
                {t('drop_at_gate', 'At Gate')}
              </Text>
            </>
          )}
        </Button>

        {/* 3. Deny Entry */}
        <Button
          variant="destructive"
          onPress={() => handleAction('REJECT')}
          disabled={Boolean(submittingAction)}
          className="flex-1 px-2 gap-2"
          accessibilityRole="button"
          accessibilityLabel={t('deny', 'Deny')}
        >
          {submittingAction === 'REJECT' ? (
            <ActivityIndicator size="small" color={colors.onDestructive} />
          ) : (
            <>
              <X size={18} color={colors.onDestructive} />
              <Text className="text-destructive-foreground font-bold text-xs">{t('deny', 'Deny')}</Text>
            </>
          )}
        </Button>
      </View>
    </Animated.View>
  );
};

export default LiveActivityTripwireBanner;
