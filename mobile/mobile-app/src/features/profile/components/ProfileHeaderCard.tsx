import React from 'react';
import { View, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { Text } from '@/components/ui/text';
import { Avatar } from '@/components/common/Avatar';
import { useTranslation } from '@/src/utils/i18n';
import { Building2, Camera, Home } from 'lucide-react-native';
import { getImageUrl } from '@/src/utils/imageUrl';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme';

export interface ProfileHeaderCardProps {
  name: string;
  email?: string;
  phone?: string;
  unitName?: string;
  roleName?: string;
  communityName?: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  avatarFallback?: string;
  status?: string;
  className?: string;
  onAvatarPress?: () => void;
  onBannerPress?: () => void;
  onUnitPress?: () => void;
  showCameraBadge?: boolean;
  isAvatarLoading?: boolean;
}

/** A compact, editable profile hero which leaves the account fields below it. */
export const ProfileHeaderCard = ({
  name,
  unitName,
  roleName = 'Resident',
  avatarUrl,
  bannerUrl,
  avatarFallback,
  className,
  onAvatarPress,
  onBannerPress,
  onUnitPress,
  showCameraBadge = false,
  isAvatarLoading = false,
}: ProfileHeaderCardProps) => {
  const { t, tRole } = useTranslation();
  const { colors } = useTheme();
  const initialLetter = avatarFallback || (name ? name.charAt(0).toUpperCase() : 'U');
  const resolvedAvatarUrl = avatarUrl ? getImageUrl(avatarUrl) : null;
  // Without an uploaded banner the hero sits on a calm tinted surface.
  const resolvedBannerUrl = bannerUrl ? getImageUrl(bannerUrl) : null;

  const avatar = (size: number) => (
    <>
      <Avatar
        source={resolvedAvatarUrl ? { uri: resolvedAvatarUrl } : null}
        fallback={initialLetter}
        size="xl"
        style={{ width: size, height: size, borderRadius: size / 2 }}
        className="border-4 border-background bg-primary shadow-sm"
        fallbackClassName="text-3xl text-primary-foreground"
      />
      {isAvatarLoading ? (
        <View className="absolute inset-0 items-center justify-center rounded-full bg-navy/50">
          <ActivityIndicator size="small" color={colors.onNavy} />
        </View>
      ) : showCameraBadge ? (
        <View className="absolute bottom-0 right-0 size-8 items-center justify-center rounded-full border-2 border-background bg-primary shadow-sm">
          <Camera size={15} color={colors.onPrimary} strokeWidth={2.3} />
        </View>
      ) : null}
    </>
  );

  const details = (
    <>
      <Text
        className="text-xl font-extrabold tracking-tight text-foreground"
        accessibilityRole="header"
        numberOfLines={1}
      >
        {name}
      </Text>
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        {unitName ? (
          <TouchableOpacity
            onPress={onUnitPress}
            disabled={!onUnitPress}
            activeOpacity={0.7}
            hitSlop={10}
            className="flex-row items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1"
            accessibilityRole={onUnitPress ? 'button' : 'none'}
            accessibilityLabel={onUnitPress ? t('switch_unit', 'Switch villa unit') : unitName}
          >
            <Building2 size={13} color={colors.primary} />
            <Text className="text-xs font-bold text-primary-ink">{unitName}</Text>
          </TouchableOpacity>
        ) : null}
        <View className="flex-row items-center gap-1.5">
          <Home size={13} color={colors.mutedForeground} />
          <Text className="text-xs font-semibold text-muted-foreground">{tRole(roleName, roleName)}</Text>
        </View>
      </View>
    </>
  );

  // No uploaded banner: a compact identity card, with no empty banner area.
  if (!resolvedBannerUrl && !onBannerPress) {
    return (
      <View className={cn('flex-row items-center gap-3.5 rounded-3xl bg-card border border-border/40 px-4 py-3.5', className)}>
        <TouchableOpacity
          onPress={onAvatarPress}
          disabled={!onAvatarPress || isAvatarLoading}
          activeOpacity={0.85}
          accessibilityRole={onAvatarPress ? 'button' : 'none'}
          accessibilityLabel={t('change_profile_photo', 'Change profile photo')}
        >
          {avatar(64)}
        </TouchableOpacity>
        <View className="min-w-0 flex-1 gap-1.5">{details}</View>
      </View>
    );
  }

  return (
    <View className={cn('relative pb-2', className)}>
      <TouchableOpacity
        activeOpacity={0.9}
        disabled={!onBannerPress}
        onPress={onBannerPress}
        accessibilityRole={onBannerPress ? 'button' : 'none'}
        accessibilityLabel={onBannerPress ? 'Change profile banner' : undefined}
        className="relative h-36 overflow-hidden rounded-3xl bg-secondary"
      >
        {resolvedBannerUrl ? (
          <Image
            accessible={false}
            source={{ uri: resolvedBannerUrl }}
            className="absolute inset-0 w-full h-full"
            resizeMode="cover"
          />
        ) : null}
        {onBannerPress && (
          <View className="absolute right-3 top-3 size-11 items-center justify-center rounded-full bg-navy/50">
            <Camera size={18} color={colors.onNavy} strokeWidth={2.1} />
          </View>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onAvatarPress}
        disabled={!onAvatarPress || isAvatarLoading}
        activeOpacity={0.85}
        className="absolute left-5 top-24"
        accessibilityRole={onAvatarPress ? 'button' : 'none'}
        accessibilityLabel={t('change_profile_photo', 'Change profile photo')}
      >
        {avatar(96)}
      </TouchableOpacity>

      <View className="gap-2 px-1 pt-14">{details}</View>
    </View>
  );
};

export default ProfileHeaderCard;
