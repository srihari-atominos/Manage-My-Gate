import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  FlatList,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useDirectoryMessaging } from '../hooks/useDirectoryMessaging';
import { useDirectorySocket } from '../hooks/useDirectorySocket';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { Message } from '../types/messagingTypes';
import { Send, Check, CheckCheck, Flag, UserX } from 'lucide-react-native';
import { Alert } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { enter, useResponsive, useTheme } from '@/lib/theme';
import { ReportNoteModal } from '../components/ReportNoteModal';
import { getBlockedResidentIds, blockResident, unblockResident } from '../utils/blockStorage';
import { submitContentReport } from '../services/contentReportService';

import { useTranslation } from '@/src/utils/i18n';
import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface DirectoryConversationScreenProps {
  conversationId: string;
}

export function DirectoryConversationScreen({ conversationId }: DirectoryConversationScreenProps) {
  useDirectorySocket();
  const { t } = useTranslation();
  const { user } = useAuth();
  const currentUserId = user?.id || (user as any)?._id;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { isTablet, gutter } = useResponsive();
  const columnStyle = {
    width: '100%' as const,
    alignSelf: 'center' as const,
    paddingHorizontal: gutter,
  };

  const {
    activeConversation,
    messages,
    loading,
    sending,
    loadMessages,
    markRead,
    onSendQuickMessage,
  } = useDirectoryMessaging();

  const [inputMessage, setInputMessage] = useState('');
  // Guideline 1.2: users can report objectionable messages and block abusive users.
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getBlockedResidentIds().then((ids) => {
      if (active) setBlockedIds(ids);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (conversationId) {
      loadMessages(conversationId);
      markRead(conversationId);
    }
  }, [conversationId, loadMessages, markRead]);

  const participant = activeConversation?.participants?.find(
    (p: any) => (p._id || p.id) !== currentUserId
  );

  const participantId = participant ? String(participant._id || participant.id || '') : '';
  const isBlocked = Boolean(participantId) && blockedIds.includes(participantId);
  const lastIncoming = [...(messages || [])]
    .reverse()
    .find((m: any) => (m.senderId?._id || m.senderId || m.sender) !== currentUserId);

  const handleBlock = useCallback(() => {
    if (!participantId) return;
    Alert.alert(
      'Block this resident?',
      t(
        'chat_block_body',
        '{name} will no longer be able to appear in your chats, and their messages will be hidden.',
        { name: participant?.name || t('this_resident', 'This resident') }
      ),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => setBlockedIds(await blockResident(participantId)),
        },
      ]
    );
  }, [participantId, participant?.name]);

  const handleUnblock = useCallback(async () => {
    if (participantId) setBlockedIds(await unblockResident(participantId));
  }, [participantId]);

  const handleReportSubmitted = async (reason: string, shouldBlock: boolean): Promise<boolean> => {
    try {
      await submitContentReport({
        contentType: 'DIRECT_MESSAGE',
        contentId: String(conversationId),
        authorId: participantId || undefined,
        authorName: participant?.name,
        excerpt: lastIncoming?.text,
        reason,
        feature: 'COMMUNITY_DIRECTORY',
      });
    } catch {
      Alert.alert('Report Not Sent', 'We could not send your report. Please check your connection and try again.');
      return false;
    }
    if (shouldBlock && participantId) setBlockedIds(await blockResident(participantId));
    Alert.alert(
      'Report Submitted',
      'Thank you. This conversation has been reported to the Nahom moderation team for review. We enforce a strict zero-tolerance policy for objectionable or abusive content.'
    );
    return true;
  };

  const handleSend = async () => {
    if (isBlocked) return;
    if (!inputMessage.trim()) return;
    const textToSend = inputMessage.trim();
    setInputMessage('');
    const receiverId = participant?._id || participant?.id;
    await onSendQuickMessage(textToSend, { userId: receiverId, id: receiverId } as any);
  };

  const renderStatusIcon = (msg: Message) => {
    if (msg.status === 'read') {
      return <CheckCheck size={14} color={colors.primaryInk} />;
    }
    if (msg.status === 'delivered') {
      return <CheckCheck size={14} color={colors.mutedForeground} />;
    }
    return <Check size={14} color={colors.mutedForeground} />;
  };

  return (
    <ScreenShell
      title={participant?.name || 'Community Chat'}
      subtitle={participant?.role ? participant.role.toUpperCase() : 'Resident'}
      iconName="MessageSquare"
      showBackButton={true}
      hideBottomNav={true}
      headerRight={
        participantId ? (
          <View className="flex-row items-center gap-1">
            <TouchableOpacity
              onPress={() => setReportOpen(true)}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              className="h-10 w-10 items-center justify-center rounded-full"
              accessibilityRole="button"
              accessibilityLabel="Report conversation"
            >
              <Flag size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
            {!isBlocked ? (
              <TouchableOpacity
                onPress={handleBlock}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                className="h-10 w-10 items-center justify-center rounded-full"
                accessibilityRole="button"
                accessibilityLabel="Block resident"
              >
                <UserX size={18} color={colors.mutedForeground} />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : undefined
      }
    >
      <View className="flex-1 bg-background">
        {/* Messages List */}
        <FlatList {...screenScrollProps}
          data={isBlocked ? [] : messages}
          keyExtractor={(item) => item._id || item.id || Math.random().toString()}
          renderItem={({ item, index }) => {
            const isMe = (item.senderId?._id || item.senderId || (item as any).sender) === currentUserId;
            return (
              <Animated.View
                entering={index <= 8 ? enter.rise(index) : undefined}
                className={`mb-3 max-w-[80%] ${
                  isMe ? 'items-end self-end' : 'items-start self-start'
                }`}
              >
                <View
                  className={`rounded-3xl px-4 py-3 ${
                    isMe
                      ? 'rounded-br-md bg-primary'
                      : 'rounded-bl-md bg-card shadow-xs'
                  }`}
                >
                  <Text
                    className={`text-sm font-medium leading-snug ${
                      isMe ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    {item.text}
                  </Text>
                </View>
                <View className="mt-1 flex-row items-center gap-1 px-2">
                  <Text className="text-2xs font-medium text-muted-foreground">
                    {item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </Text>
                  {isMe && renderStatusIcon(item)}
                </View>
              </Animated.View>
            );
          }}
          contentContainerStyle={[columnStyle, { paddingTop: 16, paddingBottom: 16 }]}
          keyboardShouldPersistTaps="handled"
          inverted={false}
        />

        {isBlocked ? (
          <View
            className="bg-card pt-3 shadow-md"
            style={{ paddingBottom: Math.max(insets.bottom, 12) }}
          >
          <View style={columnStyle} className="flex-row items-center justify-between gap-3">
            <Text className="min-w-0 flex-1 text-xs font-medium text-muted-foreground">
              You have blocked this resident. Their messages are hidden.
            </Text>
            <Button variant="outline" size="sm" onPress={handleUnblock}>
              Unblock
            </Button>
          </View>
          </View>
        ) : (
        /* Keyboard Safe Input Bar */
        <View
          className="bg-card pt-3 shadow-md"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
        <View style={columnStyle} className="flex-row items-center gap-2">
          <Input
            value={inputMessage}
            onChangeText={setInputMessage}
            placeholder="Type a message..."
            className="h-12 min-w-0 flex-1 rounded-full border-transparent bg-muted px-4 text-sm text-foreground"
          />
          <Button
            variant="default"
            size="default"
            onPress={handleSend}
            disabled={sending || !inputMessage.trim()}
            loading={sending}
            leftIcon={Send}
            className="px-4"
          >
            Send
          </Button>
        </View>
        </View>
        )}
      </View>

      {reportOpen ? (
        <ReportNoteModal
          visible
          noteId={String(conversationId)}
          authorName={participant?.name || 'Resident'}
          authorUserId={participantId}
          noteContent={lastIncoming?.text || ''}
          contentNoun="conversation"
          onClose={() => setReportOpen(false)}
          onReportSubmitted={handleReportSubmitted}
        />
      ) : null}
    </ScreenShell>
  );
}

export default DirectoryConversationScreen;
