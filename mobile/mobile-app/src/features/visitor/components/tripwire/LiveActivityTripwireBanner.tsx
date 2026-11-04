import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, ActivityIndicator } from 'react-native';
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
      entering={FadeInUp.springify().damping(16)}
      exiting={FadeOutUp.duration(160)}
      className="bg-card border-2 border-primary/40 rounded-3xl p-4 gap-3.5 shadow-xl shadow-black/15 mx-3 my-2"
    >
      {/* Top Bar: Dynamic Island Indicator & Timer */}
      <View className="flex-row items-center justify-between border-b border-border/60 pb-3">
        <View className="flex-row items-center gap-2">
          <View className="size-8 rounded-full bg-primary/15 items-center justify-center">
            <ShieldAlert size={17} className="text-primary" />
          </View>
          <View>
            <View className="flex-row items-center gap-1.5">
              <Text className="text-[12px] font-extrabold tracking-wider text-primary uppercase font-sans">
                {t('gate_tripwire_live', 'Gate Clearance • Live')}
              </Text>
              <View className="size-2 rounded-full bg-emerald-500 animate-pulse" />
            </View>
            <Text variant="muted" className="text-[11px] font-sans">
              {translateText(gateName)} • {guardName}
            </Text>
          </View>
        </View>

        {/* Live Waiting Badge */}
        <View className="flex-row items-center gap-1.5 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/30">
          <Clock size={12} className="text-amber-600 dark:text-amber-400" />
          <Text className="text-[11px] font-bold text-amber-600 dark:text-amber-400 font-sans">
            {formatTimer(elapsedSeconds)}
          </Text>
        </View>
      </View>

      {/* Visitor Specs Card */}
      <View className="flex-row items-center gap-3 bg-secondary/30 p-3 rounded-2xl border border-border/40">
        <View className="size-12 rounded-xl bg-primary/10 items-center justify-center border border-primary/20 shrink-0">
          <CategoryIcon size={24} className="text-primary" />
        </View>

        <View className="flex-1 gap-0.5">
          <Text className="text-[16px] font-bold text-foreground font-sans leading-snug" numberOfLines={1}>
            {visitorName}
          </Text>
          <View className="flex-row items-center gap-2 flex-wrap">
            <StatusBadge label={category} variant="info" />
            {vehicleNumber ? (
              <View className="flex-row items-center gap-1">
                <Car size={13} className="text-muted-foreground" />
                <Text className="text-[12px] font-semibold text-muted-foreground font-sans">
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
          className="flex-1 h-12 rounded-xl flex-row items-center justify-center gap-1.5"
          accessibilityRole="button"
          accessibilityLabel={t('allow_entry', 'Allow Entry')}
        >
          {submittingAction === 'APPROVE' ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Check size={18} color="#fff" />
              <Text className="text-white font-bold text-[13px]">{t('allow', 'Allow')}</Text>
            </>
          )}
        </Button>

        {/* 2. Leave at Gate (Crucial for deliveries!) */}
        <Button
          variant="secondary"
          onPress={() => handleAction('LEAVE_AT_GATE')}
          disabled={Boolean(submittingAction)}
          className="flex-1 h-12 rounded-xl flex-row items-center justify-center gap-1.5 bg-amber-500/15 border border-amber-500/30 active:bg-amber-500/25"
          accessibilityRole="button"
          accessibilityLabel={t('leave_at_gate', 'Leave at Gate')}
        >
          {submittingAction === 'LEAVE_AT_GATE' ? (
            <ActivityIndicator size="small" color="#d97706" />
          ) : (
            <>
              <PackageCheck size={18} className="text-amber-600 dark:text-amber-400" />
              <Text className="text-amber-700 dark:text-amber-300 font-bold text-[13px]">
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
          className="flex-1 h-12 rounded-xl flex-row items-center justify-center gap-1.5"
          accessibilityRole="button"
          accessibilityLabel={t('deny', 'Deny')}
        >
          {submittingAction === 'REJECT' ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <X size={18} color="#fff" />
              <Text className="text-white font-bold text-[13px]">{t('deny', 'Deny')}</Text>
            </>
          )}
        </Button>
      </View>
    </Animated.View>
  );
};

export default LiveActivityTripwireBanner;
