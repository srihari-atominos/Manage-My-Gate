import React from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '../../lib/utils';

export interface TabItem {
  key: string;
  label: string;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (key: string) => void;
  className?: string;
  tabClassName?: string;
}

/** Horizontally scrolling pill tabs: orange with a navy label when active. */
export const Tabs = ({
  tabs,
  activeTab,
  onChange,
  className,
  tabClassName,
}: TabsProps) => {
  return (
    <View className={cn('py-2', className)}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        accessibilityRole="tablist"
      >
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <Pressable
              key={tab.key}
              onPress={() => onChange(tab.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              hitSlop={{ top: 4, bottom: 4 }}
              className={cn(
                'min-h-9 items-center justify-center rounded-full px-4 active:opacity-80',
                isActive ? 'bg-chip' : 'border border-border bg-card',
                tabClassName
              )}
            >
              <Text
                skipTranslate
                numberOfLines={1}
                className={cn(
                  'text-xs',
                  isActive ? 'font-bold text-chip-foreground' : 'font-semibold text-muted-foreground'
                )}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};
