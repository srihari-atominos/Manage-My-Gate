import React from 'react';
import { View } from 'react-native';
import { CheckCircle2, QrCode, RefreshCcw, ScanFace } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTranslation } from '@/src/utils/i18n';

/** Only face matching is down. Says so, says the rest still works, and offers the QR scanner. */
export function FaceScanUnavailable({ onRetry, onUseQr }: { onRetry: () => void; onUseQr?: () => void }) {
  const { t } = useTranslation();
  return (
    <View accessibilityRole="alert" className="w-full gap-4 rounded-3xl bg-card p-5 shadow-lg">
      <View className="flex-row items-start gap-3">
        <View className="size-12 items-center justify-center rounded-full bg-warning-soft">
          <Icon as={ScanFace} size={24} className="text-warning" />
        </View>
        <View className="min-w-0 flex-1 gap-1">
          <Text skipTranslate className="text-lg leading-8 font-bold text-foreground">
            {t('face_down_title', "Face scan isn't available")}
          </Text>
          <Text skipTranslate className="text-sm leading-6 text-muted-foreground">
            {t('face_down_help', 'Scan the QR code or type the pass code instead.')}
          </Text>
        </View>
      </View>
      <View className="flex-row items-center gap-2 rounded-2xl bg-sunken px-3 py-2">
        <Icon as={CheckCircle2} size={18} className="text-success" />
        <Text skipTranslate className="min-w-0 flex-1 text-sm leading-6 font-semibold text-foreground">
          {t('face_down_rest_ok', 'You are online. Everything else is working.')}
        </Text>
      </View>
      <View className="gap-3">
        {onUseQr ? (
          <Button onPress={onUseQr} className="h-14 flex-row gap-2 rounded-2xl">
            <Icon as={QrCode} size={18} className="text-primary-foreground" />
            <Text className="text-base leading-7 font-bold text-primary-foreground">{t('use_qr_instead', 'Use QR Scan')}</Text>
          </Button>
        ) : null}
        <Button variant="outline" onPress={onRetry} className="h-14 flex-row gap-2 rounded-2xl">
          <Icon as={RefreshCcw} size={18} className="text-foreground" />
          <Text className="text-base leading-7 font-semibold text-foreground">{t('try_again', 'Try Again')}</Text>
        </Button>
      </View>
    </View>
  );
}
