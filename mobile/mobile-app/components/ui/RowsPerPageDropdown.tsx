import React, { useState } from 'react';
import { View, Modal, TouchableOpacity, Pressable } from 'react-native';
import { ChevronDown, Check, X } from 'lucide-react-native';
import { Text } from './text';
import { cn } from '../../lib/utils';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';

export interface RowsPerPageDropdownProps {
  value: number;
  options?: number[];
  onChange: (value: number) => void;
  label?: string;
  className?: string;
}

export const RowsPerPageDropdown: React.FC<RowsPerPageDropdownProps> = ({
  value,
  options = [10, 20, 50, 100],
  onChange,
  label,
  className,
}) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const displayLabel = label ?? t('rows_per_page', 'Rows per page');

  const handleSelect = (opt: number) => {
    onChange(opt);
    setIsOpen(false);
  };

  return (
    <View className={cn('flex-row items-center', className)}>
      {/* Compact Trigger Button */}
      <TouchableOpacity
        onPress={() => setIsOpen(true)}
        activeOpacity={0.7}
        className="min-h-11 flex-row items-center gap-2 rounded-full bg-card px-4 py-2 shadow-xs"
        accessibilityRole="button"
        accessibilityLabel={`${displayLabel}: ${value}`}
      >
        <Text className="text-2xs font-medium text-muted-foreground">
          {displayLabel}
        </Text>
        <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-0.5">
          <Text className="text-xs font-bold text-foreground">
            {value}
          </Text>
          <ChevronDown size={14} color={colors.mutedForeground} />
        </View>
      </TouchableOpacity>

      {/* Dropdown Modal */}
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <Pressable
          accessibilityRole="button"
          className="flex-1 items-center justify-center p-4 active:opacity-70"
          style={{ backgroundColor: colors.overlay }}
          onPress={() => setIsOpen(false)}
        >
          <Pressable
            accessible={false}
            className="w-full max-w-[280px] overflow-hidden rounded-3xl bg-popover p-4 shadow-2xl"
            onPress={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <View className="mb-2 flex-row items-center justify-between">
              <Text className="text-base font-bold tracking-tight text-foreground" accessibilityRole="header">
                {displayLabel}
              </Text>
              <TouchableOpacity
                onPress={() => setIsOpen(false)}
                className="h-8 w-8 items-center justify-center rounded-full bg-muted active:opacity-70"
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <X size={16} color={colors.foreground} />
              </TouchableOpacity>
            </View>

            {/* Options List */}
            <View className="gap-1">
              {options.map((opt) => {
                const isSelected = opt === value;
                return (
                  <TouchableOpacity
                    key={opt}
                    onPress={() => handleSelect(opt)}
                    activeOpacity={0.7}
                    className={cn(
                      'min-h-11 flex-row items-center justify-between rounded-full px-4 py-2',
                      isSelected ? 'bg-primary/10' : 'active:bg-muted'
                    )}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected }}
                    accessibilityLabel={`${opt} rows`}
                  >
                    <Text
                      className={cn(
                        'text-sm',
                        isSelected ? 'font-semibold text-primary-ink' : 'font-medium text-foreground'
                      )}
                    >
                      {opt} {t('rows', 'rows')}
                    </Text>
                    {isSelected && (
                      <Check size={18} color={colors.primaryInk} strokeWidth={2.5} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

export default RowsPerPageDropdown;
