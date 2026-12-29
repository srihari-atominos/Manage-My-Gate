import * as React from 'react';
import { View, Pressable, Platform, ScrollView } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { motion } from '../../lib/theme/tokens';
import { haptics } from '../../lib/theme/haptics';
import { useReducedMotion } from '../../lib/theme/motion';
import { cva, type VariantProps } from 'class-variance-authority';
import { Text } from './text';
import { Icon } from './icon';
import { cn } from '../../lib/utils';
import { getStatusSemanticType, getStatusTabStyle } from './statusTabColors';

// The segmented control: a white rail carrying one ink pill. The selected
// segment is the darkest thing on the screen, so it is never in doubt.
const tabBarVariants = cva('my-1 flex-row', {
  variants: {
    variant: {
      pill: 'rounded-full bg-chip-track border border-border p-1.5 shadow-sm',
      underline: 'border-b border-border',
    },
  },
  defaultVariants: {
    variant: 'pill',
  },
});

const tabItemVariants = cva(
  cn(
    'relative flex-1 flex-row items-center justify-center px-2',
    Platform.select({ web: 'cursor-pointer select-none transition-colors' })
  ),
  {
    variants: {
      variant: {
        pill: 'min-h-[2.5rem] rounded-full py-2',
        underline: '-mb-px min-h-touch border-b-2 py-3',
      },
      isActive: {
        true: '',
        false: '',
      },
    },
    compoundVariants: [
      {
        variant: 'pill',
        isActive: true,
        // No fill here: on an equal-width rail a single indicator slides
        // behind the items instead (see SlidingIndicator). The fallback
        // branches below re-add it where the rail cannot be measured.
        className: '',
      },
      {
        variant: 'pill',
        isActive: false,
        className: 'bg-transparent active:bg-muted',
      },
      {
        variant: 'underline',
        isActive: true,
        className: 'border-primary',
      },
      {
        variant: 'underline',
        isActive: false,
        className: 'border-transparent active:bg-muted',
      },
    ],
    defaultVariants: {
      variant: 'pill',
      isActive: false,
    },
  }
);

const tabTextVariants = cva('text-center text-sm', {
  variants: {
    variant: {
      pill: '',
      underline: '',
    },
    isActive: {
      true: 'font-bold',
      false: 'text-muted-foreground font-semibold',
    },
  },
  defaultVariants: {
    variant: 'pill',
    isActive: false,
  },
});

/** `p-1.5` on the rail in `tabBarVariants`, in px. */
const RAIL_PADDING = 6;

export interface TabItem {
  key: string;
  label: string;
  badge?: number;
  icon?: any;
}

export interface TabBarProps extends VariantProps<typeof tabBarVariants> {
  tabs: TabItem[];
  activeTab: string;
  onTabChange: (key: string) => void;
  variant?: 'pill' | 'underline';
  scrollable?: boolean;
  className?: string;
  /** e.g. a taller line for scripts with marks above and below. */
  textClassName?: string;
}

/**
 * The one ink pill, moving. On an equal-width rail the selected segment is a
 * single element that springs from one slot to the next, so the eye follows
 * the selection instead of seeing it blink somewhere else.
 */
const SlidingIndicator: React.FC<{ count: number; index: number; railWidth: number }> = ({
  count,
  index,
  railWidth,
}) => {
  const reduceMotion = useReducedMotion();
  const slotWidth = count > 0 ? railWidth / count : 0;
  const x = useSharedValue(index * slotWidth);

  React.useEffect(() => {
    const target = index * slotWidth;
    x.value = reduceMotion ? target : withSpring(target, motion.spring.gentle);
  }, [index, slotWidth, reduceMotion, x]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  if (slotWidth <= 0) return null;

  return (
    <Animated.View
      pointerEvents="none"
      className="absolute rounded-full bg-chip shadow-md"
      // Absolute children sit against the parent's padding edge, so the rail's
      // own padding has to be applied here by hand.
      style={[
        { left: RAIL_PADDING, top: RAIL_PADDING, bottom: RAIL_PADDING, width: slotWidth },
        style,
      ]}
    />
  );
};

export const TabBar = React.forwardRef<React.ComponentRef<typeof View>, TabBarProps>(
  (
    {
      tabs,
      activeTab,
      onTabChange,
      variant = 'pill',
      scrollable,
      className,
      textClassName,
      ...props
    },
    ref
  ) => {
    // Preserve familiar pill treatment, but let dense filters scroll horizontally.
    const isScrollable = tabs.length > 3;
    const [railWidth, setRailWidth] = React.useState(0);
    const activeIndex = Math.max(0, tabs.findIndex((t) => t.key === activeTab));

    // Check if the tabs are lifecycle status tabs (ACTIVE, PENDING, EXPIRED, etc.)
    const hasStatusTabs = tabs.some((t) => {
      const s = getStatusSemanticType(t.key || t.label);
      return s !== 'default' && s !== 'all';
    });

    // The indicator can only slide where every slot is the same width and no
    // segment paints its own status colour.
    const slides = variant === 'pill' && !isScrollable && !hasStatusTabs && tabs.length > 0;

    const handleTabChange = React.useCallback(
      (key: string) => {
        if (key !== activeTab) haptics.select();
        onTabChange(key);
      },
      [activeTab, onTabChange]
    );

    const renderTabs = () => tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          const hasBadge = typeof tab.badge === 'number' && tab.badge > 0;
          const semantic = getStatusSemanticType(tab.key || tab.label);
          const isStatusTab = hasStatusTabs && semantic !== 'default';
          const statusStyle = isStatusTab ? getStatusTabStyle(tab.key || tab.label, isActive) : null;
          const TabIcon = tab.icon;

          return (
            <Pressable
              key={tab.key}
              onPress={() => handleTabChange(tab.key)}
              className={cn(
                tabItemVariants({ variant, isActive }),
                !slides && variant === 'pill' && isActive && !isStatusTab && 'bg-chip shadow-md',
                isScrollable && variant === 'pill' && 'min-w-[3.5rem] flex-none shrink-0 px-4 py-2',
                Platform.select({ web: isScrollable ? 'whitespace-nowrap shrink-0' : undefined }),
                isStatusTab && variant === 'pill' && isActive && `border ${statusStyle?.containerClass} shadow-none`, 'min-h-[2.75rem] justify-center', 'active:opacity-70')}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              {TabIcon && (
                <Icon
                  as={TabIcon}
                  size={16}
                  className={cn(
                    'me-2 shrink-0',
                    isActive
                      ? isStatusTab
                        ? statusStyle?.textClass
                        : variant === 'pill'
                        ? 'text-chip-foreground'
                        : 'text-primary'
                      : 'text-muted-foreground'
                  )}
                />
              )}

              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                className={cn(
                  tabTextVariants({ variant, isActive }),
                  isActive && (variant === 'pill' ? 'text-chip-foreground' : 'text-foreground'),
                  Platform.select({ web: 'whitespace-nowrap' }),
                  isStatusTab && isActive && statusStyle?.textClass,
                  textClassName
                )}
              >
                {tab.label}
              </Text>

              {hasBadge && (
                <View className="ms-2 h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-destructive px-1">
                  <Text className="text-center text-micro font-bold text-destructive-foreground">
                    {tab.badge! > 99 ? '99+' : tab.badge}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        });

    return (
      <View
        ref={ref}
        className={cn(tabBarVariants({ variant }), className)}
        onLayout={
          slides
            ? (e) => setRailWidth(e.nativeEvent.layout.width - RAIL_PADDING * 2)
            : undefined
        }
        {...props}
      >
        {slides ? (
          <SlidingIndicator count={tabs.length} index={activeIndex} railWidth={railWidth} />
        ) : null}
        {isScrollable ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="flex-1"
            contentContainerClassName="items-center gap-1"
          >
            {renderTabs()}
          </ScrollView>
        ) : renderTabs()}
      </View>
    );
  }
);

TabBar.displayName = 'TabBar';

export { tabBarVariants, tabItemVariants, tabTextVariants };
export default TabBar;
