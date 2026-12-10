import React from 'react';
import { View, Pressable, Image } from 'react-native';
import { QrCode, ChevronRight } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';
import { getImageUrl } from '@/src/utils/imageUrl';

export interface SettingsProfileBlockProps {
  name: string;
  roleLabel?: string;
  unitId?: string;
  avatarUrl?: string | null;
  avatarLetter?: string;
  onPressProfile?: () => void;
  onPressQr?: () => void;
  className?: string;
}

export const SettingsProfileBlock: React.FC<SettingsProfileBlockProps> = ({
  name,
  roleLabel,
  unitId,
  avatarUrl,
  avatarLetter = 'U',
  onPressProfile,
  onPressQr,
  className,
}) => {
  const { t } = useTranslation();

  return (
    <View
      className={cn(
        'mx-4 mt-4 rounded-3xl bg-card border border-border/60 p-4 shadow-sm',
        className
      )}
    >
      <View className="flex-row items-center gap-3">
        {/* User Info Main Tap Area */}
        <Pressable
          onPress={onPressProfile}
          className="min-w-0 flex-1 flex-row items-center gap-3 active:opacity-75"
          accessibilityRole="button"
          accessibilityLabel={`Profile, ${name}`}
        >
          {/* Large Circular Avatar */}
          <View className="h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
            {avatarUrl && avatarUrl.trim() ? (
              <Image accessible={false} source={{ uri: getImageUrl(avatarUrl) }} className="h-full w-full" resizeMode="cover" />
            ) : (
              <Text skipTranslate className="text-xl font-bold text-secondary-foreground">
                {avatarLetter.toUpperCase()}
              </Text>
            )}
          </View>

          {/* User Info */}
          <View className="flex-1 min-w-0">
            <Text className="text-lg font-bold tracking-tight text-foreground" numberOfLines={1}>
              {name}
            </Text>
            <View className="mt-1 flex-row flex-wrap items-center gap-2">
              {unitId ? (
                <View className="rounded-full bg-primary/10 px-3 py-0.5">
                  <Text className="text-2xs font-bold text-primary-ink">
                    {unitId}
                  </Text>
                </View>
              ) : null}
              {roleLabel ? (
                <Text className="shrink text-xs font-medium text-muted-foreground" numberOfLines={1}>
                  {roleLabel}
                </Text>
              ) : null}
            </View>
          </View>
        </Pressable>

        {/* QR Button & Chevron */}
        <View className="shrink-0 flex-row items-center gap-1">
          {onPressQr ? (
            <Pressable
              onPress={onPressQr}
              className="h-touch w-touch items-center justify-center rounded-full bg-secondary active:opacity-80"
              accessibilityRole="button"
              accessibilityLabel={t('quick_qr_pass', 'Quick Pass QR')}
            >
              <Icon as={QrCode} size={20} className="text-secondary-foreground" />
            </Pressable>
          ) : null}
          <Pressable
            onPress={onPressProfile}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={`Open ${name} settings`}
            className="p-1 active:opacity-60"
          >
            <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
          </Pressable>
        </View>
      </View>
    </View>
  );
};

export default SettingsProfileBlock;
