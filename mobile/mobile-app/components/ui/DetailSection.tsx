import { Icon } from './icon';
import { Text } from './text';
import { cn } from '../../lib/utils';
import { unlessReducedMotion } from '../../lib/theme/motion';
import { cva } from 'class-variance-authority';
import { ChevronDown } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from '../../src/utils/i18n';

export interface DetailSectionProps {
  title: string;
  iconName?: string;       // Lucide icon name
  children: React.ReactNode;
  collapsible?: boolean;   // can toggle open/close
  defaultExpanded?: boolean; // initial state (default true)
  className?: string;
}

/**
 * A section, not a card. The canvas is plain, so a group is drawn by its
 * header and by the hairlines between its rows — not by a raised rectangle.
 * `border-t` marks where one section ends and the next begins; the first
 * section on a page can drop it with `className="border-t-0 pt-0"`.
 */
const detailSectionVariants = cva(
  'mb-2 border-t border-border px-1 pb-4 pt-5',
  {
    variants: {
      collapsible: {
        true: '',
        false: '',
      },
    },
    defaultVariants: {
      collapsible: false,
    },
  }
);

const DetailSection = React.forwardRef<React.ComponentRef<typeof View>, DetailSectionProps>(
  (
    {
      title,
      iconName,
      children,
      collapsible = false,
      defaultExpanded = true,
      className,
    },
    ref
  ) => {
    const { translateText } = useTranslation();
    const [isExpanded, setIsExpanded] = React.useState(defaultExpanded);
    const rotation = useSharedValue(defaultExpanded ? 0 : -180);

    const toggleExpand = React.useCallback(() => {
      if (!collapsible) return;
      setIsExpanded((prev) => {
        const next = !prev;
        rotation.value = withTiming(next ? 0 : -180, { duration: 200 });
        return next;
      });
    }, [collapsible, rotation]);

    const chevronAnimatedStyle = useAnimatedStyle(() => ({
      transform: [{ rotate: `${rotation.value}deg` }],
    }));

    const IconComponent = iconName
      ? getLucideIcon(iconName)
      : undefined;

    return (
      <View
        ref={ref}
        className={cn(detailSectionVariants({ collapsible }), className)}
      >
        <Pressable
          onPress={toggleExpand}
          disabled={!collapsible}
          className={cn(
            'flex-row items-center gap-2',
            collapsible && 'min-h-touch cursor-pointer active:opacity-70'
          )}
          accessibilityRole={collapsible ? 'button' : undefined}
          accessibilityState={collapsible ? { expanded: isExpanded } : undefined}
        >
          {IconComponent ? (
            <Icon as={IconComponent} size={16} className="text-muted-foreground" />
          ) : null}

          <Text
            className="min-w-0 flex-1 text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-muted-foreground"
            accessibilityRole="header"
          >
            {translateText(title)}
          </Text>

          {collapsible ? (
            <Animated.View style={chevronAnimatedStyle} className="ms-auto">
              <Icon as={ChevronDown} size={20} className="text-muted-foreground" />
            </Animated.View>
          ) : null}
        </Pressable>

        {(!collapsible || isExpanded) && (
          <Animated.View
            entering={collapsible ? unlessReducedMotion(FadeIn.duration(200)) : undefined}
            exiting={collapsible ? unlessReducedMotion(FadeOut.duration(150)) : undefined}
            className="mt-3.5"
          >
            {children}
          </Animated.View>
        )}
      </View>
    );
  }
);

DetailSection.displayName = 'DetailSection';

export { DetailSection, detailSectionVariants };
