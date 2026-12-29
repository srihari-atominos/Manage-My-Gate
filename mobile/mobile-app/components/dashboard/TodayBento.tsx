import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '../ui/text';
import { getLucideIcon } from '../ui/iconRegistry';
import { Skeleton } from '../ui/Skeleton';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import { useResidentLook } from '../../src/features/persona/residentLook';
import { NAVY } from '../../lib/theme/navy';
import { residentCardShadow } from '../ui/residentCard';

export interface TodayTile {
  id: 'dues' | 'tickets' | 'visitors';
  title: string;
  value: string | number;
  variant: 'warning' | 'success' | 'info' | 'default';
  iconName: string;
  subtitle?: string;
  /** Shown as a button on the large tile. It shares the tile's own action. */
  actionLabel?: string;
  onPress: () => void;
}

/** Fixed points, not rem classes: the grid keeps 16/12 on tablets too. */
const RADIUS = 16;
const GAP = 12;
const SMALL_MIN_HEIGHT = 96;

/**
 * Home-only bento grid: dues large on the left across both rows, the rest
 * stacked on the right. Tiles a role cannot open are never passed in, so the
 * grid closes up around whatever is left instead of leaving a hole.
 */
export function TodayBento({ tiles, loading = false }: { tiles: TodayTile[]; loading?: boolean }) {
  const large = tiles.find((tile) => tile.id === 'dues');
  const small = tiles.filter((tile) => tile.id !== 'dues');

  return (
    <View className="w-full flex-row" style={{ gap: GAP }}>
      {large ? <Tile tile={large} large loading={loading} /> : null}
      {small.length > 0 ? (
        <View className={cn('min-w-0 flex-1', !large && 'flex-row')} style={{ gap: GAP }}>
          {small.map((tile) => (
            <Tile key={tile.id} tile={tile} loading={loading} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Tile({ tile, large = false, loading }: { tile: TodayTile; large?: boolean; loading: boolean }) {
  const { colors } = useTheme();
  const residentLook = useResidentLook();
  const TileIcon = getLucideIcon(tile.iconName);
  const iconColor =
    tile.variant === 'success' ? colors.success : tile.variant === 'info' ? colors.info : colors.primaryInk;

  return (
    <Pressable
      testID={`today-tile-${tile.id}`}
      onPress={tile.onPress}
      accessibilityRole="button"
      accessibilityLabel={[`${tile.title}: ${tile.value}`, tile.subtitle, tile.actionLabel].filter(Boolean).join(', ')}
      className={cn(
        'min-w-0 flex-1 justify-between p-4 active:opacity-80',
        residentLook ? 'border border-border bg-card' : large ? 'bg-primary/10 dark:bg-primary/15' : 'bg-muted',
      )}
      style={[{ borderRadius: RADIUS, minHeight: SMALL_MIN_HEIGHT }, residentLook && residentCardShadow]}>
      <View className="flex-row items-center justify-between gap-2">
        <Text numberOfLines={1} className={cn('min-w-0 flex-1 font-semibold text-foreground', large ? 'text-sm' : 'text-xs')}>
          {tile.title}
        </Text>
        {TileIcon ? <TileIcon size={large ? 20 : 18} color={iconColor} strokeWidth={2.25} /> : null}
      </View>

      <View className="gap-0.5">
        {loading ? (
          <Skeleton className={large ? 'h-9 w-24' : 'h-7 w-10'} />
        ) : (
          <Text
            skipTranslate
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            className={cn('font-extrabold tracking-tight text-foreground', large ? 'text-3xl' : 'text-2xl')}>
            {tile.value}
          </Text>
        )}
        {tile.subtitle ? (
          <Text numberOfLines={1} className="text-2xs font-medium text-muted-foreground">
            {tile.subtitle}
          </Text>
        ) : null}
      </View>

      {large && tile.actionLabel ? (
        // Drawn as a button, but the whole tile is the target: both go to the
        // same screen, and a nested button would be unreachable to VoiceOver.
        <View
          className={cn('min-h-11 items-center justify-center rounded-full px-4', !residentLook && 'bg-primary')}
          style={residentLook ? { backgroundColor: NAVY } : undefined}>
          <Text numberOfLines={1} className={cn('text-sm font-bold', residentLook ? 'text-white' : 'text-primary-foreground')}>
            {tile.actionLabel}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export default TodayBento;
