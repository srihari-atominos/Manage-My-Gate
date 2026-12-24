import React, { useState, useEffect } from 'react';
import {
  View,
  Modal,
  TouchableOpacity,
  Pressable,
  ScrollView,
  useWindowDimensions,
    Platform,
  Switch,
} from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { Text } from './text';
import { Button } from './button';
import { Chip } from '../common/Chip';
import { X, Check, RotateCcw } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { SheetGrabHandle } from './SheetGrabHandle';
import { useTranslation } from '../../src/utils/i18n';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand } from '../../lib/theme/tokens';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';

export interface FilterOption {
  id: string;
  label: string;
  count?: number | string;
  color?: string;
  icon?: any;
  description?: string;
}

export interface FilterCategoryConfig {
  id: string;
  label: string;
  icon?: any;
  type?: 'checkbox' | 'radio' | 'toggle' | 'chips' | 'custom';
  options?: FilterOption[];
  selectedValues?: string[] | string | boolean;
  selectedCount?: number;
  onOptionToggle?: (optionId: string) => void;
  onOptionSelect?: (optionId: string) => void;
  onToggleChange?: (val: boolean) => void;
  renderCustom?: () => React.ReactNode;
}

export interface GlobalFilterPanelProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  categories: FilterCategoryConfig[];
  selectedCategoryId?: string;
  onSelectCategory?: (categoryId: string) => void;
  onApply: () => void;
  onClearAll: () => void;
  totalActiveCount?: number;
  applyLabel?: string;
  clearLabel?: string;
}

export const GlobalFilterPanel: React.FC<GlobalFilterPanelProps> = ({
  visible,
  onClose,
  title = 'Filter by',
  categories = [],
  selectedCategoryId,
  onSelectCategory,
  onApply,
  onClearAll,
  totalActiveCount = 0,
  applyLabel,
  clearLabel = 'Clear all',
}) => {
  const { t, translateText } = useTranslation();
  const { height: screenHeight } = useWindowDimensions();
  const { colors } = useTheme();
  const { sheetMaxWidth } = useResponsive();
  const insets = useSafeAreaInsets();

  // Internal category selection state if not controlled externally
  const [internalSelectedCat, setInternalSelectedCat] = useState<string>(
    categories[0]?.id || ''
  );

  useEffect(() => {
    if (selectedCategoryId) {
      setInternalSelectedCat(selectedCategoryId);
    } else if (categories.length > 0 && !categories.some((c) => c.id === internalSelectedCat)) {
      setInternalSelectedCat(categories[0].id);
    }
  }, [selectedCategoryId, categories]);

  if (!visible) return null;

  const currentCategory =
    categories.find((c) => c.id === internalSelectedCat) || categories[0];

  const handleCategoryPress = (catId: string) => {
    setInternalSelectedCat(catId);
    onSelectCategory?.(catId);
  };

  const panelMaxHeight = Platform.OS === 'web'
    ? Math.min(Math.round(screenHeight * 0.85), 620)
    : Math.round(screenHeight * 0.82);

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      transparent
      statusBarTranslucent={Platform.OS === 'android' ? false : true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingContainer
        style={{ flex: 1 }}
        className="flex-1 items-center justify-end"
      >
        {/* Backdrop */}
        <Pressable
          className="absolute inset-0"
          style={{ backgroundColor: colors.overlay }}
          onPress={onClose}
          accessible={false}
        />

        {/* Two-Pane Filter Panel Container */}
        <View
          style={{ maxHeight: panelMaxHeight, height: panelMaxHeight, maxWidth: sheetMaxWidth ?? '100%' }}
          className="mx-auto w-full flex-col overflow-hidden rounded-t-3xl bg-popover shadow-2xl"
        >
          {/* Top Grab Handle */}
          <SheetGrabHandle onClose={onClose} />

          {/* 1. Header */}
          <View className="w-full flex-row items-center justify-between border-b border-border px-4 pb-3 pt-1">
            <View className="me-2 min-w-0 flex-1 flex-row items-center gap-2">
              <Text
                className="shrink text-lg font-bold tracking-tight text-foreground"
                numberOfLines={1}
                minimumFontScale={0.75}
                accessibilityRole="header"
              >
                {translateText(title)}
              </Text>
              {totalActiveCount > 0 && (
                <View className="min-w-[1.375rem] items-center rounded-full bg-primary px-2 py-0.5">
                  <Text className="text-2xs font-bold text-primary-foreground">
                    {totalActiveCount}
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.7}
              className="h-9 w-9 items-center justify-center rounded-full bg-muted"
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close filter panel"
            >
              <X size={18} color={colors.foreground} />
            </TouchableOpacity>
          </View>

          {/* 2. Two-Pane Body */}
          <View className="flex-1 flex-row">
            {/* Left Pane: Category Navigation List */}
            <View className="w-[36%] max-w-[220px] border-e border-border/60">
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerClassName="py-1"
              >
                {categories.map((category) => {
                  const isSelected = category.id === currentCategory?.id;
                  const CategoryIcon = category.icon;
                  const count =
                    category.selectedCount !== undefined
                      ? category.selectedCount
                      : Array.isArray(category.selectedValues)
                      ? category.selectedValues.length
                      : category.selectedValues && category.selectedValues !== 'ALL' && category.selectedValues !== ''
                      ? 1
                      : 0;

                  return (
                    <TouchableOpacity
                      key={category.id}
                      onPress={() => handleCategoryPress(category.id)}
                      activeOpacity={0.75}
                      className={cn(
                        'relative min-h-[3.25rem] flex-row items-center justify-between border-s-[3px] px-3 py-3',
                        isSelected ? 'border-s-primary bg-primary/10' : 'border-s-transparent bg-transparent'
                      )}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`${category.label} category`}
                    >
                      <View className="me-1 min-w-0 flex-1">
                        <View className="flex-row items-center gap-2">
                          {CategoryIcon && (
                            <CategoryIcon
                              size={16}
                              color={isSelected ? colors.primary : colors.mutedForeground}
                            />
                          )}
                          <Text
                            numberOfLines={2}
                            className={cn(
                              'min-w-0 flex-1 text-xs',
                              isSelected ? 'font-bold text-foreground' : 'font-medium text-muted-foreground'
                            )}
                          >
                            {translateText(category.label)}
                          </Text>
                        </View>
                      </View>

                      {count > 0 && (
                        <View className="h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-primary px-1">
                          <Text className="text-micro font-bold text-primary-foreground">
                            {count}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Right Pane: Option Area for Active Category */}
            <View className="min-w-0 flex-1">
              <ScrollView
                showsVerticalScrollIndicator={true}
                contentContainerClassName="flex-grow gap-2 p-4 pb-8"
                keyboardShouldPersistTaps="handled"
              >
                {/* Category Header Title */}
                <View className="mb-1 flex-row items-center justify-between">
                  <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                    {translateText(currentCategory?.label ? `${currentCategory.label} Options` : 'Options')}
                  </Text>
                </View>

                {/* Custom Content View */}
                {currentCategory?.type === 'custom' && currentCategory.renderCustom ? (
                  currentCategory.renderCustom()
                ) : currentCategory?.type === 'chips' ? (
                  /* Chips Grid */
                  <View className="flex-row flex-wrap gap-2 pt-1">
                    {currentCategory.options?.map((opt) => {
                      const isSelected = Array.isArray(currentCategory.selectedValues)
                        ? currentCategory.selectedValues.includes(opt.id)
                        : currentCategory.selectedValues === opt.id;
                      const OptionIcon = opt.icon;

                      return (
                        <Chip
                          key={opt.id}
                          label={opt.label}
                          icon={OptionIcon}
                          selected={isSelected}
                          onPress={() => {
                            if (currentCategory.onOptionToggle) {
                              currentCategory.onOptionToggle(opt.id);
                            } else if (currentCategory.onOptionSelect) {
                              currentCategory.onOptionSelect(opt.id);
                            }
                          }}
                          className="px-3 py-2"
                        />
                      );
                    })}
                  </View>
                ) : currentCategory?.type === 'toggle' ? (
                  /* Toggle Rows */
                  <View className="gap-2 pt-1">
                    {currentCategory.options?.map((opt) => {
                      const isChecked = Boolean(
                        Array.isArray(currentCategory.selectedValues)
                          ? currentCategory.selectedValues.includes(opt.id)
                          : currentCategory.selectedValues === opt.id || currentCategory.selectedValues === true
                      );

                      return (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() => currentCategory.onOptionToggle?.(opt.id)}
                          activeOpacity={0.7}
                          className={cn(
                            'min-h-[3.25rem] flex-row items-center justify-between rounded-2xl border p-3',
                            isChecked ? 'border-primary/40 bg-primary/10' : 'border-transparent bg-muted'
                          )}
                          accessibilityRole="switch"
                          accessibilityState={{ checked: isChecked }}
                        >
                          <View className="me-2 min-w-0 flex-1">
                            <Text className="text-sm font-semibold text-foreground">
                              {translateText(opt.label)}
                            </Text>
                            {opt.description && (
                              <Text className="mt-0.5 text-2xs text-muted-foreground">
                                {translateText(opt.description)}
                              </Text>
                            )}
                          </View>
                          <Switch
                            accessibilityLabel={translateText(opt.label)}
                            value={isChecked}
                            onValueChange={() => currentCategory.onOptionToggle?.(opt.id)}
                            trackColor={{ false: colors.input, true: colors.primary }}
                            thumbColor={brand.white}
                            ios_backgroundColor={colors.input}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : currentCategory?.type === 'radio' ? (
                  /* Radio Options List */
                  <View className="gap-2 pt-1">
                    {currentCategory?.options?.map((opt) => {
                      const isSelected = currentCategory.selectedValues === opt.id;
                      const OptionIcon = opt.icon;

                      return (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() => currentCategory.onOptionSelect?.(opt.id)}
                          activeOpacity={0.7}
                          className={cn(
                            'min-h-[3rem] flex-row items-center justify-between rounded-2xl border p-3',
                            isSelected ? 'border-primary bg-primary/10' : 'border-transparent bg-muted active:opacity-80'
                          )}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: isSelected }}
                        >
                          <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
                            {/* Radio Circle Indicator */}
                            <View
                              className={cn(
                                'h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] bg-card',
                                isSelected ? 'border-primary' : 'border-input'
                              )}
                            >
                              {isSelected && (
                                <View className="h-2.5 w-2.5 rounded-full bg-primary" />
                              )}
                            </View>

                            {OptionIcon && (
                              <OptionIcon
                                size={16}
                                color={isSelected ? colors.primary : colors.mutedForeground}
                              />
                            )}

                            <Text
                              className={cn(
                                'min-w-0 flex-1 text-sm',
                                isSelected ? 'font-semibold text-foreground' : 'font-medium text-foreground'
                              )}
                            >
                              {translateText(opt.label)}
                            </Text>
                          </View>

                          {opt.count !== undefined && (
                            <Text
                              className={cn(
                                'text-xs',
                                isSelected ? 'font-bold text-primary-ink' : 'font-medium text-muted-foreground'
                              )}
                            >
                              {opt.count}
                            </Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  /* Default: Checkbox Multi-Select Option List */
                  <View className="gap-2 pt-1">
                    {currentCategory?.options?.map((opt) => {
                      const isChecked = Array.isArray(currentCategory?.selectedValues)
                        ? currentCategory.selectedValues.includes(opt.id)
                        : currentCategory?.selectedValues === opt.id;
                      const OptionIcon = opt.icon;

                      return (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() => currentCategory?.onOptionToggle?.(opt.id)}
                          activeOpacity={0.7}
                          className={cn(
                            'min-h-[3rem] flex-row items-center justify-between rounded-2xl border p-3',
                            isChecked ? 'border-primary bg-primary/10' : 'border-transparent bg-muted active:opacity-80'
                          )}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: isChecked }}
                        >
                          <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
                            {/* Square Checkbox Indicator */}
                            <View
                              className={cn(
                                'h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px]',
                                isChecked ? 'border-primary bg-primary' : 'border-input bg-card'
                              )}
                            >
                              {isChecked && <Check size={13} color={colors.onPrimary} strokeWidth={3} />}
                            </View>

                            {OptionIcon && (
                              <OptionIcon
                                size={16}
                                color={isChecked ? colors.primary : colors.mutedForeground}
                              />
                            )}

                            <Text
                              className={cn(
                                'min-w-0 flex-1 text-sm',
                                isChecked ? 'font-semibold text-foreground' : 'font-medium text-foreground'
                              )}
                            >
                              {translateText(opt.label)}
                            </Text>
                          </View>

                          {opt.count !== undefined && (
                            <Text
                              className={cn(
                                'text-xs',
                                isChecked ? 'font-bold text-primary-ink' : 'font-medium text-muted-foreground'
                              )}
                            >
                              {opt.count}
                            </Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </ScrollView>
            </View>
          </View>

          {/* 3. Bottom Action Footer */}
          <View
            className="flex-row items-center justify-between gap-3 border-t border-border px-4 pt-3"
            style={{ paddingBottom: Math.max(insets.bottom, 12) }}
          >
            {/* Clear All Action */}
            <TouchableOpacity
              onPress={onClearAll}
              activeOpacity={0.7}
              className="min-h-touch shrink-0 flex-row items-center gap-2 px-1 py-2"
              accessibilityRole="button"
              accessibilityLabel="Clear all filters"
            >
              <RotateCcw size={16} color={colors.mutedForeground} />
              <Text
                className="text-sm font-semibold text-muted-foreground"
                numberOfLines={1}
                minimumFontScale={0.75}
              >
                {translateText(clearLabel)}
              </Text>
            </TouchableOpacity>

            {/* Apply Action Button */}
            <Button
              variant="default"
              className="min-w-[8rem] flex-row items-center justify-center gap-2 px-4"
              onPress={onApply}
              accessibilityRole="button"
              accessibilityLabel="Apply filters"
            >
              <Check size={18} color={colors.onPrimary} />
              <Text
                className="shrink text-sm font-bold text-primary-foreground"
                numberOfLines={1}
                minimumFontScale={0.75}
              >
                {applyLabel ||
                  (totalActiveCount > 0
                    ? `${t('apply', 'Apply')} (${totalActiveCount})`
                    : t('apply', 'Apply'))}
              </Text>
            </Button>
          </View>
        </View>
      </KeyboardAvoidingContainer>
    </Modal>
  );
};

export default GlobalFilterPanel;
