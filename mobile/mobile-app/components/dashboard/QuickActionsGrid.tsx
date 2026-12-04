import React from 'react';
import { View } from 'react-native';
import { Text } from '../ui/text';
import { Button } from '../ui/button';
import { SlidersHorizontal } from 'lucide-react-native';
import FeatureIcon from '../ui/FeatureIcon';
import { AdaptiveGrid } from '../ds/AdaptiveGrid';
import { useTheme } from '../../lib/theme/useTheme';
import type { ColumnSpec } from '../../lib/theme/responsive';
import ActionTile from './ActionTile';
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
  /** Grid columns. Defaults to 3 on small phones, 4 on phones, one row on tablets. */
  columns?: number | ColumnSpec;
}

const DEFAULT_COLUMNS: ColumnSpec = { compact: 3, phone: 4, tablet: 7, tabletLandscape: 7 };

export const QuickActionsGrid: React.FC<QuickActionsGridProps> = ({
  activeFeatureIds,
  equippedFeatures: propEquippedFeatures,
  onOpenCustomise,
  onTilePress,
  columns = DEFAULT_COLUMNS,
}) => {
  const { user } = useAuth();
  const { t, tFeatureName, tFeatureSubtitle, language } = useTranslation();
  const { colors } = useTheme();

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
    <View className="gap-3">
      {/* Section header with Customise button */}
      <View className="flex-row items-center justify-between gap-3">
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
          {t('quick_actions', 'Quick Actions')}
        </Text>

        <Button
          variant="outline"
          size="sm"
          leftIcon={SlidersHorizontal}
          onPress={onOpenCustomise}
          className="shrink-0 rounded-full"
          accessibilityLabel={t('customise', 'Customise')}>
          {t('customise', 'Customise')}
        </Button>
      </View>

      <AdaptiveGrid columns={columns} gap={10}>
        {displayFeatures.map((tile) => {
          const meta = ALL_AVAILABLE_FEATURES.find((f) => f.id === tile.id);
          const iconName = meta?.iconName || tile.iconName;
          return (
            <ActionTile
              key={tile.id}
              containerClassName="w-full grow"
              icon={<FeatureIcon iconName={iconName} color={colors.primary} size={22} strokeWidth={2} />}
              label={tFeatureName(tile.id, meta?.name || tile.name)}
              subtitle={tFeatureSubtitle(tile.id, meta?.subtitle || tile.subtitle)}
              metaValue={tFeatureSubtitle(tile.id, meta?.subtitle || tile.subtitle)}
              onPress={() => onTilePress && onTilePress(tile.id)}
            />
          );
        })}
      </AdaptiveGrid>
    </View>
  );
};

export const MemoizedQuickActionsGrid = React.memo(QuickActionsGrid);
export default MemoizedQuickActionsGrid;
