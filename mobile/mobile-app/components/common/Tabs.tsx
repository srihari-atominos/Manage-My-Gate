import React from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '../../lib/utils';
import { getStatusUnderlineTabStyle } from '@/components/ui/statusTabColors';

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

export const Tabs = ({
  tabs,
  activeTab,
  onChange,
  className,
  tabClassName,
}: TabsProps) => {
  return (
    <View className={cn('border-b border-border', className)}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 24 }}
        accessibilityRole="tablist"
      >
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          const statusStyle = getStatusUnderlineTabStyle(tab.key || tab.label, isActive);
          return (
            <Pressable
              key={tab.key}
              onPress={() => onChange(tab.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              className={cn(
                'min-h-touch justify-center border-b-2 py-3 active:opacity-70',
                statusStyle.borderClass,
                tabClassName
              )}
            >
              <Text
                skipTranslate
                numberOfLines={1}
                className={cn(
                  'text-xs',
                  isActive ? 'font-bold' : 'font-semibold',
                  statusStyle.textClass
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
