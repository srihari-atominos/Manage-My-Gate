import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { motion } from '@/lib/theme/tokens';

export interface ExpandableItemProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  defaultExpanded?: boolean;
}

export const ExpandableItem = ({
  title,
  subtitle,
  children,
  defaultExpanded = false,
}: ExpandableItemProps) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  // In a real app, you'd use a measurement technique for exact height animation
  // Here we use a simpler opacity/display toggle structure with Reanimated
  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: withTiming(expanded ? 1 : 0, { duration: motion.duration.fast }),
    };
  });

  return (
    <View className="mb-3 overflow-hidden rounded-2xl bg-card border border-border shadow-xs">
      <Pressable
        onPress={() => setExpanded(!expanded)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        className="min-h-touch flex-row items-center justify-between gap-3 p-4 active:bg-muted"
      >
        <View className="min-w-0 flex-1">
          <Text skipTranslate className="text-sm font-bold text-foreground">
            {title}
          </Text>
          {Boolean(subtitle) && (
            <Text skipTranslate className="mt-0.5 text-xs font-medium text-muted-foreground">
              {subtitle}
            </Text>
          )}
        </View>
        <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
          {expanded ? (
            <Icon as={ChevronUp} size={16} className="text-muted-foreground" />
          ) : (
            <Icon as={ChevronDown} size={16} className="text-muted-foreground" />
          )}
        </View>
      </Pressable>

      {expanded && (
        <Animated.View style={animatedStyle} className="border-t border-border p-4 pt-3">
          {children}
        </Animated.View>
      )}
    </View>
  );
};

export interface ExpandableCardListProps {
  items: {
    id: string;
    title: string;
    subtitle?: string;
    content: React.ReactNode;
  }[];
  className?: string;
}

export const ExpandableCardList = ({
  items,
  className,
}: ExpandableCardListProps) => {
  return (
    <View className={cn('w-full', className)}>
      {items.map((item) => (
        <ExpandableItem key={item.id} title={item.title} subtitle={item.subtitle}>
          {item.content}
        </ExpandableItem>
      ))}
    </View>
  );
};
