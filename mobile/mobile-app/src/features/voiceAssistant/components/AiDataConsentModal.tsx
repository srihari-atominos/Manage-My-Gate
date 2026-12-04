import React from 'react';
import { View, ScrollView, TouchableOpacity, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { ShieldCheck, Sparkles } from 'lucide-react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme/useTheme';

export interface AiDataConsentModalProps {
  visible: boolean;
  onAgree: () => void;
  onDecline: () => void;
}

/**
 * Disclosure + explicit permission prompt shown before the AI Assistant is used for the first time
 * (App Store Review Guideline 5.1.2(i) - sharing personal data with third-party AI).
 */
export function AiDataConsentModal({ visible, onAgree, onDecline }: AiDataConsentModalProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const openPrivacyPolicy = () => {
    const legalBase = Platform.OS === 'ios' ? 'https://nahom.e3esg.com' : 'https://managemygate.e3esg.com';
    void WebBrowser.openBrowserAsync(`${legalBase}/privacy-policy`);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onDecline}
      title={t('ai_consent_title', 'Before you use the AI Assistant')}
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-4 pb-6">
        <View className="flex-row items-start gap-3 rounded-2xl bg-secondary p-3.5">
          <View className="h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy">
            <Sparkles size={18} color={colors.primary} />
          </View>
          <Text className="flex-1 text-xs font-medium leading-snug text-foreground">
            {t(
              'ai_consent_intro',
              'The Nahom AI Assistant is powered by Google Gemini, a third-party AI service. To answer you, your voice and text requests are sent to Google, both directly from your device and through Nahom’s servers.'
            )}
          </Text>
        </View>

        <View className="gap-2">
          <Text className="text-sm font-bold text-foreground">
            {t('ai_consent_what_title', 'What is shared')}
          </Text>
          <Text className="text-xs font-medium leading-snug text-muted-foreground">
            {'• '}
            {t('ai_consent_what_1', 'What you say or type to the assistant (voice audio and its transcript, or text).')}
          </Text>
          <Text className="text-xs font-medium leading-snug text-muted-foreground">
            {'• '}
            {t(
              'ai_consent_what_2',
              'Community information needed to answer, such as your name, unit, amenities, bookings, visitor passes and dues.'
            )}
          </Text>
        </View>

        <View className="gap-2">
          <Text className="text-sm font-bold text-foreground">
            {t('ai_consent_use_title', 'How it is used')}
          </Text>
          <Text className="text-xs font-medium leading-snug text-muted-foreground">
            {t(
              'ai_consent_use_body',
              'Only to generate the assistant’s replies and carry out actions you ask for. It is not used for advertising or tracking. You can stop using the assistant at any time, and the rest of the app works without it.'
            )}
          </Text>
        </View>

        <TouchableOpacity
          onPress={openPrivacyPolicy}
          accessibilityRole="link"
          className="min-h-touch flex-row items-center gap-2 self-start"
        >
          <ShieldCheck size={16} color={colors.primaryInk} />
          <Text className="text-xs font-semibold text-primary-ink underline">
            {t('ai_consent_privacy_link', 'Read the Privacy Policy')}
          </Text>
        </TouchableOpacity>

        <View className="flex-row gap-2.5 pt-2">
          <Button variant="outline" className="flex-1" onPress={onDecline}>
            {t('not_now', 'Not Now')}
          </Button>
          <Button variant="default" className="flex-1" onPress={onAgree}>
            {t('agree_and_continue', 'Agree & Continue')}
          </Button>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

export default AiDataConsentModal;
