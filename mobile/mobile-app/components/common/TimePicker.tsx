import React, { useState } from 'react';
import { View, Pressable, Platform, Modal, TouchableOpacity, TextInput, KeyboardAvoidingView, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Clock, X, Minus, Plus } from 'lucide-react-native';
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
          <Text className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
            {label}
          </Text>
        )}
        <View className="flex-row items-center rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
          <Clock size={20} className="me-2 text-slate-400" />
          <input
            type="time"
            step="60"
            className="flex-1 bg-transparent border-0 text-base font-semibold text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer py-1 font-sans"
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
        {error && <Text className="mt-1.5 text-xs text-red-500">{error}</Text>}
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

  return (
    <View className={cn('w-full', className)}>
      {Boolean(label) && (
        <Text className="mb-1.5 text-sm font-medium text-foreground">
          {label}
        </Text>
      )}

      <Pressable
        testID="time-picker-pressable"
        className={cn(
          'flex-row items-center rounded-xl border border-border bg-card px-3.5 py-3',
          Boolean(error) && 'border-destructive bg-destructive/5'
        )}
        onPress={handleOpenModal}
      >
        <Clock size={18} className="me-2.5 text-muted-foreground" />
        <Text
          className={cn(
            'flex-1 text-[15px] font-sans',
            isValidDate ? 'font-semibold text-foreground' : 'text-muted-foreground'
          )}
        >
          {isValidDate
            ? value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : placeholder}
        </Text>
      </Pressable>

      {Boolean(error) && <Text className="mt-1 text-xs text-destructive font-medium ms-1">{error}</Text>}

      {/* Interactive Mobile Time Selection Modal */}
      <Modal
        supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1 bg-black/60"
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 16 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View className="bg-card rounded-3xl p-5 w-full max-w-sm border border-border shadow-2xl gap-4">
            {/* Header */}
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-extrabold font-sans text-foreground">
                Select Time
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} className="p-1">
                <X size={18} className="text-muted-foreground" />
              </TouchableOpacity>
            </View>

            {/* Live Time Display */}
            <View className="bg-primary/10 border border-primary/25 rounded-2xl py-3 px-4 flex-row items-center justify-center gap-2">
              <Clock size={18} className="text-primary me-1" />
              <Text className="text-2xl font-black font-mono text-primary">
                {String(selectedHour).padStart(2, '0')}:{String(selectedMinute || '00').padStart(2, '0')}
              </Text>
              <Text className="text-base font-extrabold font-sans text-primary ms-1">
                {selectedAmPm}
              </Text>
            </View>

            {/* Hour Picker */}
            <View className="gap-1.5">
              <Text className="text-xs font-bold font-sans text-muted-foreground">Hour (1 – 12):</Text>
              <View className="flex-row flex-wrap gap-1.5 justify-start">
                {HOURS.map((h) => {
                  const isSelected = selectedHour === h;
                  return (
                    <TouchableOpacity
                      key={h}
                      onPress={() => setSelectedHour(h)}
                      className={cn(
                        'w-10 h-10 rounded-xl items-center justify-center border',
                        isSelected
                          ? 'bg-primary border-primary'
                          : 'bg-secondary border-border'
                      )}
                    >
                      <Text className={cn('text-xs font-bold font-sans', isSelected ? 'text-primary-foreground' : 'text-foreground')}>
                        {h}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Minute Picker */}
            <View className="gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-bold font-sans text-muted-foreground">Minute (00 – 59):</Text>
                <Text className="text-[11px] text-muted-foreground font-medium">Pick or type custom</Text>
              </View>

              {/* Quick Presets */}
              <View className="flex-row gap-2">
                {PRESET_MINUTES.map((m) => {
                  const isSelected = selectedMinute === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setSelectedMinute(m)}
                      className={cn(
                        'flex-1 py-2 rounded-xl items-center justify-center border',
                        isSelected
                          ? 'bg-primary border-primary'
                          : 'bg-secondary border-border'
                      )}
                    >
                      <Text className={cn('text-xs font-bold font-sans', isSelected ? 'text-primary-foreground' : 'text-foreground')}>
                        :{m}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Custom Minute Stepper & Input */}
              <View className="flex-row items-center justify-between bg-muted/30 border border-border rounded-xl p-2 px-3 gap-2">
                <Text className="text-xs font-semibold text-foreground flex-1">
                  Custom Minute:
                </Text>

                <View className="flex-row items-center gap-1.5">
                  <TouchableOpacity
                    onPress={() => handleMinuteStep(-1)}
                    activeOpacity={0.7}
                    className="w-8 h-8 rounded-lg bg-card border border-border items-center justify-center active:bg-muted"
                    accessibilityRole="button"
                    accessibilityLabel="Decrease minute"
                  >
                    <Minus size={14} className="text-foreground" />
                  </TouchableOpacity>

                  <TextInput
                    value={selectedMinute}
                    onChangeText={handleCustomMinuteChange}
                    onBlur={handleCustomMinuteBlur}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="00"
                    placeholderTextColor="#94a3b8"
                    className="w-14 h-8 bg-card border border-border rounded-lg text-center font-mono font-bold text-sm text-foreground p-0"
                  />

                  <TouchableOpacity
                    onPress={() => handleMinuteStep(1)}
                    activeOpacity={0.7}
                    className="w-8 h-8 rounded-lg bg-card border border-border items-center justify-center active:bg-muted"
                    accessibilityRole="button"
                    accessibilityLabel="Increase minute"
                  >
                    <Plus size={14} className="text-foreground" />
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
                    className={cn(
                      'flex-1 py-2.5 rounded-xl items-center justify-center border',
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-secondary border-border'
                    )}
                  >
                    <Text className={cn('text-xs font-extrabold font-sans', isSelected ? 'text-primary-foreground' : 'text-foreground')}>
                      {period}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Confirm CTA */}
            <TouchableOpacity
              onPress={handleConfirmTime}
              className="bg-primary rounded-xl py-3 items-center mt-1 active:opacity-90"
            >
              <Text className="text-primary-foreground font-bold font-sans text-sm">Set Time</Text>
            </TouchableOpacity>
          </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

export default TimePicker;
