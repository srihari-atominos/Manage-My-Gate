import React from 'react';
import { ScrollView, View } from 'react-native';
import { Building2, ChevronRight, Home, Truck, type LucideIcon } from 'lucide-react-native';
import { BackButton } from '@/components/ui/BackButton';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { PressableScale } from '@/lib/theme/motion';
import { useTranslation } from '@/src/utils/i18n';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import type { PassPurpose, PassPurposeInfo } from '../../utils/passPurpose';

const ICONS: Record<PassPurpose, LucideIcon> = { COMMUNITY: Building2, RESIDENT: Home, OUTSIDE: Truck };

interface Props {
  choices: PassPurposeInfo[];
  onPick: (choice: PassPurposeInfo) => void;
  onBack: () => void;
}

/** First step of a new pass: who it is for. */
export function PassPurposePicker({ choices, onPick, onBack }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const contentStyle = useFormContentStyle();
  return (
    <View className="flex-1 bg-background">
      <View className="flex-row items-center gap-3 px-4 pb-3" style={{ paddingTop: Math.max(insets.top, 12) + 4 }}>
        <BackButton onPress={onBack} accessibilityLabel={t('go_back', 'Go back')} />
        <Text skipTranslate accessibilityRole="header" numberOfLines={1} className="min-w-0 flex-1 text-xl font-extrabold tracking-tight text-foreground">
          {t('create_pass', 'Create Pass')}
        </Text>
      </View>
      <ScrollView contentContainerClassName="gap-4 p-4 pb-10" contentContainerStyle={contentStyle} showsVerticalScrollIndicator={false}>
        {choices.length > 0 ? (
          <View className="gap-1 pb-1">
            <Text className="text-2xl font-bold text-foreground">Who is this pass for?</Text>
            <Text className="text-base text-muted-foreground">Tap one to continue.</Text>
          </View>
        ) : (
          <Text className="py-10 text-center text-base text-muted-foreground">Your role cannot make passes yet. Ask your community admin.</Text>
        )}
        {choices.map((choice) => (
          <PressableScale
            key={choice.purpose}
            onPress={() => onPick(choice)}
            accessibilityRole="button"
            testID={`pass-purpose-${choice.purpose}`}
          >
            <View className="flex-row items-center gap-4 rounded-3xl border border-border-strong bg-card px-4 py-5">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                <Icon as={ICONS[choice.purpose]} size={28} className="text-primary-ink" />
              </View>
              <View className="min-w-0 flex-1 gap-1">
                <Text className="text-lg font-bold text-foreground">{choice.title}</Text>
                <Text className="text-base text-foreground">{choice.note}</Text>
                <Text className="text-sm text-muted-foreground">{choice.examples}</Text>
              </View>
              <Icon as={ChevronRight} size={22} className="text-muted-foreground" />
            </View>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
}
