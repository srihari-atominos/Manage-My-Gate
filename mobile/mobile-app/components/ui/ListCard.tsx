import * as React from 'react';
import { getImageUrl } from '@/src/utils/imageUrl';
import { View, Pressable, Platform, Image } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import { cva } from 'class-variance-authority';
import { Text } from './text';
import { Icon } from './icon';
import { StatusBadge, type StatusVariant } from './StatusBadge';
import { cn } from '../../lib/utils';
import { useTranslation, i18n } from '../../src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';
import { PressableScale } from '../../lib/theme/motion';
import { elevation } from '../../lib/theme/tokens';
import { useResidentLook } from '../../src/features/persona/residentLook';
import { RESIDENT_CARD, residentCardShadow } from './residentCard';

/**
 * A row, not a card. The app groups content with hairlines on a plain canvas
 * instead of floating white rectangles, so consecutive rows read as one
 * section and the divider does the separating. `isLastItem` drops the final
 * hairline where a section ends. A row carrying `backgroundImage` is still a
 * real object and keeps the rounded surface (see IMAGE_SURFACE).
 */
const ROW_SURFACE = 'px-1 py-4';
/** A row that is genuinely an object: photo tiles keep their shape. */
const IMAGE_SURFACE = 'mb-3 overflow-hidden rounded-3xl p-4';

export interface ListCardProps extends Omit<React.ComponentPropsWithoutRef<typeof Pressable>, 'title'> {
  title: string;
  subtitle?: string;
  variant?: string;
  leftIcon?: string | React.ComponentType<any>; // Lucide icon name or component
  leftImage?: string;              // Image URL for left square
  leftAvatar?: string;             // Avatar image URL
  leftAvatarFallback?: string;      // Fallback text avatar initials
  showChevron?: boolean;           // Toggle chevron right icon
  isLastItem?: boolean;
  disableRelativeTime?: boolean;
  backgroundImage?: string;        // Full card background image URL
  leftIconBgColor?: string;        // icon container bg hex
  leftIconColor?: string;          // icon color hex
  status?: { label: string; variant: StatusVariant };
  secondaryBadge?: { label: string; variant: StatusVariant };
  timestamp?: string | Date;       // shows relative time (e.g., '2h ago')
  rightContent?: React.ReactNode;  // custom right slot (amount, chevron)
  titleAction?: React.ReactNode;   // control at the end of the title row; needs `rightContent` (null is fine)
  titleLines?: number;             // maximum lines for title (default: 1)
  subtitleLines?: number;          // maximum lines for subtitle (default: 1)
  onPress?: () => void;
  onLongPress?: () => void;
  className?: string;
}

export function formatDate(date: string | Date): string {
  if (!date) return '';
  const past = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(past.getTime())) return typeof date === 'string' ? date : '';

  return past.toLocaleDateString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(date: string | Date): string {
  return formatDate(date);
}

export function formatRelativeTime(date: string | Date, tFunc?: (key: string, fb?: string) => string): string {
  if (!date) return '';
  const past = new Date(date);
  if (isNaN(past.getTime())) return typeof date === 'string' ? date : '';

  const now = new Date();
  const diffMs = now.getTime() - past.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  const t = tFunc || i18n.t;

  if (diffMins < 1) return t('just_now', 'Just now');
  if (diffMins < 60) return `${diffMins} ${t('mins_ago_unit', 'm ago')}`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} ${t('hours_ago_unit', 'h ago')}`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return `1 ${t('day_ago_unit', '1d ago')}`;
  if (diffDays < 7) return `${diffDays} ${t('days_ago_unit', `${diffDays}d ago`)}`;

  // When past 7 days, display the exact date when created (no time)
  return formatDate(past);
}

const listCardVariants = cva(
  cn(
    ROW_SURFACE,
    Platform.select({
      web: 'cursor-pointer select-none transition-all',
    })
  ),
  {
    variants: {},
    defaultVariants: {},
  }
);

const ListCard = React.forwardRef<React.ComponentRef<typeof View>, ListCardProps>(
  (
    {
      title,
      subtitle,
      leftIcon,
      leftImage,
      leftAvatar,
      leftAvatarFallback,
      showChevron,
      isLastItem = false,
      backgroundImage,
      leftIconBgColor,
      leftIconColor,
      status,
      secondaryBadge,
      timestamp,
      disableRelativeTime = false,
      rightContent,
      titleAction,
      titleLines = 1,
      subtitleLines = 2,
      children,
      onPress,
      onLongPress,
      className,
      style,
      ...props
    },
    ref
  ) => {
    const { translateText, t } = useTranslation();
    const { colors } = useTheme();
    // Residents see every row as a raised card of its own.
    const card = useResidentLook() && !backgroundImage;
    const surface = backgroundImage
      ? IMAGE_SURFACE
      : card
        ? cn(RESIDENT_CARD, 'mb-3 p-4')
        : cn(ROW_SURFACE, !isLastItem && 'border-b border-border');
    const surfaceStyle = backgroundImage ? (elevation.raised as any) : card ? residentCardShadow : null;
    const DynamicIcon = getLucideIcon(leftIcon);
    // Callers may pass a domain colour; otherwise the icon uses the brand tint.
    const iconColor = leftIconColor ?? (card ? colors.info : colors.primary);
    const hasBadges = Boolean(status || secondaryBadge);
    const hasSplitFooter = hasBadges && rightContent !== undefined;
    const showDefaultChevron = showChevron && (rightContent === undefined || hasSplitFooter);

    /**
     * `showBadges` is false in the split-footer layout, where the badges are
     * drawn once below the divider beside the amount. Rendering them in both
     * places printed every status twice.
     */
    const renderHeaderMainContent = (showBadges = true) => (
      <View className="min-w-0 flex-1 shrink flex-row items-center">
        {/* Left Avatar / Image / Icon Container */}
        {leftAvatar ? (
          <Image
            accessible={false}
            source={{ uri: getImageUrl(leftAvatar) }}
            className="me-3 h-12 w-12 shrink-0 rounded-full bg-muted"
            resizeMode="cover"
          />
        ) : leftAvatarFallback ? (
          /* Ink disc, like every other avatar in the app. `bg-secondary` is
             white in light mode, which left the initials floating on the card. */
          <View className="me-3 h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Text skipTranslate className="text-sm font-bold uppercase text-primary-ink">{leftAvatarFallback}</Text>
          </View>
        ) : leftImage ? (
          <Image
            accessible={false}
            source={{ uri: getImageUrl(leftImage) }}
            className="me-3 h-12 w-12 shrink-0 rounded-2xl bg-muted"
            resizeMode="cover"
          />
        ) : DynamicIcon ? (
          /* Circle, matching the icon treatment on the dashboard, the feature
             grid and the stat cards — one glyph system across the app. */
          <View
            className={cn('me-3 h-12 w-12 shrink-0 items-center justify-center rounded-full', !leftIconBgColor && (card ? 'bg-info-soft' : 'bg-primary/10'))}
            style={leftIconBgColor ? { backgroundColor: leftIconBgColor } : undefined}
          >
            <Icon as={DynamicIcon} size={22} color={iconColor} />
          </View>
        ) : null}

        {/* Middle Details */}
        <View className="min-w-0 flex-1 shrink justify-center">
          <Text className={cn('shrink text-base font-bold tracking-tight', backgroundImage ? 'text-white' : 'text-foreground')} numberOfLines={titleLines}>
            {translateText(title)}
          </Text>
          {subtitle ? (
            <Text numberOfLines={subtitleLines} className={cn('mt-0.5 shrink text-xs font-medium', backgroundImage ? 'text-white/80' : 'text-muted-foreground')}>
              {translateText(subtitle)}
            </Text>
          ) : null}
          {timestamp ? (
            <Text
              className={cn('mt-1 shrink text-2xs font-medium', backgroundImage ? 'text-white/70' : 'text-muted-foreground')}
              numberOfLines={2}
            >
              {disableRelativeTime
                ? (typeof timestamp === 'string' && isNaN(new Date(timestamp).getTime())
                    ? timestamp
                    : formatDate(timestamp))
                : formatRelativeTime(timestamp, t)}
            </Text>
          ) : null}
        </View>

        {/* Badges (cards with their own right-hand content show them in the footer row instead) */}
        {showBadges && hasBadges && !hasSplitFooter && (
          <View className="ms-2 shrink-0 items-end justify-center gap-1">
            {status ? (
              <StatusBadge label={status.label} variant={status.variant} size="sm" />
            ) : null}
            {secondaryBadge ? (
              <StatusBadge label={secondaryBadge.label} variant={secondaryBadge.variant} size="sm" />
            ) : null}
          </View>
        )}
      </View>
    );

    const renderHeaderContent = () => (
      <View className="flex-row items-center w-full">
        {renderHeaderMainContent()}
        {showDefaultChevron ? (
          <View className="items-end justify-center ms-2 shrink-0">
            <View className={cn('h-7 w-7 items-center justify-center rounded-full', backgroundImage ? 'bg-white/15' : card ? 'bg-muted' : 'bg-primary/10')}><Icon as={ChevronRight} size={16} className={backgroundImage ? 'text-white/70' : card ? 'text-muted-foreground' : 'text-primary-ink'} /></View>
          </View>
        ) : null}
      </View>
    );

    const renderCardHeaderRow = () => {
      if (hasSplitFooter) {
        return (
          <View className="w-full">
            <View className="w-full flex-row items-center">
              {onPress ? (
                <Pressable
                  onPress={onPress}
                  onLongPress={onLongPress}
                  className="min-w-0 flex-1 flex-row items-center active:opacity-75"
                  accessibilityRole="button"
                  accessibilityLabel={props.accessibilityLabel || title}
                >
                  {renderHeaderMainContent(false)}
                  {showDefaultChevron ? (
                    <View className="items-end justify-center ms-2 shrink-0">
                      <View className={cn('h-7 w-7 items-center justify-center rounded-full', backgroundImage ? 'bg-white/15' : card ? 'bg-muted' : 'bg-primary/10')}><Icon as={ChevronRight} size={16} className={backgroundImage ? 'text-white/70' : card ? 'text-muted-foreground' : 'text-primary-ink'} /></View>
                    </View>
                  ) : null}
                </Pressable>
              ) : (
                <View className="min-w-0 flex-1 flex-row items-center">
                  {renderHeaderMainContent(false)}
                  {showDefaultChevron ? (
                    <View className="items-end justify-center ms-2 shrink-0">
                      <View className={cn('h-7 w-7 items-center justify-center rounded-full', backgroundImage ? 'bg-white/15' : card ? 'bg-muted' : 'bg-primary/10')}><Icon as={ChevronRight} size={16} className={backgroundImage ? 'text-white/70' : card ? 'text-muted-foreground' : 'text-primary-ink'} /></View>
                    </View>
                  ) : null}
                </View>
              )}
              {titleAction ? <View className="ms-3 shrink-0">{titleAction}</View> : null}
            </View>
            <View className="mt-2.5 pt-2.5 border-t border-border flex-row items-center justify-between gap-2">
              <View className="flex-row items-center flex-wrap gap-1.5 flex-1 min-w-0">
                {status ? (
                  <StatusBadge label={status.label} variant={status.variant} size="sm" />
                ) : null}
                {secondaryBadge ? (
                  <StatusBadge label={secondaryBadge.label} variant={secondaryBadge.variant} size="sm" />
                ) : null}
              </View>
              <View className="items-end justify-center shrink-0">
                {rightContent}
              </View>
            </View>
          </View>
        );
      }

      if (rightContent !== undefined) {
        return (
          <View className="flex-row items-center w-full">
            {onPress ? (
              <Pressable
                onPress={onPress}
                onLongPress={onLongPress}
                className="flex-1 flex-row items-center shrink min-w-0 active:opacity-75"
                accessibilityRole="button"
                accessibilityLabel={props.accessibilityLabel || title}
              >
                {renderHeaderMainContent()}
              </Pressable>
            ) : (
              renderHeaderMainContent()
            )}
            <View className="items-end justify-center ms-2 shrink-0">
              {rightContent}
            </View>
          </View>
        );
      }

      if (onPress) {
        return (
          <Pressable
            onPress={onPress}
            onLongPress={onLongPress}
            className="flex-row items-center w-full active:opacity-75"
            accessibilityRole="button"
            accessibilityLabel={props.accessibilityLabel || title}
          >
            {renderHeaderMainContent()}
            {showDefaultChevron ? (
              <View className="items-end justify-center ms-2 shrink-0">
                <View className={cn('h-7 w-7 items-center justify-center rounded-full', backgroundImage ? 'bg-white/15' : card ? 'bg-muted' : 'bg-primary/10')}><Icon as={ChevronRight} size={16} className={backgroundImage ? 'text-white/70' : card ? 'text-muted-foreground' : 'text-primary-ink'} /></View>
              </View>
            ) : null}
          </Pressable>
        );
      }

      return (
        <View className="flex-row items-center w-full">
          {renderHeaderMainContent()}
          {showDefaultChevron ? (
            <View className="items-end justify-center ms-2 shrink-0">
              <View className={cn('h-7 w-7 items-center justify-center rounded-full', backgroundImage ? 'bg-white/15' : card ? 'bg-muted' : 'bg-primary/10')}><Icon as={ChevronRight} size={16} className={backgroundImage ? 'text-white/70' : card ? 'text-muted-foreground' : 'text-primary-ink'} /></View>
            </View>
          ) : null}
        </View>
      );
    };

    if (children || rightContent !== undefined) {
      return (
        <View
          ref={ref}
          className={cn(
            surface,
            backgroundImage && 'overflow-hidden',
            className
          )}
          style={[surfaceStyle, { touchAction: 'pan-y' } as any, style as any]}
          testID={(props as any).testID}
          accessibilityLabel={(props as any).accessibilityLabel}
          accessibilityHint={(props as any).accessibilityHint}
        >
          {backgroundImage ? (
            <>
              <Image
                accessible={false}
                source={{ uri: getImageUrl(backgroundImage) }}
                className="absolute inset-0 w-full h-full"
                resizeMode="cover"
              />
              <View className="absolute inset-0 bg-black/60" />
            </>
          ) : null}
          {renderCardHeaderRow()}
          {typeof children === 'function' ? (children as any)({ pressed: false }) : children}
        </View>
      );
    }

    // Tappable rows get spring press feedback; static rows stay plain views.
    const CardContainer: React.ElementType = onPress ? PressableScale : View;

    return (
      <CardContainer
        ref={ref}
        onPress={onPress}
        onLongPress={onLongPress}
        {...(onPress ? { unstable_pressDelay: 40, delayLongPress: 300 } : {})}
        className={cn(
          surface,
          children ? 'flex-col items-stretch' : 'flex-row items-center',
          backgroundImage && 'overflow-hidden',
          className
        )}
        style={[surfaceStyle, { touchAction: 'pan-y' } as any, style as any]}
        accessibilityRole={onPress ? 'button' : undefined}
        {...props}
      >
        {/* Background Image & Overlay */}
        {backgroundImage ? (
          <>
            <Image
              accessible={false}
              source={{ uri: getImageUrl(backgroundImage) }}
              className="absolute inset-0 w-full h-full"
              resizeMode="cover"
            />
            <View className="absolute inset-0 bg-black/60" />
          </>
        ) : null}

        {renderHeaderContent()}
        {typeof children === 'function' ? (children as any)({ pressed: false }) : children}
      </CardContainer>
    );
  }
);

ListCard.displayName = 'ListCard';

const MemoizedListCard = React.memo(ListCard);

export { MemoizedListCard as ListCard, listCardVariants };
