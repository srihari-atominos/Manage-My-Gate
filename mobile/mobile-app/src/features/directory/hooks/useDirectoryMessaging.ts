import { useState, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '@/src/store/store';
import {
  fetchConversations,
  getOrCreateConversation,
  fetchMessages,
  sendDirectoryMessage,
  markConversationRead,
  setActiveConversation,
} from '../store/directoryMessagingSlice';
import { DirectoryMember } from '../types/directoryTypes';
import { CONTEXTUAL_QUICK_MESSAGES, getLocalizedQuickMessages } from '../types/messagingTypes';
import { useTranslation } from '@/src/utils/i18n';
import { useRouter } from '@/src/utils/safeRouter';

export const useDirectoryMessaging = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { t } = useTranslation();

  const {
    conversations,
    activeConversation,
    messages,
    loading,
    sending,
    error,
  } = useSelector((state: RootState) => (state as any).directoryMessaging);

  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<DirectoryMember | null>(null);

  const handleOpenQuickMessage = useCallback((member: DirectoryMember) => {
    setSelectedMember(member);
    setQuickSheetOpen(true);
  }, []);

  const handleSendQuickMessage = useCallback(
    async (text: string, memberOverride?: DirectoryMember) => {
      const targetMember = memberOverride || selectedMember;
      if (!targetMember || !text.trim()) return;

      const res = await dispatch(
        sendDirectoryMessage({
          receiverId: targetMember.userId || targetMember.id,
          text: text.trim(),
          messageType: 'QUICK_INTERACTION',
        })
      );

      if (sendDirectoryMessage.fulfilled.match(res)) {
        setQuickSheetOpen(false);
        setSelectedMember(null);
      }
    },
    [dispatch, selectedMember]
  );
  const handleOpenConversation = useCallback(
    async (member: DirectoryMember) => {
      const targetUserId = member.userId || member.id;
      const res = await dispatch(getOrCreateConversation(targetUserId));
      if (getOrCreateConversation.fulfilled.match(res)) {
        const conv = res.payload;
        if (conv?._id || conv?.id) {
          router.push(`/(resident)/directory/conversation/${conv._id || conv.id}` as any);
        }
      }
    },
    [dispatch, router]
  );

  const getQuickOptions = useCallback(() => {
    const localized = getLocalizedQuickMessages(t);
    if (!selectedMember) return localized.default;
    if (selectedMember.role === 'guard' || selectedMember.role === 'security') {
      return [...localized.guard, ...localized.default];
    }
    return localized.default;
  }, [selectedMember, t]);

  // Stable identities: screens list these in effect dependencies.
  const loadConversations = useCallback(() => dispatch(fetchConversations()), [dispatch]);
  const loadMessages = useCallback((convId: string) => dispatch(fetchMessages(convId)), [dispatch]);
  const markRead = useCallback((convId: string) => dispatch(markConversationRead(convId)), [dispatch]);
  const clearActiveConversation = useCallback(() => dispatch(setActiveConversation(null)), [dispatch]);

  return {
    conversations,
    activeConversation,
    messages,
    loading,
    sending,
    error,
    quickSheetOpen,
    setQuickSheetOpen,
    selectedMember,
    onOpenQuickMessage: handleOpenQuickMessage,
    onSendQuickMessage: handleSendQuickMessage,
    onOpenConversation: handleOpenConversation,
    quickOptions: getQuickOptions(),
    loadConversations,
    loadMessages,
    markRead,
    clearActiveConversation,
  };
};

export default useDirectoryMessaging;
