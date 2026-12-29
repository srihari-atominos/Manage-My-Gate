import React from 'react';
import { Pressable, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { LANGUAGE_OPTIONS, useTranslation } from '@/src/utils/i18n';

/** Each language in its own script, so it can be found by someone who reads only that one. */
export function LanguageSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t, language, setLanguage } = useTranslation();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('select_language', 'Select Language')}>
      <View className="gap-2 pb-4">
        {LANGUAGE_OPTIONS.map((option) => {
          const selected = option.code === language;
          return (
            <Pressable
              key={option.code}
              onPress={() => {
                void setLanguage(option.code);
                onClose();
              }}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              className={cn(
                'min-h-16 flex-row items-center justify-between rounded-2xl border-2 px-4 py-2 active:opacity-70',
                selected ? 'border-primary bg-primary/10' : 'border-transparent bg-sunken'
              )}
            >
              <Text skipTranslate className="text-base leading-7 font-bold text-foreground">
                {option.nativeName}
              </Text>
              {selected ? <Icon as={Check} size={22} className="text-primary-ink" /> : null}
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

export default LanguageSheet;
