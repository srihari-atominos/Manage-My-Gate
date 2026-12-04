import React from 'react';
import { View, Pressable } from 'react-native';
import { Globe, ChevronRight } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';

export interface LanguageSelectorProps {
  currentLanguage: string;
  onPress: () => void;
  className?: string;
  isLast?: boolean;
}

export const LanguageSelector = ({
  currentLanguage,
  onPress,
  className,
  isLast = false,
}: LanguageSelectorProps) => {
  const { t } = useTranslation();

  return (
    <>
      <Pressable
        onPress={onPress}
        className={cn(
          'min-h-14 flex-row items-center justify-between px-4 py-3 active:bg-muted',
          className
        )}
        accessibilityRole="button"
        accessibilityLabel={`${t('language', 'Language')}, ${currentLanguage}`}
      >
        <View className="flex-row items-center flex-1 min-w-0">
          <View className="me-3 h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Icon as={Globe} size={18} className="text-primary" />
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
              {t('language', 'Language')}
            </Text>
            <Text skipTranslate className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>
              {currentLanguage}
            </Text>
          </View>
        </View>
        <Icon as={ChevronRight} size={18} className="text-muted-foreground shrink-0 ms-2" />
      </Pressable>
      {!isLast && <View className="ms-[68px] h-px bg-border/60" />}
    </>
  );
};

export default LanguageSelector;
