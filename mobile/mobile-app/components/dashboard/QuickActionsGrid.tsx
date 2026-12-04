import React from 'react';
import { View } from 'react-native';
import { Text } from '../ui/text';
import { Button } from '../ui/button';
import { SlidersHorizontal } from 'lucide-react-native';
import { AdaptiveGrid } from '../ds/AdaptiveGrid';
import type { ColumnSpec } from '../../lib/theme/responsive';
import QuickActionCard from './QuickActionCard';
import { FeatureItem } from '../../src/features/dashboard/dashboardService';
import { useAuth } from '../../src/features/auth/hooks/useAuth';
import { ALL_AVAILABLE_FEATURES } from '../../src/features/dashboard/dashboardCatalog';
import { isFeatureAllowedForUser, getDefaultQuickActionsForUser } from '../../src/utils/rbac';
import { useTranslation } from '../../src/utils/i18n';

interface QuickActionsGridProps {
  activeFeatureIds?: string[];
  equippedFeatures?: FeatureItem[];
  onOpenCustomise: () => void;
  onTilePress?: (tileId: string) => void;
  /** Grid columns. Defaults to 3 on small phones, 4 on phones, 6 on tablets. */
  columns?: number | ColumnSpec;
}

const DEFAULT_COLUMNS: ColumnSpec = { compact: 3, phone: 4, phoneLandscape: 6, tablet: 6, tabletLandscape: 6 };

export const QuickActionsGrid: React.FC<QuickActionsGridProps> = ({
  activeFeatureIds,
  equippedFeatures: propEquippedFeatures,
  onOpenCustomise,
  onTilePress,
  columns = DEFAULT_COLUMNS,
}) => {
  const { user } = useAuth();
  const { t, tFeatureName, tFeatureSubtitle, translateText, language } = useTranslation();

  // Permitted features for the user's role (up to 7 cards, plus View More).
  const displayFeatures = React.useMemo(() => {
    // 1. If equipped features passed from hook, filter strictly to permitted items
    if (propEquippedFeatures && propEquippedFeatures.length > 0) {
      const allowed = propEquippedFeatures.filter((item) => isFeatureAllowedForUser(item, user));
      if (allowed.length > 0) {
        return allowed.slice(0, 7);
      }
    }

    const defaultIds = getDefaultQuickActionsForUser(user);
    const candidateIds =
      activeFeatureIds && activeFeatureIds.length > 0 ? activeFeatureIds : defaultIds;

    // 2. Filter candidate IDs strictly to permitted features only
    const allowedItems = candidateIds
      .map((id) => ALL_AVAILABLE_FEATURES.find((item) => item.id === id))
      .filter(
        (item): item is (typeof ALL_AVAILABLE_FEATURES)[0] =>
          Boolean(item) && isFeatureAllowedForUser(item!, user)
      );

    if (allowedItems.length > 0) {
      return allowedItems.slice(0, 7);
    }

    // 3. Fallback strictly to default permitted items for this persona
    return defaultIds
      .map((id) => ALL_AVAILABLE_FEATURES.find((item) => item.id === id))
      .filter(
        (item): item is (typeof ALL_AVAILABLE_FEATURES)[0] =>
          Boolean(item) && isFeatureAllowedForUser(item!, user)
      )
      .slice(0, 7);
  }, [propEquippedFeatures, activeFeatureIds, user, language]);

  return (
    <View className="gap-4">
      {/* Section header with Customise button */}
      <View className="flex-row items-center justify-between gap-3">
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
          {t('quick_actions', 'Quick Actions')}
        </Text>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={SlidersHorizontal}
          onPress={onOpenCustomise}
          className="shrink-0"
          accessibilityLabel={t('customise', 'Customise')}>
          {t('customise', 'Customise')}
        </Button>
      </View>

      {/* The two lead actions are large tiles; the rest follow in the compact grid */}
      <View className="flex-row gap-3">
        {displayFeatures.slice(0, 2).map((tile, index) => {
          const meta = ALL_AVAILABLE_FEATURES.find((f) => f.id === tile.id);
          return (
            <QuickActionCard
              key={tile.id}
              size="large"
              tint={index === 0 ? 'bg-primary/10' : 'bg-success-soft'}
              index={index}
              iconName={meta?.iconName || tile.iconName}
              label={translateText(tFeatureName(tile.id, meta?.name || tile.name))}
              subtitle={translateText(tFeatureSubtitle(tile.id, meta?.subtitle || tile.subtitle))}
              onPress={() => onTilePress && onTilePress(tile.id)}
            />
          );
        })}
      </View>

      {displayFeatures.length > 2 ? (
        <AdaptiveGrid columns={columns} gap={8}>
          {displayFeatures.slice(2).map((tile, index) => {
            const meta = ALL_AVAILABLE_FEATURES.find((f) => f.id === tile.id);
            return (
              <QuickActionCard
                key={tile.id}
                index={index + 2}
                iconName={meta?.iconName || tile.iconName}
                label={translateText(tFeatureName(tile.id, meta?.name || tile.name))}
                subtitle={translateText(tFeatureSubtitle(tile.id, meta?.subtitle || tile.subtitle))}
                onPress={() => onTilePress && onTilePress(tile.id)}
              />
            );
          })}
        </AdaptiveGrid>
      ) : null}
    </View>
  );
};

export const MemoizedQuickActionsGrid = React.memo(QuickActionsGrid);
export default MemoizedQuickActionsGrid;
