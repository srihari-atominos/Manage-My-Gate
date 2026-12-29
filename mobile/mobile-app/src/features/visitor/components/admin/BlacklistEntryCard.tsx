import React from 'react';
import { Image, View } from 'react-native';
import { formatRelativeTime } from '@/components/ui/ListCard';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { IconButton } from '@/components/common/IconButton';
import { ShieldAlert, Trash2 } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';
import { getImageUrl } from '@/src/utils/imageUrl';

export interface BlacklistEntry {
  _id: string;
  visitorName: string;
  reason: string;
  phone?: string;
  idProofNumber?: string;
  photoUrl?: string;
  createdAt?: string;
}

export interface BlacklistEntryCardProps {
  entry: BlacklistEntry;
  onRemovePress: (id: string) => void;
}

/**
 * BlacklistEntryCard Component
 * Record panel for Security Blacklist items: ShieldAlert indicator, restriction badge
 * and a destructive remove action.
 */
export function BlacklistEntryCard({
  entry,
  onRemovePress,
}: BlacklistEntryCardProps) {
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();
  const subtitleParts: string[] = [];
  if (entry.reason) subtitleParts.push(`${t('reason', 'Reason')}: ${entry.reason}`);
  if (entry.phone) subtitleParts.push(`${t('ph', 'Ph')}: ${entry.phone}`);
  if (entry.idProofNumber) subtitleParts.push(`${t('id', 'ID')}: ${entry.idProofNumber}`);

  return (
    <View className="gap-3 rounded-2xl bg-card border border-border p-4 shadow-xs">
      <View className="flex-row items-center gap-3">
        {entry.photoUrl ? (
          <Image
            source={{ uri: getImageUrl(entry.photoUrl) }}
            className="h-11 w-11 shrink-0 rounded-full bg-muted"
            resizeMode="cover"
            accessibilityLabel={entry.visitorName}
          />
        ) : (
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-danger-soft">
            <ShieldAlert size={20} color={colors.danger} />
          </View>
        )}
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-sm font-bold text-foreground">
            {translateText(entry.visitorName)}
          </Text>
          <Text numberOfLines={2} className="mt-0.5 text-xs font-medium text-muted-foreground">
            {translateText(subtitleParts.join(' • '))}
          </Text>
        </View>
        <StatusBadge label={t('restricted', 'RESTRICTED')} variant="danger" size="sm" />
      </View>

      <View className="flex-row items-center justify-between gap-3 border-t border-border pt-3">
        <Text numberOfLines={2} className="min-w-0 flex-1 text-2xs font-medium text-muted-foreground">
          {entry.createdAt ? formatRelativeTime(entry.createdAt, t) : ''}
        </Text>
        <IconButton
          icon={Trash2}
          variant="destructive"
          size="sm"
          onPress={(e: any) => {
            e?.stopPropagation?.();
            onRemovePress(entry._id);
          }}
          accessibilityLabel={t('blacklist_remove_named', 'Remove {name} from blacklist', { name: entry.visitorName })}
        />
      </View>
    </View>
  );
}

export default BlacklistEntryCard;
