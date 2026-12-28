import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, Pressable, Platform, Modal, TouchableOpacity, TextInput } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Clock, X, Minus, Plus } from 'lucide-react-native';
import Animated from 'react-native-reanimated';
import { useTheme } from '@/lib/theme/useTheme';
import { enter } from '@/lib/theme/motion';
import { cn } from '../../lib/utils';

export interface TimePickerProps {
  label?: string;
  value: Date | null;
  onChange: (date: Date) => void;
  placeholder?: string;
  error?: string;
  className?: string;
}

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const PRESET_MINUTES = ['00', '15', '30', '45'];

export const TimePicker = ({
  label,
  value,
  onChange,
  placeholder = 'Select time',
  error,
  className,
}: TimePickerProps) => {
  const { colors } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);
  const isValidDate = value && !isNaN(value.getTime());

  // Web platform rendering with direct styled native HTML time input
  if (Platform.OS === 'web') {
    const formattedWebValue = isValidDate
      ? `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`
      : '';

    return (
      <View className={cn('w-full', className)}>
        {label && (
          <Text className="mb-2 text-xs font-semibold text-foreground">
            {label}
          </Text>
        )}
        <View className="min-h-[3.25rem] flex-row items-center gap-3 rounded-xl border border-input bg-card px-4 py-2">
          <Icon as={Clock} size={18} className="text-muted-foreground" />
          <input
            type="time"
            step="60"
            className="flex-1 bg-transparent border-0 text-sm font-semibold text-foreground focus:outline-none cursor-pointer py-1"
            value={formattedWebValue}
            onChange={(e) => {
              if (e.target.value) {
                const [h, m] = e.target.value.split(':').map(Number);
                const newDate = isValidDate ? new Date(value) : new Date();
                newDate.setHours(h, m, 0, 0);
                onChange(newDate);
              }
            }}
          />
        </View>
        {error && <Text className="ms-1 mt-2 text-2xs font-medium text-danger">{error}</Text>}
      </View>
    );
  }

  // Native Mobile Time Selector Modal
  const currentHour = isValidDate ? (value.getHours() % 12 || 12) : 9;
  const currentMinuteStr = isValidDate ? String(value.getMinutes()).padStart(2, '0') : '00';
  const currentAmPm = isValidDate ? (value.getHours() >= 12 ? 'PM' : 'AM') : 'AM';

  const [selectedHour, setSelectedHour] = useState(currentHour);
  const [selectedMinute, setSelectedMinute] = useState(currentMinuteStr);
  const [selectedAmPm, setSelectedAmPm] = useState(currentAmPm);

  const handleOpenModal = () => {
    if (isValidDate) {
      setSelectedHour(value.getHours() % 12 || 12);
      setSelectedMinute(String(value.getMinutes()).padStart(2, '0'));
      setSelectedAmPm(value.getHours() >= 12 ? 'PM' : 'AM');
    }
    setModalVisible(true);
  };

  const handleMinuteStep = (delta: number) => {
    setSelectedMinute((prev) => {
      const current = parseInt(prev || '0', 10);
      const next = (current + delta + 60) % 60;
      return String(next).padStart(2, '0');
    });
  };

  const handleCustomMinuteChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (!cleaned) {
      setSelectedMinute('');
      return;
    }
    const num = parseInt(cleaned, 10);
    if (num >= 0 && num <= 59) {
      setSelectedMinute(cleaned.length === 1 ? cleaned : String(num).padStart(2, '0'));
    }
  };

  const handleCustomMinuteBlur = () => {
    const num = parseInt(selectedMinute || '0', 10);
    const clamped = Math.min(59, Math.max(0, isNaN(num) ? 0 : num));
    setSelectedMinute(String(clamped).padStart(2, '0'));
  };

  const handleConfirmTime = () => {
    let hour24 = selectedHour;
    if (selectedAmPm === 'PM' && hour24 < 12) hour24 += 12;
    if (selectedAmPm === 'AM' && hour24 === 12) hour24 = 0;

    const minuteNum = parseInt(selectedMinute || '0', 10);
    const clampedMinute = Math.min(59, Math.max(0, isNaN(minuteNum) ? 0 : minuteNum));

    const newDate = isValidDate ? new Date(value) : new Date();
    newDate.setHours(hour24, clampedMinute, 0, 0);
    onChange(newDate);
    setModalVisible(false);
  };

  const displayValue = isValidDate
    ? value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : placeholder;
  const optionClass = (isSelected: boolean) =>
    cn('items-center justify-center rounded-full', isSelected ? 'bg-primary' : 'bg-muted');
  const optionTextClass = (isSelected: boolean) =>
    cn('text-xs font-bold', isSelected ? 'text-primary-foreground' : 'text-foreground');

  return (
    <View className={cn('w-full', className)}>
      {Boolean(label) && (
        <Text className="mb-2 text-xs font-semibold text-foreground">
          {label}
        </Text>
      )}

      <Pressable
        testID="time-picker-pressable"
        accessibilityRole="button"
        className={cn(
          'min-h-[3.25rem] flex-row items-center gap-3 rounded-xl border border-input bg-card px-4 py-3 active:bg-muted',
          Boolean(error) && 'border-danger'
        )}
        onPress={handleOpenModal}
      >
        <Icon as={Clock} size={18} className="text-muted-foreground" />
        <Text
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
        <Text accessibilityRole="alert" className="ms-1 mt-2 text-2xs font-medium text-danger">
          {error}
        </Text>
      )}

      {/* Interactive Mobile Time Selection Modal */}
      <Modal
        supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingContainer
        keyboardGap={16}
          className="flex-1 items-center justify-center p-4"
          style={{ backgroundColor: colors.overlay }}
        >
          <Animated.View entering={enter.pop()} className="w-full max-w-[480px] gap-4 rounded-3xl bg-popover p-5 shadow-2xl">
            {/* Header */}
            <View className="flex-row items-center justify-between">
              <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">
                Select Time
              </Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                className="-me-2 h-touch w-touch items-center justify-center rounded-full"
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Icon as={X} size={20} className="text-muted-foreground" />
              </TouchableOpacity>
            </View>

            {/* Live Time Display */}
            <View className="flex-row items-end justify-center gap-2 rounded-2xl bg-secondary px-4 py-4">
              <Text
                className="text-3xl font-extrabold tracking-tight text-foreground"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {String(selectedHour).padStart(2, '0')}:{String(selectedMinute || '00').padStart(2, '0')}
              </Text>
              <Text className="mb-1 text-sm font-bold text-primary-ink">
                {selectedAmPm}
              </Text>
            </View>

            {/* Hour Picker */}
            <View className="gap-2">
              <Text className="text-xs font-semibold text-muted-foreground">Hour (1 – 12):</Text>
              <View className="-m-1 flex-row flex-wrap">
                {HOURS.map((h) => {
                  const isSelected = selectedHour === h;
                  return (
                    <View key={h} className="w-1/6 p-1">
                      <TouchableOpacity
                        onPress={() => setSelectedHour(h)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        className={cn('h-11', optionClass(isSelected), 'min-h-[2.75rem] justify-center')}
                      >
                        <Text className={optionTextClass(isSelected)}>
                          {h}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Minute Picker */}
            <View className="gap-2">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-xs font-semibold text-muted-foreground">Minute (00 – 59):</Text>
                <Text className="text-2xs font-medium text-muted-foreground">Pick or type custom</Text>
              </View>

              {/* Quick Presets */}
              <View className="flex-row gap-2">
                {PRESET_MINUTES.map((m) => {
                  const isSelected = selectedMinute === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setSelectedMinute(m)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      className={cn('h-11 flex-1', optionClass(isSelected), 'min-h-[2.75rem] justify-center')}
                    >
                      <Text className={optionTextClass(isSelected)}>
                        :{m}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Custom Minute Stepper & Input */}
              <View className="flex-row items-center justify-between gap-2 rounded-full bg-muted p-2 ps-4">
                <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground">
                  Custom Minute:
                </Text>

                <View className="flex-row items-center gap-2">
                  <TouchableOpacity
                    onPress={() => handleMinuteStep(-1)}
                    activeOpacity={0.7}
                    className="h-10 w-11 items-center justify-center rounded-full bg-card min-w-[2.75rem]"
                    hitSlop={{ top: 2, bottom: 2, left: 2 }}
                    accessibilityRole="button"
                    accessibilityLabel="Decrease minute"
                  >
                    <Icon as={Minus} size={16} className="text-foreground" />
                  </TouchableOpacity>

                  <TextInput
                    accessibilityLabel={"Custom Minute"}
                    value={selectedMinute}
                    onChangeText={handleCustomMinuteChange}
                    onBlur={handleCustomMinuteBlur}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="00"
                    placeholderTextColor={colors.subtle}
                    className="h-10 w-14 rounded-full bg-card p-0 text-center text-sm font-bold text-foreground"
                    style={{ fontVariant: ['tabular-nums'] }}
                  />

                  <TouchableOpacity
                    onPress={() => handleMinuteStep(1)}
                    activeOpacity={0.7}
                    className="h-10 w-11 items-center justify-center rounded-full bg-card min-w-[2.75rem]"
                    hitSlop={{ top: 2, bottom: 2, right: 2 }}
                    accessibilityRole="button"
                    accessibilityLabel="Increase minute"
                  >
                    <Icon as={Plus} size={16} className="text-foreground" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* AM/PM Toggle */}
            <View className="flex-row gap-2">
              {['AM', 'PM'].map((period) => {
                const isSelected = selectedAmPm === period;
                return (
                  <TouchableOpacity
                    key={period}
                    onPress={() => setSelectedAmPm(period)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    className={cn('h-touch flex-1', optionClass(isSelected))}
                  >
                    <Text className={optionTextClass(isSelected)}>
                      {period}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Confirm CTA */}
            <Button onPress={handleConfirmTime} className="mt-1">
              Set Time
            </Button>
          </Animated.View>
        </KeyboardAvoidingContainer>
      </Modal>
    </View>
  );
};

export default TimePicker;
