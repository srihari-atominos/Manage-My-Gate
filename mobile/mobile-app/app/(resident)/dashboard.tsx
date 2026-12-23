import * as React from 'react';
import { View, ScrollView, BackHandler, Platform } from 'react-native';

import { Stack } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MobileHeader from '@/components/navigation/MobileHeader';
import RoleBasedGreeting from '@/components/dashboard/RoleBasedGreeting';
import HeroBanner from '@/components/dashboard/HeroBanner';
import QuickActionsGrid from '@/components/dashboard/QuickActionsGrid';
import CommunityUpdates from '@/components/dashboard/CommunityUpdates';
import CustomiseSheetModal from '@/components/dashboard/CustomiseSheetModal';
import DashboardBackground from '@/components/dashboard/DashboardBackground';
import { useBottomNavClaim } from '@/components/navigation/GlobalBottomNav';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { ALL_AVAILABLE_FEATURES } from '@/src/features/dashboard/dashboardCatalog';
import { useQuickActions } from '@/src/features/dashboard/useQuickActions';
import { useDoubleBackToExit } from '@/src/hooks/useDoubleBackToExit';
import { EnterView } from '@/lib/theme/motion';
import { useResponsive } from '@/lib/theme/responsive';
import { sizes } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/useTheme';

import { CollapsibleHeader } from '@/components/navigation/CollapsibleHeader';
import { Button } from '@/components/ui/button';
import { Mic } from 'lucide-react-native';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
export default function DashboardScreen() {
  const { width: windowWidth, gutter, isTablet, isLandscape } = useResponsive();
  const router = useRouter();
  const { user } = useAuth();
  const [customiseOpen, setCustomiseOpen] = React.useState(false);
  const scrollViewRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { scrollHandlerProps, registerScrollRef } = useBottomNavScroll();
  useBottomNavClaim(true);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [headerHeight, setHeaderHeight] = React.useState(0);

  React.useEffect(() => {
    if (typeof registerScrollRef === 'function') {
      return registerScrollRef(scrollViewRef);
    }
  }, [registerScrollRef]);

  const {
    activeQuickActions,
    equippedFeatures,
    allFeaturesList,
    saveQuickActions,
  } = useQuickActions();

  // Android: Double Back Press to Exit Application (Home / Root Screen)
  useDoubleBackToExit({
    onBeforeExitCheck: () => {
      if (customiseOpen) {
        setCustomiseOpen(false);
        return true;
      }
      return false;
    },
  });

  // Non-Android platforms (iOS / Web): Existing hardware back fallback
  React.useEffect(() => {
    if (Platform.OS === 'android') return;

    const onHardwareBack = () => {
      if (customiseOpen) {
        setCustomiseOpen(false);
        return true;
      }
      if (router.canGoBack()) {
        router.back();
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => subscription.remove();
  }, [customiseOpen, router]);

  const handleSaveCustomisation = async (selectedIds: string[]) => {
    await saveQuickActions(selectedIds);
  };

  const handleTilePress = (tileId: string) => {
    if (tileId === 'visitor_resident_passes') {
      router.navigate('/(resident)/visitor' as any);
      return;
    }
    if (tileId === 'visitor_gate_console') {
      router.navigate('/(resident)/visitor/gate-console' as any);
      return;
    }
    if (tileId === 'billing_dashboard') {
      router.navigate('/(resident)/billing' as any);
      return;
    }
    if (tileId === 'billing_action_center') {
      router.navigate('/(resident)/admin/billing/ledger' as any);
      return;
    }
    if (tileId === 'billing_assessment_manager') {
      router.navigate('/(resident)/admin/billing/assessments' as any);
      return;
    }
    if (tileId === 'billing_my_invoices') {
      router.navigate('/(resident)/billing/my-dues' as any);
      return;
    }
    let feature = allFeaturesList.find((item) => item.id === tileId);
    if (!feature) {
      feature = (ALL_AVAILABLE_FEATURES as any[]).find((item) => item.id === tileId);
    }
    
    if (feature && feature.route) {
      const targetRoute = feature.route.endsWith('/resident-passes') ? '/(resident)/visitor' : feature.route;
      router.navigate(targetRoute as any);
    }
  };

  const handleBannerPress = (banner: any) => {
    if (banner?.resolvedRoute) {
      router.push(banner.resolvedRoute as any);
      return;
    }
    switch (banner.id) {
      case '1':
        router.push('/(resident)/all-features' as any);
        break;
      case '2':
        router.push('/(resident)/visitor' as any);
        break;
      case '3':
        router.push('/(resident)/amenities/discover' as any);
        break;
      case '4':
        router.push('/(resident)/billing' as any);
        break;
      case '5':
        router.push('/(resident)/complaints' as any);
        break;
      case '6':
        router.push('/(resident)/community-engagement' as any);
        break;
      case '7':
        router.push('/(resident)/admin/staff/directory' as any);
        break;
      case '8':
        router.push('/(resident)/directory' as any);
        break;
      default:
        break;
    }
  };

  // Tablet landscape: greeting + banner sit beside the quick actions instead of stretching.
  const isSplitLayout = isTablet && isLandscape;
  const splitGap = 32;
  const splitPaneWidth = (windowWidth - gutter * 2 - splitGap) / 2;

  // One-tap speaking screen for residents who find menus hard to use.
  const canUseVoiceHelp = /resident|owner|tenant|family/i.test(String(user?.role || ''));
  const greeting = (
    <View className="gap-3">
      <RoleBasedGreeting />
      {canUseVoiceHelp ? (
        <Button size="lg" variant="secondary" leftIcon={Mic} onPress={() => router.push('/(resident)/voice-help' as any)}>
          Speak for help · பேசுங்கள்
        </Button>
      ) : null}
    </View>
  );
  const quickActions = (
    <QuickActionsGrid
      activeFeatureIds={activeQuickActions}
      equippedFeatures={equippedFeatures}
      onOpenCustomise={() => setCustomiseOpen(true)}
      onTilePress={handleTilePress}
      columns={isSplitLayout ? 4 : undefined}
    />
  );

  return (
    <View className="flex-1 min-h-0 bg-background relative">
      <Stack.Screen options={{ headerShown: false }} />

      {/* Calm canvas shared with the rest of the app */}
      <DashboardBackground />

      {/* Top header: slides away while scrolling down, back on scroll up. The status-bar strip stays. */}
      <CollapsibleHeader
        collapsedHeight={Math.max(insets.top, 16) + 4}
        onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 30, backgroundColor: colors.background }}>
        <MobileHeader transparent />
      </CollapsibleHeader>

      {/* Main dashboard content */}
      <ScrollView
        ref={scrollViewRef}
        onScroll={scrollHandlerProps.onScroll}
        scrollEventThrottle={16}
        className="flex-1 min-h-0"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        nestedScrollEnabled={true}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingTop: headerHeight + 8,
          paddingBottom: Math.max(insets.bottom, 24) + sizes.bottomNavClearance,
        }}
      >
        {isSplitLayout ? (
          <View className="w-full gap-section">
          <View className="w-full flex-row items-start" style={{ gap: splitGap }}>
            <View className="min-w-0 flex-1 gap-section">
              <EnterView index={0}>{greeting}</EnterView>
              <EnterView index={1}>
                <HeroBanner onBannerPress={handleBannerPress} availableWidth={splitPaneWidth} />
              </EnterView>
            </View>
            <EnterView index={2} className="min-w-0 flex-1">
              {quickActions}
            </EnterView>
          </View>
            <EnterView index={3}><CommunityUpdates /></EnterView>
          </View>
        ) : (
          <View className="w-full gap-section">
            {/* Role-based greeting */}
            <EnterView index={0}>{greeting}</EnterView>

            {/* Banner carousel */}
            <EnterView index={1}>
              <HeroBanner onBannerPress={handleBannerPress} />
            </EnterView>

            {/* Quick actions */}
            <EnterView index={2}>{quickActions}</EnterView>

            {isTablet ? <EnterView index={3}><CommunityUpdates /></EnterView> : null}
          </View>
        )}
      </ScrollView>


      {/* Customise Dashboard Slide-Up Sheet Modal */}
      <CustomiseSheetModal
        visible={customiseOpen}
        onClose={() => setCustomiseOpen(false)}
        activeFeatureIds={activeQuickActions}
        availableFeatures={allFeaturesList}
        onSave={handleSaveCustomisation}
      />
    </View>
  );
}
