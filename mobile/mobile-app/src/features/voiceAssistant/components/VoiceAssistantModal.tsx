import React, { useState, useRef, useEffect } from 'react';
import { View, ScrollView, TextInput, Pressable, Modal } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { RootState } from '@/src/store/store';
import { checkIsAdmin } from '@/src/utils/rbac';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useKeyboard } from '@/components/layout/useKeyboard';
import { useTheme } from '@/lib/theme';
import { unlessReducedMotion } from '@/lib/theme/motion';
import {
  Mic,
  MicOff,
  PhoneOff,
  Sparkles,
  Compass,
  RefreshCw,
  Square,
  MessageSquare,
  SquarePen,
  ChevronDown,
  ArrowUp,
  AudioLines,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';
import { VoiceWaveform } from './VoiceWaveform';
import { VoiceAssistantChatBubble } from './VoiceAssistantChatBubble';
import { VoicePersonalitySelectorSheet } from './VoicePersonalitySelectorSheet';
import { AIThinkingIndicator } from './AIThinkingIndicator';
import { DictationBar } from './DictationBar';
import { speechRecognitionService } from '../services/speechRecognitionService';
import { AiDataConsentModal } from './AiDataConsentModal';
import { grantAiConsent, hasAiConsent, peekAiConsent } from '../utils/aiConsent';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn } from 'react-native-reanimated';

const VoiceAssistantModalContent: React.FC = () => {
  const user = useSelector((state: RootState) => state.auth?.user);
  const isAdmin = checkIsAdmin(user);
  const {
    status,
    mode,
    isModalOpen,
    isMuted,
    isTtsEnabled,
    isGeneratingText,
    errorMessage,
    transcriptSnippet,
    elapsedSeconds,
    maxDurationSeconds,
    lastNavigatedScreen,
    authorizedFeatures,
    messages,
    handleClose,
    toggleMute,
    toggleTts,
    handleMicButtonPress: rawHandleMicButtonPress,
    retryPermission: rawRetryPermission,
    startSession,
    sendTextMessage: rawSendTextMessage,
    editUserPrompt,
    confirmAction,
    cancelAction,
    clearChat,
    interruptAssistant,
    switchToVoiceMode: rawSwitchToVoiceMode,
    switchToChatMode,
    navigateToFeature,
    startListening,
    cancelListening,
    selectedVoiceId,
    currentVoice,
    voicePresets,
    changeVoice,
    previewVoice,
  } = useVoiceAssistant();

  // One-time data-sharing consent, shown over the assistant once it is on screen. Asking here
  // (not before opening) keeps the first open instant and covers every way in.
  const [consentVisible, setConsentVisible] = useState(false);
  const checkConsent = () => {
    if (peekAiConsent() === true) return;
    void hasAiConsent().then((granted) => {
      if (!granted) setConsentVisible(true);
    });
  };
  const agreeConsent = () => {
    setConsentVisible(false);
    void grantAiConsent();
  };
  const declineConsent = () => {
    setConsentVisible(false);
    handleClose();
  };
  // Nothing reaches the AI service before consent, even in the moment before the sheet appears.
  const requireConsent = () => {
    if (peekAiConsent() === true) return true;
    setConsentVisible(true);
    return false;
  };
  const sendTextMessage: typeof rawSendTextMessage = (...args) =>
    requireConsent() ? rawSendTextMessage(...args) : Promise.resolve(undefined as any);
  const handleMicButtonPress = () => (requireConsent() ? rawHandleMicButtonPress() : undefined);
  const switchToVoiceMode = () => (requireConsent() ? rawSwitchToVoiceMode() : undefined);
  const retryPermission = () => (requireConsent() ? rawRetryPermission() : undefined);

  const { keyboardShown } = useKeyboard();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [inputText, setInputText] = useState('');
  const [isVoiceSelectorOpen, setIsVoiceSelectorOpen] = useState(false);
  const scrollViewRef = useRef<any>(null);

  // Dynamic RBAC: Derive feature capabilities from authorizedFeatures and user permissions
  const hasLoadedFeatures = Array.isArray(authorizedFeatures) && authorizedFeatures.length > 0;
  const userPerms: string[] = Array.isArray(user?.permissions) ? user.permissions : [];

  const canDiscoverAmenities = hasLoadedFeatures
    ? authorizedFeatures.some((f) => f.id === 'amenities_discover')
    : (userPerms.length > 0 ? (userPerms.includes('amenities:discover') || userPerms.includes('amenities:read') || userPerms.includes('*')) : !isAdmin);

  const canBookAmenities = hasLoadedFeatures
    ? authorizedFeatures.some((f) => f.id === 'amenities_my_booking')
    : (userPerms.length > 0 ? (userPerms.includes('amenities:my_booking') || userPerms.includes('amenities:book') || userPerms.includes('*')) : !isAdmin);

  const canViewExpenses = hasLoadedFeatures
    ? authorizedFeatures.some((f) => f.id === 'billing_expenses' || f.id === 'community_finance')
    : (userPerms.length > 0 ? (userPerms.includes('billing:view_expense') || userPerms.includes('billing:dashboard') || userPerms.includes('*')) : isAdmin);

  const canViewInvoices = hasLoadedFeatures
    ? authorizedFeatures.some((f) => f.id === 'billing_my_invoices' || f.id === 'billing_wallet')
    : (userPerms.length > 0 ? (userPerms.includes('billing:my_invoices') || userPerms.includes('billing:action_center') || userPerms.includes('*')) : true);

  const canViewVisitors = hasLoadedFeatures
    ? authorizedFeatures.some((f) => f.id === 'visitor_resident_passes' || f.id === 'visitor_admin_dashboard' || f.id === 'visitor_gate_console')
    : (userPerms.length > 0 ? (userPerms.includes('visitor:resident') || userPerms.includes('visitor:admin') || userPerms.includes('visitor:guard') || userPerms.includes('*')) : true);

  const canViewHelpdesk = hasLoadedFeatures
    ? authorizedFeatures.some((f) => f.id === 'complaints_my_tickets' || f.id === 'complaints_raise_ticket' || f.id === 'complaints_management')
    : (userPerms.length > 0 ? (userPerms.includes('complaints:my_tickets') || userPerms.includes('complaints:raise_ticket') || userPerms.includes('complaints:view') || userPerms.includes('*')) : true);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSendText = async () => {
    if (!inputText || !inputText.trim() || isGeneratingText) return;

    const textToSend = inputText.trim();
    setInputText('');

    await sendTextMessage(textToSend);
  };

  // ── Dictation: the composer mic records speech and turns it into text in the box ──
  const [isDictating, setIsDictating] = useState(false);
  const [dictationText, setDictationText] = useState('');
  const [dictationLevel, setDictationLevel] = useState(0);
  const dictationBaseRef = useRef('');
  const dictationTextRef = useRef('');
  const dictationActiveRef = useRef(false);

  const finishDictation = (commit: boolean) => {
    if (!dictationActiveRef.current) return;
    dictationActiveRef.current = false;
    if (commit) {
      speechRecognitionService.stopListening().catch(() => {});
      const spoken = dictationTextRef.current.trim();
      if (spoken) {
        const base = dictationBaseRef.current.trim();
        setInputText(base ? `${base} ${spoken}` : spoken);
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } else {
      speechRecognitionService.cancelListening().catch(() => {});
    }
    setIsDictating(false);
    setDictationText('');
    setDictationLevel(0);
    dictationTextRef.current = '';
  };

  const startDictation = async () => {
    if (dictationActiveRef.current || isGeneratingText) return;
    dictationBaseRef.current = inputText;
    dictationTextRef.current = '';
    dictationActiveRef.current = true;
    setDictationText('');
    setIsDictating(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const started = await speechRecognitionService.startListening(
      {
        onResult: ({ transcript }) => {
          dictationTextRef.current = transcript || '';
          setDictationText(transcript || '');
        },
        onVolume: (level) => setDictationLevel(level),
        onError: (err) => {
          // A pause or user cancel is not an error; keep whatever was heard.
          const msg = String(err?.message || '');
          finishDictation(!/denied|not-allowed/i.test(msg));
        },
        onEnd: () => finishDictation(true),
      },
      { lang: currentVoice?.language || 'en-IN', continuous: true }
    );
    if (!started) finishDictation(false);
  };

  useEffect(() => () => {
    if (dictationActiveRef.current) speechRecognitionService.cancelListening().catch(() => {});
  }, []);

  // The assistant stays mounted between opens, so stop any dictation when it is closed.
  useEffect(() => {
    if (!isModalOpen && dictationActiveRef.current) finishDictation(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModalOpen]);

  const handleQuickPrompt = (prompt: string) => {
    sendTextMessage(prompt);
  };

  // Automatically scroll down when new messages are added, generating state updates, or keyboard opens
  useEffect(() => {
    if (scrollViewRef.current) {
      const timer = setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [messages.length, isGeneratingText, keyboardShown]);

  const renderStatusHelperText = () => {
    switch (status) {
      case 'requesting_permission':
        return 'Requesting microphone access to enable real-time speech...';
      case 'permission_denied':
        return 'Microphone permission was denied. Please allow microphone access in device settings to use the voice assistant.';
      case 'connecting':
        return 'Connecting to Nexa...';
      case 'listening':
        return 'Listening... speak naturally. You can interrupt anytime.';
      case 'transcribing':
        return 'Transcribing speech...';
      case 'processing':
        return 'Nexa is processing your request...';
      case 'awaiting_confirmation':
        return 'Proposal prepared. Please review and tap Confirm or Cancel.';
      case 'thinking':
        return 'Processing your request...';
      case 'speaking':
        return 'Nexa is speaking... (tap Stop to interrupt)';
      case 'muted':
        return 'Microphone is currently muted. Tap Unmute to speak.';
      case 'error':
        return errorMessage || 'An unexpected connection error occurred.';
      default:
        if (isGeneratingText) return 'Nexa is generating a response...';
        return 'Ask anything about your community, amenities, bookings, or notices.';
    }
  };

  const isVoiceMode =
    mode === 'voice' ||
    status === 'permission_denied' ||
    status === 'connecting' ||
    status === 'listening' ||
    status === 'transcribing' ||
    status === 'speaking' ||
    status === 'muted';

  const isConnectedVoice =
    status === 'listening' ||
    status === 'transcribing' ||
    status === 'speaking' ||
    status === 'muted';

  const suggestions: { title: string; detail: string; prompt: string }[] = [
    ...(canViewExpenses ? [{ title: 'Community Expenses', detail: 'for this month', prompt: "What is my current month's community expense?" }] : []),
    ...(canViewInvoices && !canViewExpenses ? [{ title: 'My Dues', detail: 'outstanding maintenance', prompt: 'How much maintenance is outstanding for my apartment?' }] : []),
    ...(canDiscoverAmenities ? [{ title: 'Check Amenities', detail: 'what can I book today', prompt: 'Check Amenities' }] : []),
    ...(canBookAmenities ? [{ title: 'My Bookings', detail: 'upcoming reservations', prompt: 'My Bookings' }] : []),
    ...(canViewInvoices ? [{ title: 'My Invoices', detail: 'charges and dues', prompt: 'What are my maintenance charges and dues?' }] : []),
    ...(canViewVisitors ? [{ title: 'Visitor Passes', detail: 'active and upcoming', prompt: 'Visitor Passes' }] : []),
    ...(canViewHelpdesk ? [{ title: 'Helpdesk', detail: 'my open tickets', prompt: 'Open Helpdesk Tickets' }] : []),
  ];

  const isBusy = isGeneratingText || status === 'speaking' || status === 'processing';
  const hasText = inputText.trim().length > 0;
  // A fresh chat holds nothing or only the canned greeting; show the centred heading instead.
  const isEmptyChat = !isVoiceMode && (messages.length === 0 || (messages.length === 1 && messages[0]?.id === 'welcome_assistant'));
  // "Hi, Harish!" from the canned greeting, shown above the heading on a fresh chat.
  const greetingText = messages[0]?.id === 'welcome_assistant' ? String(messages[0]?.text || '') : '';
  const greetingLine = greetingText.includes('!') ? greetingText.slice(0, greetingText.indexOf('!') + 1) : '';
  const greetingUnit = (greetingText.match(/help you for (.+?) today\?/) || [])[1] || '';
  const isListening = status === 'listening' || status === 'transcribing';

  return (
    <>
    <Modal
      supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={isModalOpen}
      onRequestClose={handleClose}
      // No native animation: a quick Reanimated fade below shows Nexa almost instantly.
      animationType="none"
      transparent
      presentationStyle="overFullScreen"
      statusBarTranslucent
      testID="voice-assistant-modal"
      onShow={checkConsent}
    >
      <Animated.View entering={unlessReducedMotion(FadeIn.duration(140))} style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingContainer
        style={{ flex: 1, backgroundColor: colors.background }}
      >
        {/* Header: close · title · actions (one compact row) */}
        <View
          className="flex-row items-center gap-2 border-b border-border/40 px-3 pb-2"
          style={{ paddingTop: Math.max(insets.top, 12) + 4 }}
        >
          <Pressable
            onPress={handleClose}
            hitSlop={6}
            className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Close assistant"
          >
            <ChevronDown size={24} color={colors.foreground} strokeWidth={2.25} />
          </Pressable>

          {/* Title is centred on the whole bar, independent of the buttons on each side. */}
          <View pointerEvents="none" className="absolute bottom-2 left-0 right-0 flex-row items-center justify-center gap-1.5" style={{ height: 40 }}>
            <Text accessibilityRole="header" numberOfLines={1} className="text-lg font-extrabold tracking-tight text-foreground">
              Nexa
            </Text>
            {isVoiceMode ? (
              // Compact status dot; the helper line under the waveform spells the state out.
              <View
                testID="voice-status-badge"
                accessibilityLabel={`Voice status: ${status}`}
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: isListening ? colors.success : status === 'error' || status === 'permission_denied' ? colors.danger : colors.primary }}
              />
            ) : isGeneratingText ? (
              <View className="h-2 w-2 rounded-full bg-primary" />
            ) : null}
          </View>

          <View className="flex-1" />

          <Pressable
            onPress={() => setIsVoiceSelectorOpen(true)}
            hitSlop={4}
            className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel={`Select voice personality (current: ${currentVoice.shortName})`}
            testID="voice-personality-button"
          >
            <Sparkles size={20} color={colors.foreground} />
          </Pressable>
          <Pressable
            onPress={toggleTts}
            hitSlop={4}
            className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel={isTtsEnabled ? 'Mute voice audio output' : 'Enable voice audio output'}
            testID="toggle-tts-button"
          >
            {isTtsEnabled ? <Volume2 size={20} color={colors.foreground} /> : <VolumeX size={20} color={colors.mutedForeground} />}
          </Pressable>
          <Pressable
            onPress={clearChat}
            disabled={messages.length === 0}
            hitSlop={4}
            className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
            style={{ opacity: messages.length === 0 ? 0.4 : 1 }}
            accessibilityRole="button"
            accessibilityLabel="New chat"
            testID="clear-chat-button"
          >
            <SquarePen size={20} color={colors.foreground} />
          </Pressable>
        </View>

        {/* Voice-mode status: waveform, helper text, navigation + transcript feedback */}
        {(isConnectedVoice && !keyboardShown) || (!keyboardShown && isVoiceMode) || Boolean(lastNavigatedScreen) || Boolean(transcriptSnippet) ? (
          <View className="px-4 pt-3">
            {isConnectedVoice && !keyboardShown && (
              <View className="mb-2 w-full items-center justify-center rounded-3xl bg-navy py-3">
                <VoiceWaveform status={status} barCount={9} testID="voice-waveform" />
              </View>
            )}
            {!keyboardShown && isVoiceMode && (
              <Text testID="voice-status-helper-text" className="mb-2 text-center text-xs font-medium text-muted-foreground">
                {renderStatusHelperText()}
              </Text>
            )}
            {Boolean(lastNavigatedScreen) && (
              <View className="mb-2 flex-row items-center justify-center gap-2 self-center rounded-full bg-primary/10 px-3 py-2">
                <Compass size={14} color={colors.primary} />
                <Text className="text-xs font-semibold text-primary-ink">{lastNavigatedScreen}</Text>
              </View>
            )}
            {Boolean(transcriptSnippet) && (
              <View className="mb-2 rounded-xl bg-muted px-3 py-2">
                <Text className="text-center text-xs italic text-foreground">{transcriptSnippet}</Text>
              </View>
            )}
          </View>
        ) : null}

        {/* Conversation */}
        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 }}
        >
          {isEmptyChat && (
            <View className="flex-1 items-center justify-center px-6 py-10" testID="ai-welcome">
              <View className="mb-4 h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <Sparkles size={24} color={colors.primary} />
              </View>
              {greetingLine ? (
                <Text className="mb-1 text-center text-base font-semibold text-muted-foreground">{greetingLine}</Text>
              ) : null}
              <Text className="text-center text-2xl font-extrabold tracking-tight text-foreground">
                How can I help you today?
              </Text>
              {greetingUnit ? (
                <View className="mt-3 rounded-full bg-muted px-3 py-1.5">
                  <Text className="text-xs font-semibold text-muted-foreground">{greetingUnit}</Text>
                </View>
              ) : null}
            </View>
          )}

          {/* On a fresh chat the centred heading replaces the greeting message. */}
          {(isEmptyChat ? [] : messages).map((msg) => (
            <VoiceAssistantChatBubble
              key={msg.id}
              message={msg}
              onNavigate={navigateToFeature}
              onRetry={(prompt) => sendTextMessage(prompt)}
              onConfirmAction={confirmAction}
              onCancelAction={cancelAction}
              onSelectOption={(option) => sendTextMessage(option)}
              onDeselectOption={(deselectText) => sendTextMessage(deselectText)}
              onMultiSelectSubmit={(selectedList) => sendTextMessage(selectedList.join(', '))}
              onEditPrompt={editUserPrompt}
              isActionExecuting={isGeneratingText}
            />
          ))}

          {(status === 'thinking' || status === 'processing' || status === 'transcribing' || isGeneratingText) && (
            <AIThinkingIndicator status={status} isGeneratingText={isGeneratingText} testID="ai-thinking-indicator" />
          )}
        </ScrollView>

        {/* Bottom: recovery actions, suggestion cards, composer */}
        <View style={{ paddingBottom: keyboardShown ? 8 : Math.max(insets.bottom, 12) }}>
          {isVoiceMode && status === 'permission_denied' && (
            <View className="w-full gap-2 px-4 pb-2">
              <Button variant="default" onPress={retryPermission} className="w-full" leftIcon={Mic} accessibilityLabel="Grant microphone permission">
                Grant Microphone Access
              </Button>
              <Button variant="outline" onPress={switchToChatMode} className="w-full" accessibilityLabel="Switch to text chat">
                Continue in Text Chat
              </Button>
            </View>
          )}
          {isVoiceMode && status === 'error' && (
            <View className="w-full gap-2 px-4 pb-2">
              <Button variant="default" onPress={startSession} className="w-full" leftIcon={RefreshCw} accessibilityLabel="Retry voice connection">
                Retry Voice Connection
              </Button>
              <Button variant="outline" onPress={switchToChatMode} className="w-full" accessibilityLabel="Switch to text chat">
                Switch to Text Chat
              </Button>
            </View>
          )}

          {/* Suggestion cards (empty chat only) */}
          {messages.length <= 1 && !keyboardShown && suggestions.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 10 }}
            >
              {suggestions.map((s) => (
                <Pressable
                  key={s.title}
                  onPress={() => handleQuickPrompt(s.prompt)}
                  className="rounded-2xl border border-border/60 bg-card px-4 py-3 active:bg-muted"
                  style={{ minWidth: 150 }}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.title}, ${s.detail}`}
                >
                  <Text numberOfLines={1} className="text-sm font-bold text-foreground">{s.title}</Text>
                  <Text numberOfLines={1} className="text-xs font-medium text-muted-foreground">{s.detail}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {/* Composer */}
          <View className="px-3">
            {isDictating ? (
              <DictationBar
                level={dictationLevel}
                transcript={dictationText}
                onCancel={() => finishDictation(false)}
                onDone={() => finishDictation(true)}
              />
            ) : (
            <View className="flex-row items-end gap-1 rounded-[26px] border border-border/60 bg-muted px-1.5 py-1.5">
              <Pressable
                onPress={isVoiceMode ? handleMicButtonPress : startDictation}
                accessibilityState={{ selected: isListening }}
                className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
                style={isVoiceMode ? { backgroundColor: isMuted ? colors.dangerSoft : isListening ? colors.primary : 'transparent' } : undefined}
                accessibilityRole="button"
                accessibilityLabel={isVoiceMode ? (isMuted ? 'Unmute microphone' : 'Mute microphone') : 'Dictate message'}
              >
                {isVoiceMode && isMuted ? (
                  <MicOff size={20} color={colors.danger} />
                ) : (
                  <Mic size={20} color={isVoiceMode && isListening ? colors.onPrimary : colors.foreground} />
                )}
              </Pressable>

              <TextInput
                accessibilityLabel="Message Nexa"
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSendText}
                onFocus={() => {
                  if (isListening) cancelListening();
                }}
                placeholder="Message Nexa"
                placeholderTextColor={colors.subtle}
                multiline
                style={{ minHeight: 40, maxHeight: 120, paddingTop: 10, paddingBottom: 10 }}
                className="min-w-0 flex-1 px-1 text-base text-foreground"
                returnKeyType="send"
                submitBehavior="submit"
                autoCapitalize="sentences"
                autoCorrect
                editable={!isGeneratingText}
              />

              {isBusy ? (
                <Pressable
                  onPress={interruptAssistant}
                  className="h-10 w-10 items-center justify-center rounded-full active:opacity-80"
                  style={{ backgroundColor: colors.foreground }}
                  accessibilityRole="button"
                  accessibilityLabel="Stop response"
                >
                  <Square size={14} color={colors.background} fill={colors.background} />
                </Pressable>
              ) : hasText ? (
                <Pressable
                  onPress={handleSendText}
                  className="h-10 w-10 items-center justify-center rounded-full active:opacity-80"
                  style={{ backgroundColor: colors.foreground }}
                  accessibilityRole="button"
                  accessibilityLabel="Send message"
                >
                  <ArrowUp size={20} color={colors.background} strokeWidth={2.75} />
                </Pressable>
              ) : (
                <Pressable
                  onPress={isVoiceMode ? switchToChatMode : switchToVoiceMode}
                  className="h-10 w-10 items-center justify-center rounded-full active:opacity-80"
                  style={{ backgroundColor: isVoiceMode ? colors.primary : colors.foreground }}
                  accessibilityRole="button"
                  accessibilityLabel={isVoiceMode ? 'Switch to text mode' : 'Start live voice'}
                >
                  <AudioLines size={20} color={isVoiceMode ? colors.onPrimary : colors.background} />
                </Pressable>
              )}
            </View>
            )}

            {isVoiceMode && !keyboardShown && (
              <View className="mt-2 w-full flex-row items-center justify-between">
                <Pressable
                  onPress={switchToChatMode}
                  className="min-h-touch flex-row items-center gap-2 rounded-full px-3 active:opacity-80"
                  accessibilityRole="button"
                  accessibilityLabel="Switch to text mode"
                >
                  <MessageSquare size={16} color={colors.mutedForeground} />
                  <Text className="text-xs font-semibold text-muted-foreground">Switch to Text</Text>
                </Pressable>
                <Button variant="destructive" size="sm" onPress={handleClose} leftIcon={PhoneOff} accessibilityLabel="End voice assistant session">
                  End Call
                </Button>
              </View>
            )}

            {!keyboardShown && (
              <Text className="pt-2 text-center text-2xs font-medium text-muted-foreground">
                Nexa can make mistakes. Verify critical actions and maintenance details.
              </Text>
            )}
          </View>
        </View>
      </KeyboardAvoidingContainer>
      </Animated.View>

      {/* Inside the full-screen modal so it opens on top of the chat, not behind it. */}
      <VoicePersonalitySelectorSheet
        visible={isVoiceSelectorOpen}
        onClose={() => setIsVoiceSelectorOpen(false)}
        selectedVoiceId={selectedVoiceId}
        onSelectVoice={(id) => {
          changeVoice(id);
        }}
        onPreviewVoice={(id) => {
          previewVoice(id);
        }}
        presets={voicePresets}
      />
      <AiDataConsentModal visible={consentVisible} onAgree={agreeConsent} onDecline={declineConsent} />
    </Modal>


    </>
  );
};

export const VoiceAssistantModal: React.FC = () => {
  const isModalOpen = useSelector((state: RootState) => Boolean(state.voiceAssistant?.isModalOpen));
  const signedIn = useSelector((state: RootState) => Boolean(state.auth?.user));
  // Build the assistant once the app is idle after sign-in and keep it, so a tap only has to show it.
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    if (!signedIn) return;
    const ric = (globalThis as any).requestIdleCallback as undefined | ((cb: () => void, o?: { timeout: number }) => number);
    if (ric) {
      const id = ric(() => setWarm(true), { timeout: 2000 });
      return () => (globalThis as any).cancelIdleCallback?.(id);
    }
    const id = setTimeout(() => setWarm(true), 1200);
    return () => clearTimeout(id);
  }, [signedIn]);
  if (!isModalOpen && (!warm || !signedIn)) return null;
  return <VoiceAssistantModalContent />;
};

export default VoiceAssistantModal;
