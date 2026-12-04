import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { CommunityNote } from '../types/communityNoteTypes';
import { formatExpirationCountdown } from '../hooks/useCommunityNote';
import { MessageSquareCode } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';

export interface DirectoryPulseNoteProps {
  note: CommunityNote;
  showCountdown?: boolean;
  isMyNote?: boolean;
}

export const DirectoryPulseNote = ({
  note,
  showCountdown = true,
  isMyNote = false,
}: DirectoryPulseNoteProps) => {
  const { colors } = useTheme();
  if (!note || !note.text) return null;

  return (
    <View className="my-2 rounded-2xl bg-primary/10 p-3">
      <View className="mb-1 flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-1.5">
          <MessageSquareCode size={14} color={colors.primary} />
          <Text className="text-micro font-bold uppercase tracking-widest text-primary-ink">
            {isMyNote ? 'MY COMMUNITY NOTE' : 'COMMUNITY NOTE'}
          </Text>
        </View>
        {showCountdown && note.expiresAt && (
          <Text className="text-2xs font-medium text-muted-foreground">
            {formatExpirationCountdown(note.expiresAt)}
          </Text>
        )}
      </View>
      <Text className="text-sm font-semibold leading-snug text-foreground">
        {note.emoji ? `${note.emoji} ` : ''}{note.text}
      </Text>
    </View>
  );
};

export default DirectoryPulseNote;
