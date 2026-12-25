import { Text } from './text';
import { cn } from '../../lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { AppState, Platform, View } from 'react-native';
import { useTranslation } from '../../src/utils/i18n';
import { palette, type ThemePalette } from '../../lib/theme/tokens';
import { useTheme } from '../../lib/theme/useTheme';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

export type StatusVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'critical' | 'gold';

export interface StatusBadgeProps extends Omit<React.ComponentPropsWithoutRef<typeof View>, 'children'> {
  label: string;
  variant: StatusVariant;
  size?: 'sm' | 'md';
  dot?: boolean;
  className?: string;
}

type StatusColorSet = { bg: string; text: string; dot: string; border: string };

/** Semantic pair from the theme palette: soft tint behind, strong tone for text and dot. */
const semanticPair = (tone: string, soft: string): StatusColorSet => ({
  bg: soft,
  text: tone,
  dot: tone,
  border: soft,
});

/**
 * Badge palette. success / warning / danger / info come straight from the
 * theme tokens (`lib/theme/tokens.ts`), so changing a status colour there
 * changes every badge. neutral / critical / gold have no semantic token and
 * are tuned pairs drawn from the same ink and red families.
 */
export const STATUS_COLORS: Record<StatusVariant, { light: StatusColorSet; dark: StatusColorSet }> = {
  success: {
    light: semanticPair(palette.light.success, palette.light.successSoft),
    dark: semanticPair(palette.dark.success, palette.dark.successSoft),
  },
  warning: {
    light: semanticPair(palette.light.warning, palette.light.warningSoft),
    dark: semanticPair(palette.dark.warning, palette.dark.warningSoft),
  },
  danger: {
    light: semanticPair(palette.light.danger, palette.light.dangerSoft),
    dark: semanticPair(palette.dark.danger, palette.dark.dangerSoft),
  },
  info: {
    light: semanticPair(palette.light.info, palette.light.infoSoft),
    dark: semanticPair(palette.dark.info, palette.dark.infoSoft),
  },
  neutral: {
    light: semanticPair(palette.light.mutedForeground, palette.light.muted),
    dark: semanticPair(palette.dark.mutedForeground, palette.dark.muted),
  },
  // Deeper and hotter than `danger`, so a critical row still reads as the most
  // urgent thing on a screen that already carries ordinary failures.
  critical: {
    light: { bg: '#FBE4E4', text: '#8E1616', dot: '#B42424', border: '#FBE4E4' },
    dark: { bg: '#3A1515', text: '#FFB4B4', dot: '#FF6B6B', border: '#3A1515' },
  },
  // The "distinguished tier" badge (owner roles, society staff, events). It
  // borrows the ink card surface rather than a second gold accent, so it never
  // competes with the brand orange.
  gold: {
    light: { bg: '#E9E9E4', text: '#14161A', dot: '#14161A', border: '#E9E9E4' },
    dark: { bg: '#272C35', text: '#F0F0EC', dot: '#F0F0EC', border: '#272C35' },
  },
};

export const STATUS_VARIANT_MAP: Record<string, StatusVariant> = {
  // Visitor
  ACTIVE: 'success',
  PENDING: 'warning',
  REVOKED: 'danger',
  EXPIRED: 'neutral',
  REJECTED: 'danger',
  Rejected: 'danger',
  // Billing & Payment
  PAID: 'success',
  UNPAID: 'danger',
  OVERDUE: 'danger',
  VERIFICATION_PENDING: 'warning',
  PENDING_VERIFICATION: 'warning',
  CASH_PENDING: 'warning',
  CASH_PAYMENT_PENDING: 'warning',
  PAY_AT_GATE: 'warning',
  CHECKING: 'info',
  CHECKING_STATUS: 'info',
  PAYMENT_CHECKING: 'info',
  PAYMENT_CONFIRMED: 'success',
  PARTIALLY_PAID: 'warning',
  FAILED: 'danger',
  PAYMENT_FAILED: 'danger',
  CANCELLED: 'neutral',
  PAYMENT_CANCELLED: 'neutral',
  REFUNDED: 'info',
  REFUND_PENDING: 'warning',
  REFUND_IN_PROGRESS: 'info',
  SETTLED: 'success',
  COMPLETED: 'success',
  CONFIRMED: 'success',
  CHECKED_IN: 'info',
  NOT_REQUIRED: 'neutral',
  FREE: 'success',
  SUBMITTED: 'warning',
  SUBMISSION_REJECTED: 'danger',
  UNDER_REVIEW: 'warning',
  REVERSED: 'neutral',
  PROCESSING: 'info',
  PAYMENT_DUE: 'warning',
  // Complaints status
  Open: 'info',
  Assigned: 'warning',
  'In Progress': 'warning',
  Resolved: 'success',
  Closed: 'neutral',
  // Priority
  Low: 'neutral',
  Medium: 'info',
  High: 'warning',
  Critical: 'critical',
  // Notification type
  SUCCESS: 'success',
  WARNING: 'warning',
  ERROR: 'danger',
  INFO: 'info',
};

export function getStatusVariant(status: string): StatusVariant {
  if (!status) return 'neutral';
  const clean = String(status).toUpperCase().trim().replace(/[\s\/-]+/g, '_');
  return STATUS_VARIANT_MAP[clean] || STATUS_VARIANT_MAP[status] || 'neutral';
}

const statusBadgeVariants = cva(
  'inline-flex flex-row items-center justify-center self-start rounded-full',
  {
    variants: {
      size: {
        sm: 'min-h-[1.375rem] gap-1 px-2 py-0.5',
        md: 'min-h-[1.625rem] gap-2 px-3 py-1',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  }
);

const statusBadgeTextVariants = cva('font-bold', {
  variants: {
    size: {
      sm: 'text-micro uppercase tracking-wider',
      md: 'text-2xs tracking-wide',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

function PulsingDot({ color, size }: { color: string; size: 'sm' | 'md' }) {
  const opacity = useSharedValue(1);
  const reduceMotion = useReducedMotion();

  React.useEffect(() => {
    if (reduceMotion) {
      opacity.value = 1;
      return;
    }
    const startPulse = () => {
      opacity.value = withRepeat(
        withSequence(
          withTiming(0.3, { duration: 800 }),
          withTiming(1, { duration: 800 })
        ),
        -1,
        true
      );
    };

    startPulse();

    if (Platform.OS === 'web') {
      return () => cancelAnimation(opacity);
    }

    // Pause the endless pulse while the app is in the background.
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        startPulse();
      } else {
        cancelAnimation(opacity);
        opacity.value = 1;
      }
    });

    return () => {
      sub.remove();
      cancelAnimation(opacity);
    };
  }, [opacity, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const dotSizeClass = size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2';

  return (
    <Animated.View
      className={cn('rounded-full', dotSizeClass)}
      style={[{ backgroundColor: color }, animatedStyle]}
    />
  );
}

/** Resolve a variant's colours for the active theme. */
function resolveStatusColors(variant: StatusVariant, colors: ThemePalette, isDark: boolean): StatusColorSet {
  switch (variant) {
    case 'success':
      return semanticPair(colors.success, colors.successSoft);
    case 'warning':
      return semanticPair(colors.warning, colors.warningSoft);
    case 'danger':
      return semanticPair(colors.danger, colors.dangerSoft);
    case 'info':
      return semanticPair(colors.info, colors.infoSoft);
    case 'neutral':
      return semanticPair(colors.mutedForeground, colors.muted);
    default:
      return isDark ? STATUS_COLORS[variant].dark : STATUS_COLORS[variant].light;
  }
}

const StatusBadge = React.forwardRef<React.ComponentRef<typeof View>, StatusBadgeProps>(
  ({ label, variant = 'neutral', size = 'md', dot = false, className, style, ...props }, ref) => {
    const { colors, isDark } = useTheme();
    const { t, hasKey, translateText } = useTranslation();

    const validVariant = STATUS_COLORS[variant] ? variant : 'neutral';
    const colorConfig = resolveStatusColors(validVariant, colors, isDark);

    const rawLabel = String(label || '').trim();
    if (!rawLabel) {
      return null;
    }

    const cleanUnder = rawLabel.toLowerCase().replace(/[\s\/-]+/g, '_');
    const normalizedKey = `status_${cleanUnder}`;
    const displayLabel = hasKey(normalizedKey)
      ? t(normalizedKey)
      : hasKey(cleanUnder)
      ? t(cleanUnder)
      : translateText(rawLabel);

    return (
      <View
        ref={ref}
        accessible={true}
        accessibilityRole="text"
        accessibilityLabel={props.accessibilityLabel || `Status: ${displayLabel}`}
        className={cn(statusBadgeVariants({ size }), className)}
        style={[{ backgroundColor: colorConfig.bg }, style]}
        {...props}
      >
        {dot && <PulsingDot color={colorConfig.dot} size={size} />}
        <Text
          className={cn(statusBadgeTextVariants({ size }), 'shrink text-center')}
          style={{ color: colorConfig.text }}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {displayLabel}
        </Text>
      </View>
    );
  }
);

StatusBadge.displayName = 'StatusBadge';

export { StatusBadge, statusBadgeVariants, statusBadgeTextVariants };
