import * as React from 'react';
import { View, Pressable, Platform, ScrollView } from 'react-native';
import { cva, type VariantProps } from 'class-variance-authority';
import { Text } from './text';
import { Icon } from './icon';
import { cn } from '../../lib/utils';
import { getStatusSemanticType, getStatusTabStyle } from './statusTabColors';

const tabBarVariants = cva('my-1 flex-row', {
  variants: {
    variant: {
      pill: 'rounded-full bg-muted p-1',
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
        className: 'bg-primary shadow-xs',
      },
      {
        variant: 'pill',
        isActive: false,
        className: 'bg-transparent active:bg-card/50',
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

const tabTextVariants = cva('text-center text-xs', {
  variants: {
    variant: {
      pill: '',
      underline: '',
    },
    isActive: {
      true: 'font-bold',
      false: 'text-muted-foreground font-medium',
    },
  },
  defaultVariants: {
    variant: 'pill',
    isActive: false,
  },
});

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
}

export const TabBar = React.forwardRef<React.ComponentRef<typeof View>, TabBarProps>(
  (
    {
      tabs,
      activeTab,
      onTabChange,
      variant = 'pill',
      scrollable,
      className,
      ...props
    },
    ref
  ) => {
    // Preserve familiar pill treatment, but let dense filters scroll horizontally.
    const isScrollable = tabs.length > 3;

    // Check if the tabs are lifecycle status tabs (ACTIVE, PENDING, EXPIRED, etc.)
    const hasStatusTabs = tabs.some((t) => {
      const s = getStatusSemanticType(t.key || t.label);
      return s !== 'default' && s !== 'all';
    });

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
              onPress={() => onTabChange(tab.key)}
              className={cn(
                tabItemVariants({ variant, isActive }),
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
                        ? 'text-primary-foreground'
                        : 'text-primary'
                      : 'text-muted-foreground'
                  )}
                />
              )}

              <Text
                numberOfLines={1}
                className={cn(
                  tabTextVariants({ variant, isActive }),
                  isActive && (variant === 'pill' ? 'text-primary-foreground' : 'text-foreground'),
                  Platform.select({ web: 'whitespace-nowrap' }),
                  isStatusTab && isActive && statusStyle?.textClass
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
        {...props}
      >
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
