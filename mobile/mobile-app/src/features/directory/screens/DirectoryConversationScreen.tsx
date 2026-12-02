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
import { ReportNoteModal } from '../components/ReportNoteModal';
import { getBlockedResidentIds, blockResident, unblockResident } from '../utils/blockStorage';
import { submitContentReport } from '../services/contentReportService';

export interface DirectoryConversationScreenProps {
  conversationId: string;
}

export function DirectoryConversationScreen({ conversationId }: DirectoryConversationScreenProps) {
  useDirectorySocket();
  const { user } = useAuth();
  const currentUserId = user?.id || (user as any)?._id;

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
      `${participant?.name || 'This resident'} will no longer be able to appear in your chats, and their messages will be hidden.`,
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
      return <CheckCheck size={14} className="text-primary" />;
    }
    if (msg.status === 'delivered') {
      return <CheckCheck size={14} className="text-muted-foreground" />;
    }
    return <Check size={14} className="text-muted-foreground" />;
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
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="p-2"
              accessibilityRole="button"
              accessibilityLabel="Report conversation"
            >
              <Flag size={18} className="text-muted-foreground" />
            </TouchableOpacity>
            {!isBlocked ? (
              <TouchableOpacity
                onPress={handleBlock}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                className="p-2"
                accessibilityRole="button"
                accessibilityLabel="Block resident"
              >
                <UserX size={18} className="text-muted-foreground" />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : undefined
      }
    >
      <View className="flex-1 bg-background">
        {/* Messages List */}
        <FlatList
          data={isBlocked ? [] : messages}
          keyExtractor={(item) => item._id || item.id || Math.random().toString()}
          renderItem={({ item }) => {
            const isMe = (item.senderId?._id || item.senderId || (item as any).sender) === currentUserId;
            return (
              <View
                className={`mb-3 max-w-[80%] ${
                  isMe ? 'self-end items-end' : 'self-start items-start'
                }`}
              >
                <View
                  className={`rounded-2xl px-4 py-2.5 ${
                    isMe
                      ? 'bg-primary text-primary-foreground rounded-tr-none'
                      : 'bg-muted/60 border border-border/40 rounded-tl-none'
                  }`}
                >
                  <Text
                    className={`text-sm ${
                      isMe ? 'text-primary-foreground font-medium' : 'text-foreground font-normal'
                    }`}
                  >
                    {item.text}
                  </Text>
                </View>
                <View className="flex-row items-center gap-1 mt-1 px-1">
                  <Text className="text-[10px] text-muted-foreground">
                    {item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </Text>
                  {isMe && renderStatusIcon(item)}
                </View>
              </View>
            );
          }}
          contentContainerClassName="px-4 pt-4 pb-4"
          inverted={false}
          keyboardShouldPersistTaps="handled"
        />

        {isBlocked ? (
          <View className="p-3 border-t border-border/40 bg-card flex-row items-center justify-between gap-2">
            <Text className="flex-1 text-xs text-muted-foreground">
              You have blocked this resident. Their messages are hidden.
            </Text>
            <Button variant="outline" size="sm" onPress={handleUnblock}>
              Unblock
            </Button>
          </View>
        ) : (
        /* Keyboard Safe Input Bar */
        <View className="p-3 border-t border-border/40 bg-card flex-row items-center gap-2">
          <Input
            value={inputMessage}
            onChangeText={setInputMessage}
            placeholder="Type a message..."
            className="flex-1 bg-background border-border text-foreground text-sm h-11 px-4 rounded-xl"
          />
          <Button
            variant="default"
            size="default"
            onPress={handleSend}
            disabled={sending || !inputMessage.trim()}
            loading={sending}
            leftIcon={Send}
            className="h-11 rounded-xl px-4"
          >
            Send
          </Button>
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
