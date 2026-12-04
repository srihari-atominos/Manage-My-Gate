import React from 'react';
import { useTabletLayout } from '@/src/hooks/useTabletLayout';
import { View, ScrollView } from 'react-native';
import { Text } from '../ui/text';
import { Icon } from '../ui/icon';
import { Button } from '../ui/button';
import { StatusBadge } from '../ui/StatusBadge';
import { CheckCircle2, Clock, ShieldCheck, Zap } from 'lucide-react-native';
import { EnterView } from '../../lib/theme/motion';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';
import FeatureIcon from '../ui/FeatureIcon';
import { useTranslation, translateText } from '@/src/utils/i18n';

import { ScreenShell } from '../ui/ScreenShell';

interface FeatureDetailScreenProps {
  title: string;
  categoryName: string;
  sharedSlice: string;
  permission?: string;
  iconName: string;
  iconColor?: string;
  description: string;
  actionButton?: {
    label: string;
    onPress: () => void;
  };
  noticeBadge?: string;
}

export const FeatureDetailScreen: React.FC<FeatureDetailScreenProps> = ({
  title,
  categoryName,
  sharedSlice,
  permission,
  iconName,
  description,
  actionButton,
  noticeBadge,
}) => {
  const { fullWidthStyle } = useTabletLayout();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { gutter } = useResponsive();
  // `iconColor` is kept for API compatibility; feature icons share the brand accent.
  const featureIconColor = colors.primary;

  const translatedTitle = translateText(title);
  const translatedCategory = translateText(categoryName);
  const translatedDesc = translateText(description);
  const badgeLabel = noticeBadge ? translateText(noticeBadge) : t('active_sub_feature', 'Active Sub-Feature');

  return (
    <ScreenShell
      title={translatedTitle}
      subtitle={translatedCategory}
      iconName={iconName as any}
      showBackButton={true}
    >
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 16 }}
      >
        <View className="mx-auto w-full max-w-3xl gap-4 pb-12" style={fullWidthStyle}>
          {/* Main Feature Header Card */}
          <EnterView index={0} className="rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
            <View className="flex-row items-start gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                <FeatureIcon iconName={iconName} color={featureIconColor} size={22} />
              </View>
              <View className="min-w-0 flex-1 gap-1.5">
                <Text className="text-lg font-bold tracking-tight text-foreground">{translatedTitle}</Text>
                <StatusBadge label={badgeLabel} variant="success" />
                <Text className="text-sm font-medium text-muted-foreground">{translatedDesc}</Text>
              </View>
            </View>

            {/* Shared Redux Slice & Domain Info */}
            <View className="mt-4 flex-row flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <View className="min-w-0 shrink flex-row items-center gap-1.5">
                <Icon as={Zap} size={14} className="text-primary" />
                <Text className="shrink text-xs font-medium text-muted-foreground">
                  {t('domain_label', 'Domain')}: <Text className="text-xs font-bold text-foreground">{translatedCategory}</Text>
                </Text>
              </View>
              <View className="rounded-lg bg-muted px-2.5 py-1">
                <Text className="font-mono text-2xs text-muted-foreground">
                  {t('store_label', 'Store')}: {sharedSlice}
                </Text>
              </View>
            </View>
          </EnterView>

          {/* RBAC Permission Banner */}
          {permission ? (
            <EnterView
              index={1}
              className="flex-row items-center justify-between gap-2.5 rounded-xl border border-info/20 bg-info-soft p-3"
            >
              <View className="min-w-0 flex-1 flex-row items-center gap-2">
                <Icon as={ShieldCheck} size={16} className="text-info" />
                <Text className="min-w-0 flex-1 text-xs font-medium text-foreground">
                  {t('required_permission', 'Required Permission')}: <Text className="font-mono text-xs font-bold text-info">{permission}</Text>
                </Text>
              </View>
              <StatusBadge label={t('granted', 'Granted')} variant="info" />
            </EnterView>
          ) : null}

          {/* Real-time Status Metric Overview Cards */}
          <EnterView index={2} className="flex-row gap-3">
            <View className="min-w-0 flex-1 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
              <View className="mb-1.5 flex-row items-center justify-between gap-2">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">{t('status_label', 'Status')}</Text>
                <Icon as={CheckCircle2} size={16} className="text-success" />
              </View>
              <Text className="text-base font-semibold text-foreground">{t('live_synced', 'Live & Synced')}</Text>
              <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">{t('updated_just_now', 'Updated just now')}</Text>
            </View>

            <View className="min-w-0 flex-1 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
              <View className="mb-1.5 flex-row items-center justify-between gap-2">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">{t('activity_label', 'Activity')}</Text>
                <Icon as={Clock} size={16} className="text-info" />
              </View>
              <Text className="text-base font-semibold text-foreground">{t('connected', 'Connected')}</Text>
              <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">{t('realtime_ws', 'Real-time WebSocket')}</Text>
            </View>
          </EnterView>

          {/* Action Console Panel */}
          <EnterView index={3} className="gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
              {t('subfeature_console', 'Sub-Feature Console')}
            </Text>

            <View className="items-center justify-center gap-3 rounded-xl bg-muted p-6">
              <View className="h-11 w-11 items-center justify-center rounded-full bg-primary/10">
                <FeatureIcon iconName={iconName} color={featureIconColor} size={20} />
              </View>
              <Text className="text-center text-base font-semibold text-foreground">
                {translatedTitle} {t('active_view', 'Active View')}
              </Text>
              <Text className="max-w-[280px] text-center text-xs font-medium text-muted-foreground">
                {t('subfeature_ready_desc', 'This view is connected to state and ready for interactive sub-feature operations.')}
              </Text>

              {actionButton ? (
                <Button onPress={actionButton.onPress} className="mt-1">
                  {translateText(actionButton.label)}
                </Button>
              ) : null}
            </View>
          </EnterView>
        </View>
      </ScrollView>
    </ScreenShell>
  );
};

export default FeatureDetailScreen;
