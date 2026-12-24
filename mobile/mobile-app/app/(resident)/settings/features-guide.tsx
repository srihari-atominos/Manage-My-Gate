import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { ChevronDown } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { FeatureIcon } from '@/components/ui/FeatureIcon';
import { EnterView, PressableScale, unlessReducedMotion } from '@/lib/theme/motion';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { FEATURE_GUIDE_TEXT } from '@/src/features/settings/featureGuideText';
import { useTranslation } from '@/src/utils/i18n';
import { ALL_AVAILABLE_FEATURES, type AppFeatureItem } from '@/src/features/dashboard/dashboardCatalog';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

// Plain-language explanation of each area of the app, shown above its features.
const AREA_GUIDE: Record<string, string> = {
  visitor_management:
    'Invite guests, deliveries, cabs and service staff with a digital pass. The gate checks the pass (QR or face) and you get notified when they arrive.',
  amenities_facilities:
    'See the clubhouse, gym, courts and other facilities, check free time slots and book them. Admins manage facilities, bookings and maintenance closures.',
  complaints_helpdesk:
    'Report a problem in your home or the community, follow its progress and confirm when the work is done.',
  financial_billing:
    'See your maintenance bills, pay online or upload a payment receipt, and view your payment history. Admins track collections and expenses.',
  digital_wallet:
    'Keep money in your community wallet for quick payments and see every top-up and payment in one statement.',
  notice_board_polls:
    'Read official notices from the management and vote in community polls.',
  community_directory:
    'Find and contact neighbours who share their details, and post short notes that disappear after 24 hours.',
  staff_management:
    'Manage the people who work in the community or your home: their details, photos, attendance and gate access.',
  administration_security:
    'For admins: manage residents, units, roles and permissions, connected services, and the activity history.',
};

function Chevron({ open }: { open: boolean }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: withTiming(open ? '180deg' : '0deg', { duration: 200 }) }],
  }));
  return (
    <Animated.View style={style}>
      <Icon as={ChevronDown} size={20} className="text-muted-foreground" />
    </Animated.View>
  );
}

export default function FeaturesGuideScreen() {
  const { user } = useAuth();
  const { t } = useTranslation();

  // Only the features this person can open, grouped by area in catalog order.
  const areas = useMemo(() => {
    const groups = new Map<string, { name: string; items: AppFeatureItem[] }>();
    for (const item of ALL_AVAILABLE_FEATURES) {
      if (item.dashboardVisible === false && !item.route) continue;
      if (!isFeatureAllowedForUser(item, user as any)) continue;
      const key = item.categoryKey || 'other';
      if (!groups.has(key)) groups.set(key, { name: item.categoryName || 'Other', items: [] });
      groups.get(key)!.items.push(item);
    }
    return Array.from(groups.entries()).map(([key, value]) => ({ key, ...value }));
  }, [user]);

  // Areas start closed: the page shows the main features, and each opens to list its parts.
  const [openAreas, setOpenAreas] = useState<Set<string>>(() => new Set());
  const toggleArea = useCallback((key: string) => {
    setOpenAreas((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  return (
    <ScreenShell title={t('features_guide', 'Guide')} iconName="BookOpen" scrollable>
      <View className="gap-4 px-screen pb-6 pt-4">
        <Text className="text-sm text-muted-foreground">
          {t(
            'features_guide_intro',
            'A quick explanation of everything you can do in NAHOM.'
          )}
        </Text>

        {areas.map((area, areaIndex) => {
          const open = openAreas.has(area.key);
          return (
            <EnterView key={area.key} index={Math.min(areaIndex, 8)}>
              <Animated.View
                layout={unlessReducedMotion(LinearTransition.duration(220))}
                className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-xs"
              >
                <PressableScale
                  onPress={() => toggleArea(area.key)}
                  scaleTo={0.98}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  accessibilityLabel={`${area.name}. ${area.items.length} features`}
                  className="flex-row items-start gap-3 p-4"
                >
                  <View className="min-w-0 flex-1 gap-1">
                    <Text accessibilityRole="header" className="text-base font-bold tracking-tight text-foreground">
                      {area.name}
                    </Text>
                    {AREA_GUIDE[area.key] ? (
                      <Text className="text-xs leading-snug text-muted-foreground">{AREA_GUIDE[area.key]}</Text>
                    ) : null}
                  </View>
                  <View className="pt-0.5">
                    <Chevron open={open} />
                  </View>
                </PressableScale>

                {open ? (
                  <Animated.View
                    entering={unlessReducedMotion(FadeIn.duration(180))}
                    exiting={unlessReducedMotion(FadeOut.duration(120))}
                    className="gap-3 px-4 pb-4"
                  >
                    {area.items.map((item) => (
                      <View
                        key={item.id}
                        accessible
                        accessibilityLabel={`${item.name}. ${FEATURE_GUIDE_TEXT[item.id] || item.subtitle}`}
                        className="flex-row items-start gap-3 rounded-2xl bg-muted/50 p-3"
                      >
                        <View className="h-9 w-9 items-center justify-center rounded-xl bg-card">
                          <FeatureIcon iconName={item.iconName} size={18} color={item.colorIcon} />
                        </View>
                        <View className="min-w-0 flex-1 gap-0.5">
                          <Text className="text-sm font-bold text-foreground">{item.name}</Text>
                          <Text className="text-xs leading-snug text-muted-foreground">
                            {FEATURE_GUIDE_TEXT[item.id] || item.subtitle}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </Animated.View>
                ) : null}
              </Animated.View>
            </EnterView>
          );
        })}
      </View>
    </ScreenShell>
  );
}
