import { splitRequiredLabel } from './requiredLabel';
import React, { useState } from 'react';
import { getImageUrl } from '@/src/utils/imageUrl';
import {
  View,
  Text,
  Pressable,
  Modal,
  FlatList,
  ScrollView,
  TextInput as RNTextInput,
  Image,
} from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { ChevronDown, Check, AlertCircle, Search } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { useTranslation } from '../../src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface DropdownOption {
  label: string;
  value: string;
  /** Optional thumbnail and secondary line for richer option sheets. */
  imageUrl?: string | null;
  description?: string;
}

export interface DropdownSelectProps {
  label?: string;
  required?: boolean;
  options: DropdownOption[];
  value: string | null;
  onValueChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  /** Taller trigger with larger text, for forms filled in standing up. */
  large?: boolean;
  helperText?: string;
  className?: string;
  inline?: boolean;
  accordion?: boolean;
  searchable?: boolean;
}

export const DropdownSelect = ({
  label,
  required = false,
  options,
  value,
  onValueChange,
  placeholder = 'Select an option',
  error,
  large = false,
  helperText,
  className,
  inline = false,
  accordion = false,
  searchable = true,
}: DropdownSelectProps) => {
  const { translateText, t } = useTranslation();
  const { colors } = useTheme();
  const { sheetMaxWidth } = useResponsive();
  const insets = useSafeAreaInsets();
  const [modalVisible, setModalVisible] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const isInline = inline || accordion;

  const selectedOption = options.find((opt) => opt.value === value);

  const handlePress = () => {
    if (inline) {
      setIsOpen(!isOpen);
    } else {
      setSearchQuery('');
      setModalVisible(true);
    }
  };

  const filteredOptions = options.filter((opt) => {
    const rawLabel = opt.label || '';
    const localizedLabel = translateText(rawLabel);
    return (
      rawLabel.toLowerCase().includes(searchQuery.toLowerCase()) ||
      localizedLabel.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <View
      className={cn('w-full relative', className)}
      style={inline && isOpen ? { zIndex: 1000 } : undefined}
    >
      {Boolean(label) && (
        <Text className={cn('mb-2 font-semibold text-foreground', large ? 'text-sm leading-6' : 'text-xs')}>
          {splitRequiredLabel(translateText(label || ''), required).text}
          {splitRequiredLabel(label, required).isRequired ? (
            <Text className="font-semibold text-danger"> *</Text>
          ) : null}
        </Text>
      )}

      <Pressable
        className={cn(
          'min-h-[3.25rem] flex-row items-center justify-between gap-2 rounded-2xl border border-input bg-card px-4 py-3 active:bg-muted',
          large && 'min-h-16',
          (modalVisible || isOpen) && !error && 'border-[1.5px] border-primary',
          Boolean(error) && 'border-[1.5px] border-danger'
        )}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={label ? `${translateText(label || '')}: ${translateText(selectedOption?.label || placeholder)}` : translateText(placeholder)}
      >
        <Text
          numberOfLines={1}
          className={cn(
            'min-w-0 flex-1 font-medium',
            large ? 'text-base leading-7' : 'text-sm',
            selectedOption ? 'text-foreground' : 'text-muted-foreground'
          )}
          style={selectedOption ? undefined : { color: colors.subtle }}
        >
          {selectedOption ? translateText(selectedOption.label) : translateText(placeholder)}
        </Text>
        <ChevronDown size={20} color={colors.mutedForeground} />
      </Pressable>

      {Boolean(error) && (
        <View className="mt-2 ms-0.5 flex-row items-center gap-2" accessibilityRole="alert">
          <AlertCircle size={14} color={colors.danger} />
          <Text className="min-w-0 flex-1 text-xs font-medium text-danger">{translateText(error || '')}</Text>
        </View>
      )}

      {!error && Boolean(helperText) && (
        <Text className="mt-2 ms-0.5 text-xs font-medium text-muted-foreground">{translateText(helperText || '')}</Text>
      )}

      {/* Inline Dropdown List overlay */}
      {isInline && isOpen && (
        <View
          className="absolute left-0 right-0 z-[1000] mt-1 overflow-hidden rounded-2xl bg-popover shadow-lg"
          style={{
            top: '100%',
            maxHeight: 200,
            elevation: 5,
          }}
        >
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {options.length === 0 ? (
              <View className="items-center justify-center px-4 py-4">
                <Text className="font-sans text-sm text-muted-foreground">{t('no_options_available', 'No options available')}</Text>
              </View>
            ) : (
              options.map((item) => {
                const isSelected = item.value === value;
                return (
                  <Pressable
                    key={item.value}
                    className={cn(
                      'min-h-touch flex-row items-center justify-between gap-2 px-4 py-3 active:bg-muted',
                      isSelected && 'bg-primary/10'
                    )}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      onValueChange(item.value);
                      setIsOpen(false);
                    }}
                  >
                    <Text
                      className={cn(
                        'min-w-0 flex-1 font-sans text-sm',
                        isSelected ? 'font-semibold text-primary-ink' : 'font-medium text-foreground'
                      )}
                    >
                      {translateText(item.label)}
                    </Text>
                    {isSelected && <Check size={16} color={colors.primaryInk} />}
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      )}

      {/* Full Sheet Modal Dropdown for standard (non-inline) usage */}
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
        visible={modalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingContainer
          style={{ flex: 1 }}
        >
          <View className="flex-1 items-center justify-end" style={{ backgroundColor: colors.overlay }}>
            <Pressable
              className="absolute bottom-0 left-0 right-0 top-0 active:opacity-70"
              onPress={() => setModalVisible(false)}
              accessible={false}
            />
            <View
              className="max-h-[75%] w-full rounded-t-3xl bg-popover px-4 pt-3 shadow-2xl"
              style={{ maxWidth: sheetMaxWidth }}
            >
              <View className="mb-3 h-1 w-10 self-center rounded-full bg-border" />
              <Text
                className="mb-3 text-center text-lg font-bold tracking-tight text-foreground"
                accessibilityRole="header"
              >
                {label ? translateText(label) : t('select_option', 'Select Option')}
              </Text>

              {/* In-modal search bar when options > 5 */}
              {(searchable || options.length > 5) && (
                <View className="mb-3 min-h-[3rem] flex-row items-center gap-3 rounded-full bg-muted px-4">
                  <Search size={20} color={colors.mutedForeground} />
                  <RNTextInput
                    accessibilityLabel={t('search_options', 'Search options...')}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder={t('search_options', 'Search options...')}
                    placeholderTextColor={colors.subtle}
                    className="h-full min-w-0 flex-1 p-0 text-sm font-medium text-foreground"
                    style={{ outlineStyle: 'none' } as any}
                  />
                </View>
              )}

              <FlatList
                data={filteredOptions}
                keyExtractor={(item, index) => {
                  if (item && typeof item === 'object') {
                    if (typeof item.value === 'string' || typeof item.value === 'number') {
                      return String(item.value);
                    }
                    if (typeof item.label === 'string' && item.label) {
                      return `${item.label}-${index}`;
                    }
                  }
                  return `opt-${index}`;
                }}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={() => (
                  <View className="items-center justify-center py-8">
                    <Text className="font-sans text-sm text-muted-foreground">{t('no_options_found', 'No options found')}</Text>
                  </View>
                )}
                renderItem={({ item }) => {
                  const isSelected = item.value === value;
                  return (
                    <Pressable
                      className={cn(
                        'mb-1 min-h-[3rem] flex-row items-center justify-between rounded-2xl px-4 py-3 active:bg-muted',
                        isSelected && 'bg-primary/10'
                      )}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => {
                        onValueChange(item.value);
                        setModalVisible(false);
                      }}
                    >
                      <View className="me-3 min-w-0 flex-1 flex-row items-center">
                        {item.imageUrl ? (
                          <Image accessible={false} source={{ uri: getImageUrl(item.imageUrl) }} className="me-3 h-10 w-10 rounded-full bg-muted" />
                        ) : null}
                        <View className="min-w-0 flex-1">
                          <Text
                            className={cn(
                              'font-sans text-sm',
                              isSelected ? 'font-semibold text-primary-ink' : 'font-medium text-foreground'
                            )}
                            numberOfLines={1}
                          >
                            {translateText(item.label)}
                          </Text>
                          {item.description ? (
                            <Text className="mt-0.5 font-sans text-xs text-muted-foreground" numberOfLines={2}>
                              {translateText(item.description)}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      {isSelected && <Check size={20} color={colors.primaryInk} />}
                    </Pressable>
                  );
                }}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
              />
            </View>
          </View>
        </KeyboardAvoidingContainer>
      </Modal>
    </View>
  );
};
