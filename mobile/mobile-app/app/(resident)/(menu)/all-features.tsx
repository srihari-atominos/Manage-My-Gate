import { goBackToPrevious } from '@/src/utils/navTrail';
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { View, TouchableOpacity, ScrollView, TextInput, BackHandler, Pressable, useWindowDimensions, Platform, StyleSheet } from 'react-native';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { useTabletLayout, getTileGrid } from '@/src/hooks/useTabletLayout';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { ScreenShell } from '@/components/ui/ScreenShell';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Layers,
} from 'lucide-react-native';
import { SectionHeader } from '@/components/common/SectionHeader';
import { useQuickActions } from '@/src/features/dashboard/useQuickActions';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { cn } from '@/lib/utils';
import { useResidentLook } from '@/src/features/persona/residentLook';
import { ResidentFeatureCard } from '@/components/ui/ResidentFeatureCard';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { Stack, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { ALL_AVAILABLE_FEATURES } from '@/src/features/dashboard/dashboardCatalog';
import { isFeatureAllowedForUser, checkIsAdmin } from '@/src/utils/rbac';
import { foldVisitorTiles, VISITOR_HUB_ID } from '@/src/features/dashboard/utils/visitorTiles';
import { useTranslation } from '@/src/utils/i18n';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { useColorScheme } from 'nativewind';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Icon } from '@/components/ui/icon';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { PressableScale, enter } from '@/lib/theme/motion';
import Animated from 'react-native-reanimated';
import { PremiumIconTile } from '@/components/ui/PremiumIconTile';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { BlurView } from 'expo-blur';
import { EnterView } from '@/lib/theme/motion';
import { useTheme } from '@/lib/theme/useTheme';
import { brand } from '@/lib/theme/tokens';
import { uiScale } from '@/src/utils/uiScale';

const isPad = uiScale > 1;


const FEATURES_BY_ID = new Map((ALL_AVAILABLE_FEATURES as any[]).map((f) => [f.id, f]));

const CATEGORY_META: Record<string, { icon: string; subKey: string; subtitle: string; color: string; bgColor: string; darkBgColor: string }> = {
  visitor_management: { icon: 'ShieldCheck', subKey: 'cat_visitor_sub', subtitle: 'Security & Gate Access', color: '#2563EB', bgColor: 'bg-info-soft', darkBgColor: 'bg-info-soft/40' },
  amenities_facilities: { icon: 'Sparkles', subKey: 'cat_amenities_sub', subtitle: 'Facilities & Reservations', color: '#16A34A', bgColor: 'bg-success-soft', darkBgColor: 'bg-success-soft/40' },
  complaints_helpdesk: { icon: 'ListTodo', subKey: 'cat_complaints_sub', subtitle: 'Issues & SLA Helpdesk', color: '#7C3AED', bgColor: 'bg-primary/10', darkBgColor: 'bg-primary/10' },
  notice_board_polls: { icon: 'Megaphone', subKey: 'cat_notice_sub', subtitle: 'Broadcasts & Resident Polls', color: '#DB2777', bgColor: 'bg-danger-soft', darkBgColor: 'bg-danger-soft/40' },
  digital_wallet: { icon: 'WalletCards', subKey: 'cat_wallet_sub', subtitle: 'Prepaid Balance & Ledger', color: '#10B981', bgColor: 'bg-success-soft', darkBgColor: 'bg-success-soft/40' },
  financial_billing: { icon: 'CreditCard', subKey: 'cat_billing_sub', subtitle: 'Dues, Invoices & Accounts', color: '#0D9488', bgColor: 'bg-info-soft', darkBgColor: 'bg-info-soft/40' },
  staff_management: { icon: 'Users', subKey: 'cat_staff_sub', subtitle: 'Registry, Duty & Household Passes', color: '#2563EB', bgColor: 'bg-info-soft', darkBgColor: 'bg-info-soft/40' },
  administration_security: { icon: 'UserRoundCog', subKey: 'cat_admin_sub', subtitle: 'Staff, RBAC & Settings', color: '#D97706', bgColor: 'bg-warning-soft', darkBgColor: 'bg-warning-soft/40' },
  community_directory: { icon: 'ContactRound', subKey: 'cat_directory_sub', subtitle: 'Neighbors & Community Notes', color: '#2563EB', bgColor: 'bg-info-soft', darkBgColor: 'bg-info-soft/40' },
};

const DEFAULT_CATEGORY_META = {
  icon: 'Layers',
  subKey: '',
  subtitle: 'Module Features',
  color: '#FF6A00',
  bgColor: 'bg-primary/10',
  darkBgColor: 'bg-primary/20',
};


/** One feature in the compact All Features grid: tinted icon circle + two-line label. */
const CompactFeatureTile = React.memo(function CompactFeatureTile({
  iconName,
  label,
  color,
  onPress,
}: {
  iconName: string;
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.9}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={isPad ? 'items-center gap-2 px-1 py-2' : 'items-center gap-1.5 px-1'}>
      {/* One icon system for the whole app: the dense grid uses the warm-wash
          tile so a screen of 40 features does not read as a checkerboard. */}
      <PremiumIconTile iconName={iconName} variant="navy" size={isPad ? 68 : 44} />
      <Text
        skipTranslate
        numberOfLines={2}
        className="text-center text-[0.6875rem] font-semibold leading-[0.875rem] text-foreground">
        {label}
      </Text>
    </PressableScale>
  );
});

/** A guard has few features and taps them standing up: two large cards a row. */
const LargeFeatureCard = React.memo(function LargeFeatureCard({
  iconName,
  label,
  onPress,
}: {
  iconName: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.96} accessibilityRole="button" accessibilityLabel={label} style={{ flex: 1 }}>
      <View className="min-h-36 grow justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <PremiumIconTile iconName={iconName} variant="navy" size={60} />
        <Text skipTranslate numberOfLines={3} className="text-base leading-7 font-bold text-foreground">
          {label}
        </Text>
      </View>
    </PressableScale>
  );
});

/** On a guard's own Home and tabs already, so More does not repeat it. */
const GUARD_HIDDEN = 'visitor_gate_console';

/** Opened from the red bar on a guard's Home while an SOS is open; raising one is in Settings. */
const GUARD_SOS = 'sos_guard_console';

export default function AllFeaturesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Usable content width = window, capped by the tablet column and the 768px body cap, minus side padding.
  const { width: windowWidth } = useWindowDimensions();
  const { isTablet, fullWidthStyle } = useTabletLayout();
  const tileGrid = getTileGrid((isTablet ? windowWidth : Math.min(windowWidth, 768)) - 32);
  // Compact feature grid: four across on phones, eight on tablets.
  const params = useLocalSearchParams<{ category?: string }>();
  const { t, tCategoryName, tFeatureName, tFeatureSubtitle, translateText } = useTranslation();
  const { scrollHandlerProps } = useBottomNavScroll();
  
  const [searchQuery, setSearchQuery] = useState('');
  
  // Handle Expo Router stringified params safely
  const initialCategory = params.category && params.category !== 'null' && params.category !== 'undefined' 
    ? params.category 
    : null;
    
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<string | null>(initialCategory);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  
  const { user } = useAuth();
  const isGuard = useUiPersona() === 'guard';
  const residentLook = useResidentLook();
  const { featureCatalog, allFeaturesList } = useQuickActions();

  // Authoritative filtering: only categories with allowed items for this user are accessible
  const accessibleCategories = useMemo(() => {
    if (!isGuard && (!featureCatalog || featureCatalog.length === 0)) return [];
    return (featureCatalog || [])
      .map((cat) => {
        const allowedItems = (cat.items || []).filter((item) => {
          if (isGuard && (item.id === GUARD_HIDDEN || item.id === GUARD_SOS)) return false;
          if (searchQuery) {
            const localizedName = tFeatureName(item.id, item.name);
            const q = searchQuery.toLowerCase();
            if (
              !item.name.toLowerCase().includes(q) &&
              !localizedName.toLowerCase().includes(q)
            ) {
              return false;
            }
          }
          return isFeatureAllowedForUser(item, user);
        });
        // A search still finds each screen by its own name.
        const folded = isGuard || searchQuery || cat.categoryKey !== 'visitor_management'
          ? allowedItems
          : foldVisitorTiles(allowedItems, user, FEATURES_BY_ID.get(VISITOR_HUB_ID));
        return { ...cat, items: folded };
      })
      .filter((cat) => cat.items.length > 0);
  }, [featureCatalog, user, isGuard, searchQuery, tFeatureName]);

  // Sync selected category with accessible categories
  useEffect(() => {
    if (accessibleCategories.length > 0 && selectedCategoryKey !== null) {
      const categoryExists = accessibleCategories.some(cat => cat.categoryKey === selectedCategoryKey);
      if (!categoryExists) {
        setSelectedCategoryKey(null);
      }
    }
  }, [accessibleCategories, selectedCategoryKey]);

  // Standard Back Button Handler: Navigates back to previous page
  const handleBackPress = useCallback(() => {
    if (goBackToPrevious(router as any)) return true;
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    router.replace('/(resident)/dashboard' as any);
    return true;
  }, [router]);

  // Hardware / Gesture Back Button Listener
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', handleBackPress);
      return () => subscription.remove();
    }, [handleBackPress])
  );

  const handleTileClick = useCallback((tileId: string) => {
    if (tileId === 'visitor_resident_passes') {
      router.push('/(resident)/visitor' as any);
      return;
    }
    if (tileId === 'visitor_gate_console') {
      router.push('/(resident)/visitor/gate-console' as any);
      return;
    }
    if (tileId === 'billing_dashboard') {
      router.push('/(resident)/admin/billing' as any);
      return;
    }
    if (tileId === 'billing_action_center') {
      router.push('/(resident)/admin/billing/ledger' as any);
      return;
    }
    if (tileId === 'billing_assessment_manager') {
      router.push('/(resident)/admin/billing/assessments' as any);
      return;
    }
    if (tileId === 'financial_history') {
      router.push('/(resident)/billing/history' as any);
      return;
    }
    if (tileId === 'billing_wallet' || tileId === 'amenities_wallet') {
      router.push('/(resident)/billing/wallet' as any);
      return;
    }
    if (tileId === 'billing_my_invoices') {
      router.push('/(resident)/billing/my-dues' as any);
      return;
    }
    let feature = allFeaturesList.find((item) => item.id === tileId);
    if (!feature) {
      feature = FEATURES_BY_ID.get(tileId);
    }
    
    if (feature && feature.route) {
      const targetRoute = feature.route.endsWith('/resident-passes') ? '/(resident)/visitor' : feature.route;
      router.push(targetRoute as any);
    }
  }, [allFeaturesList, router]);

  const toggleCategoryExpand = (catKey: string) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [catKey]: !prev[catKey],
    }));
  };

  const { colors } = useTheme();
  const isAdminRole = checkIsAdmin(user);
  // iPad lists the categories one under another; other tablets show them side by side.
  const isIPad = Platform.OS === 'ios' && Platform.isPad;
  const categoryColumns = isTablet && !isIPad && !selectedCategoryKey ? 2 : 1;
  // Side-by-side cards are narrow: keep each tile wide enough that labels do not break mid-word.
  const flatColumns = residentLook && !isTablet ? 3 : isGuard ? (isTablet && categoryColumns === 1 ? 4 : 2) : !isTablet ? 4 : categoryColumns === 1 ? (windowWidth >= 900 ? 8 : 6) : windowWidth >= 1200 ? 6 : windowWidth >= 1000 ? (isPad ? 4 : 5) : windowWidth >= 800 ? 4 : 3;
  const flatTileWidth = `${100 / flatColumns}%` as const;
  const activeCategory = accessibleCategories?.find(cat => cat.categoryKey === selectedCategoryKey);

  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const moreInk = residentLook ? colors.foreground : isDark ? '#FFC593' : '#A8500F';

  return (
    <ScreenShell
      title={t('all_features', 'All Features')}
      iconName="LayoutGrid"
      lightHeader
      scrollable={false}
      hideHeader
      showBackButton={true}
      onBackPress={handleBackPress}
    >
      {/* Floating glass header: back button on the left, search filling the rest
          of the row. Pinned, not collapsing — it carries this screen's only back
          button, which must not scroll away. The blur spans the whole band: with
          glass only under the two controls, tiles showed through the gaps
          between them at full strength instead of blurring. */}
      <View
        className="absolute left-0 right-0 top-0 z-20 px-4"
        style={{ paddingTop: Math.max(insets.top, 12) + 4, paddingBottom: 8 }}>
      <BlurView
        pointerEvents="none"
        intensity={100}
        tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
        experimentalBlurMethod="dimezisBlurView"
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="box-none" className="flex-row items-center gap-3">
        <PressableScale
          onPress={handleBackPress}
          scaleTo={0.88}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t('go_back', 'Go back')}>
          <GlassSurface radius={22} style={{ width: 44 * uiScale, height: 44 * uiScale, alignItems: 'center', justifyContent: 'center' }}>
            <ChevronLeft size={22} color={colors.foreground} strokeWidth={2.25} />
          </GlassSurface>
        </PressableScale>
        <View className="min-w-0 flex-1">
          <SearchFilterBar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={t('search_all_features', 'Search all features...')}
            className="px-0 py-0"
            appearance="glass"
          />
        </View>
      </View>
      </View>

      <ScrollView
        className="flex-1 px-4"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        {...scrollHandlerProps}
        contentContainerStyle={{
          paddingTop: Math.max(insets.top, 12) + 4 + 44 * uiScale + 16,
          paddingBottom: Math.max(insets.bottom + 95, 130),
        }}
      >
        <View className="gap-4 pb-8 max-w-3xl mx-auto w-full" style={fullWidthStyle}>
          {/* Filter Pills */}
          {accessibleCategories && accessibleCategories.length > 0 && (
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false} 
              className="mb-2"
              contentContainerStyle={{ paddingRight: 20 }}
            >
              <TouchableOpacity
                accessibilityState={{ selected: !selectedCategoryKey }}
                accessibilityRole="button"
                onPress={() => setSelectedCategoryKey(null)}
                className={`px-4 py-2 min-h-touch items-center justify-center rounded-full mr-3 ${!selectedCategoryKey ? 'bg-chip shadow-md border border-transparent' : 'bg-card border border-border'}`}
              >
                <Text className={`text-xs phone-md:text-[0.8125rem] font-bold tracking-tight ${isGuard ? 'py-1 leading-5' : ''} ${!selectedCategoryKey ? 'text-chip-foreground' : 'text-muted-foreground'}`}>
                  {t('all', 'All')}
                </Text>
              </TouchableOpacity>
              
              {accessibleCategories.map((cat) => {
                const isSelected = selectedCategoryKey === cat.categoryKey;
                let shortName = tCategoryName(cat.categoryKey, cat.categoryName);
                if (shortName.includes('&')) {
                   shortName = shortName.split('&')[0].trim();
                }
                return (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityState={{ selected: !!isSelected }}
                    key={cat.categoryKey}
                    onPress={() => setSelectedCategoryKey(cat.categoryKey)}
                    className={`px-4 py-2 min-h-touch items-center justify-center rounded-full mr-3 ${isSelected ? 'bg-chip shadow-md border border-transparent' : 'bg-card border border-border'}`}
                  >
                    <Text className={`text-xs phone-md:text-[0.8125rem] font-bold tracking-tight ${isGuard ? 'py-1 leading-5' : ''} ${isSelected ? 'text-chip-foreground' : 'text-muted-foreground'}`}>
                      {shortName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* DYNAMIC CATEGORY SECTIONS FROM BACKEND */}
          {accessibleCategories && accessibleCategories.length > 0 ? (
            <AdaptiveGrid columns={categoryColumns} gap={16}>
            {accessibleCategories
              .filter((cat) => !selectedCategoryKey || cat.categoryKey === selectedCategoryKey)
              .map((category, categoryIndex) => {
                const filteredItems = category.items;

                if (filteredItems.length === 0) return null;

                const isExpanded = Boolean(expandedCategories[category.categoryKey]) || Boolean(searchQuery);
                const hasMore = !isGuard && filteredItems.length > flatColumns * 2;
                const displayedItems = isExpanded || isGuard ? filteredItems : filteredItems.slice(0, flatColumns * 2);
                const currentMeta = CATEGORY_META[category.categoryKey] || DEFAULT_CATEGORY_META;

                const actionLabel = hasMore
                  ? isExpanded
                    ? t('show_less', 'Show less')
                    : t('view_all_count', `View all (${filteredItems.length})`, { count: filteredItems.length })
                  : undefined;

                return (
                  <EnterView
                    key={category.categoryKey}
                    index={Math.min(categoryIndex, 6)}
                    className={categoryIndex > 0 && !isTablet ? 'gap-2.5 pt-5' : 'gap-2.5'}>
                    {/* Section heading sits straight on the canvas: title, count, action */}
                    <View className="flex-row items-center gap-3 px-1">
                      <View className="min-w-0 flex-1">
                        <Text
                          accessibilityRole="header"
                          numberOfLines={1}
                          className={cn('text-base font-bold tracking-tight text-foreground', isGuard && 'leading-8')}>
                          {tCategoryName(category.categoryKey, category.categoryName)}
                        </Text>
                        <Text numberOfLines={2} className={cn('text-2xs font-medium text-muted-foreground', isGuard && 'leading-5')}>
                          {currentMeta.subKey ? t(currentMeta.subKey, currentMeta.subtitle) : translateText(currentMeta.subtitle)}
                          {' · '}
                          {filteredItems.length}
                        </Text>
                      </View>
                      {hasMore ? (
                        <Pressable
                          onPress={() => toggleCategoryExpand(category.categoryKey)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: isExpanded }}
                          style={{
                            height: isPad ? 44 : 28,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                            paddingLeft: 11,
                            paddingRight: 4,
                            borderRadius: isPad ? 22 : 14,
                            backgroundColor: residentLook ? colors.muted : isDark ? 'rgba(255,138,36,0.12)' : 'rgba(255,138,36,0.10)',
                            borderWidth: 1,
                            borderColor: residentLook ? colors.border : 'rgba(255,138,36,0.28)',
                          }}
                          className="active:opacity-80">
                          <Text
                            noTranslate
                            numberOfLines={1}
                            style={{
                              color: moreInk,
                              fontSize: 11.5 * uiScale,
                              lineHeight: 15 * uiScale,
                              fontWeight: '600',
                            }}>
                            {actionLabel}
                          </Text>
                          <View
                            style={{
                              width: 20,
                              height: 20,
                              borderRadius: 10,
                              backgroundColor: residentLook ? colors.border : 'rgba(255,138,36,0.22)',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}>
                            {isExpanded ? (
                              <ChevronUp size={13} color={moreInk} strokeWidth={2.5} />
                            ) : (
                              <ChevronDown size={13} color={moreInk} strokeWidth={2.5} />
                            )}
                          </View>
                        </Pressable>
                      ) : null}
                    </View>

                    {/* The tiles sit straight on the canvas. Boxing them made a
                        full-width rectangle around a category that often holds
                        one or two features, so most of the page was empty card. */}
                    <View
                      className={isGuard || residentLook ? '-mx-1.5 flex-row flex-wrap' : 'flex-row flex-wrap px-0.5 pb-1 pt-0.5'}
                      style={{ rowGap: 12 }}>
                      {displayedItems.map((item, itemIndex) => {
                        const meta = FEATURES_BY_ID.get(item.id);
                        const iconName = meta?.iconName || item.iconName;
                        const label = tFeatureName(item.id, meta?.name || item.name);
                        return (
                          <Animated.View
                            key={item.id}
                            entering={enter.pop(Math.min(itemIndex, 10))}
                            style={{ width: flatTileWidth, paddingHorizontal: isGuard || residentLook ? 6 : 0 }}>
                            {residentLook ? (
                              <ResidentFeatureCard id={item.id} iconName={iconName} label={label} onPress={() => handleTileClick(item.id)} />
                            ) : isGuard ? (
                              <LargeFeatureCard iconName={iconName} label={label} onPress={() => handleTileClick(item.id)} />
                            ) : (
                              <CompactFeatureTile
                                iconName={iconName}
                                label={label}
                                color={currentMeta.color}
                                onPress={() => handleTileClick(item.id)}
                              />
                            )}
                          </Animated.View>
                        );
                      })}
                    </View>
                  </EnterView>
                );
              })}
            </AdaptiveGrid>
          ) : (
            <EmptyState
              icon={Search}
              title={searchQuery ? t('no_matching_features', 'No features found') : t('no_accessible_features', 'No features available')}
              description={searchQuery ? t('try_adjusting_search', 'Try adjusting your search terms') : t('no_permissions_assigned', 'No features have been assigned to your role.')}
            />
          )}
        </View>
      </ScrollView>
    </ScreenShell>
  );
}
