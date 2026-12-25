import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Calendar as CalendarIcon } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { DatePickerModal } from './DatePickerModal';

export interface DatePickerProps {
  label?: string;
  value: Date | null;
  onChange: (date: Date) => void;
  placeholder?: string;
  error?: string;
  className?: string;
  minDate?: Date;
  maxDate?: Date;
}

export const DatePicker = ({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  error,
  className,
  minDate,
  maxDate,
}: DatePickerProps) => {
  const [modalVisible, setModalVisible] = useState(false);
  const isValidDate = value && !isNaN(value.getTime());
  const displayValue = isValidDate
    ? value.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
    : placeholder;

  return (
    <View className={cn('w-full', className)}>
      {Boolean(label) && (
        <Text skipTranslate className="mb-2 text-xs font-semibold text-foreground">
          {label}
        </Text>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}, ${displayValue}` : displayValue}
        className={cn(
          'min-h-[3.25rem] flex-row items-center gap-3 rounded-xl border border-input bg-card px-4 py-3 active:bg-muted',
          Boolean(error) && 'border-danger'
        )}
        onPress={() => setModalVisible(true)}
      >
        <Icon as={CalendarIcon} size={18} className="text-muted-foreground" />
        <Text
          skipTranslate
          numberOfLines={1}
          className={cn(
            'min-w-0 flex-1 text-sm',
            isValidDate ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground'
          )}
        >
          {displayValue}
        </Text>
      </Pressable>

      {Boolean(error) && (
        <Text skipTranslate accessibilityRole="alert" className="ms-1 mt-2 text-2xs font-medium text-danger">
          {error}
        </Text>
      )}

      <DatePickerModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        selectedDate={value}
        onSelectDate={onChange}
        title={label || placeholder}
        minDate={minDate}
        maxDate={maxDate}
      />
    </View>
  );
};

export default DatePicker;
