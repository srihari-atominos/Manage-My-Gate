import React, { useState, useRef, useEffect } from 'react';
import { View, ScrollView, TextInput, Platform, Pressable } from 'react-native';
import { useSelector } from 'react-redux';
import { RootState } from '@/src/store/store';
import { checkIsAdmin } from '@/src/utils/rbac';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/common/Chip';
import { useKeyboard } from '@/components/layout/useKeyboard';
import {
  Mic,
  MicOff,
  PhoneOff,
  Sparkles,
  Compass,
  RefreshCw,
  Send,
  Loader2,
  Square,
  MessageSquare,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';
import { VoiceStateBadge } from './VoiceStateBadge';
import { VoiceWaveform } from './VoiceWaveform';
import { VoiceAssistantChatBubble } from './VoiceAssistantChatBubble';
import { VoicePersonalitySelectorSheet } from './VoicePersonalitySelectorSheet';
import { AIThinkingIndicator } from './AIThinkingIndicator';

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
    handleMicButtonPress,
    retryPermission,
    startSession,
    sendTextMessage,
    editUserPrompt,
    confirmAction,
    cancelAction,
    clearChat,
    interruptAssistant,
    switchToVoiceMode,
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

  const { keyboardShown } = useKeyboard();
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
        return 'Establishing secure connection with NAHOM AI...';
      case 'listening':
        return 'Listening... speak naturally. You can interrupt anytime.';
      case 'transcribing':
        return 'Transcribing speech...';
      case 'processing':
        return 'NAHOM is processing your request...';
      case 'awaiting_confirmation':
        return 'Proposal prepared. Please review and tap Confirm or Cancel.';
      case 'thinking':
        return 'Processing your request...';
      case 'speaking':
        return 'NAHOM is speaking... (tap Stop to interrupt)';
      case 'muted':
        return 'Microphone is currently muted. Tap Unmute to speak.';
      case 'error':
        return errorMessage || 'An unexpected connection error occurred.';
      default:
        if (isGeneratingText) return 'NAHOM is generating a response...';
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

  return (
    <>
    <BottomSheet
      visible={isModalOpen}
      onClose={handleClose}
      title="NAHOM AI Assistant"
      testID="voice-assistant-modal"
      snapPoints={['88%']}
      scrollable={false}
      footer={
        <View className="w-full">
          {/* Unified Input Dock: Stable layout with permanent Mic button, Text input, and Action button */}
          <View className={`w-full px-0.5 ${keyboardShown ? 'pb-0.5' : 'pb-1'}`}>
            <View className="flex-row items-center gap-2 bg-secondary/50 p-1.5 rounded-2xl border border-border/80 shadow-2xs">
              {/* Mic / Mode Button — ALWAYS rendered at fixed size so the input bar layout never jumps */}
              <Pressable
                onPress={handleMicButtonPress}
                className={`w-10 h-10 rounded-xl items-center justify-center border shadow-2xs shrink-0 ${
                  isVoiceMode
                    ? isMuted
                      ? 'bg-rose-500/10 border-rose-500/30'
                      : status === 'listening' || status === 'transcribing'
                      ? 'bg-emerald-500/10 border-emerald-500/30'
                      : 'bg-primary/10 border-primary/30'
                    : 'bg-secondary/80 border-border/60 active:bg-secondary'
                }`}
                accessibilityRole="button"
                accessibilityLabel={
                  isVoiceMode
                    ? isMuted
                      ? 'Unmute microphone'
                      : 'Mute microphone'
                    : 'Start voice input'
                }
              >
                {isVoiceMode ? (
                  isMuted ? (
                    <MicOff size={18} className="text-rose-500" />
                  ) : (
                    <Mic
                      size={18}
                      className={
                        status === 'listening' || status === 'transcribing'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-primary'
                      }
                    />
                  )
                ) : (
                  <Mic size={18} className="text-muted-foreground" />
                )}
              </Pressable>

              {/* Text Input for Typing to AI */}
              <TextInput
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSendText}
                onFocus={() => {
                  if (status === 'listening' || status === 'transcribing') {
                    cancelListening();
                  }
                  setTimeout(() => {
                    scrollViewRef.current?.scrollToEnd({ animated: true });
                  }, 120);
                }}
                placeholder="Type a message or command..."
                placeholderTextColor="#94a3b8"
                style={{ minHeight: 40, maxHeight: 100 }}
                className="flex-1 min-w-0 px-3 py-2 text-sm text-foreground"
                returnKeyType="send"
                blurOnSubmit={false}
                autoCapitalize="sentences"
                autoCorrect={true}
                keyboardType="default"
                editable={!isGeneratingText}
              />

              {/* Stop Generation or Send CTA Button */}
              {isGeneratingText || status === 'speaking' || status === 'processing' ? (
                <Button
                  variant="destructive"
                  size="icon"
                  onPress={interruptAssistant}
                  className="rounded-xl h-11 w-11 items-center justify-center shadow-2xs shrink-0"
                  accessibilityLabel="Stop response"
                >
                  <Square size={14} color="white" />
                </Button>
              ) : (
                <Button
                  variant="default"
                  size="icon"
                  onPress={handleSendText}
                  disabled={!inputText.trim() || isGeneratingText}
                  className="rounded-xl h-11 w-11 items-center justify-center shadow-2xs shrink-0"
                  accessibilityLabel="Send message"
                >
                  <Send size={16} color="white" />
                </Button>
              )}
            </View>
          </View>

          {/* Voice Mode Active Controls Row: End Voice Session / Switch to Text */}
          {isVoiceMode && !keyboardShown && (
            <View className="w-full mt-2 flex-row items-center justify-between px-1">
              <Pressable
                onPress={switchToChatMode}
                className="flex-row items-center gap-1.5 py-1 px-2 rounded-lg"
                accessibilityRole="button"
                accessibilityLabel="Switch to text mode"
              >
                <MessageSquare size={13} className="text-muted-foreground" />
                <Text className="text-xs text-muted-foreground font-medium">Switch to Text</Text>
              </Pressable>

              <Button
                variant="destructive"
                size="sm"
                onPress={handleClose}
                className="rounded-xl px-4 h-9 flex-row items-center"
                accessibilityLabel="End voice assistant session"
              >
                <PhoneOff size={14} className="text-white me-1.5" />
                <Text className="text-white text-xs font-semibold">End Call</Text>
              </Button>
            </View>
          )}

          {/* Apple Guideline 1.2 & Generative AI Compliance Disclaimer */}
          {!keyboardShown && (
            <View className="w-full items-center pt-1.5 pb-0.5">
              <Text className="text-[10px] text-muted-foreground/80 text-center">
                Nahom AI can make mistakes. Verify critical actions and maintenance details.
              </Text>
            </View>
          )}
        </View>
      }
    >
      <View style={{ flex: 1, minHeight: 0 }} className="flex-col w-full justify-between overflow-hidden">
        {/* Top Header Row: Mode Switcher & Status Badge */}
        <View className="flex-shrink-0 w-full">
        <View className="flex-row flex-wrap items-center justify-between gap-y-1.5 w-full mb-2.5 px-1">
          {/* Segmented Mode Selector: Chat vs Live Voice */}
          <View className="flex-row items-center bg-secondary/80 p-0.5 rounded-full border border-border/60">
            <Pressable
              onPress={switchToChatMode}
              className={`flex-row items-center gap-1 px-3 py-1 rounded-full ${
                !isVoiceMode ? 'bg-primary shadow-2xs' : ''
              }`}
              accessibilityRole="button"
              accessibilityLabel="Switch to text chat mode"
            >
              <MessageSquare size={12} className={!isVoiceMode ? 'text-primary-foreground' : 'text-muted-foreground'} />
              <Text className={`text-xs font-semibold ${!isVoiceMode ? 'text-primary-foreground' : 'text-muted-foreground'}`}>Chat</Text>
            </Pressable>

            <Pressable
              onPress={switchToVoiceMode}
              className={`flex-row items-center gap-1 px-3 py-1 rounded-full ${
                isVoiceMode ? 'bg-primary shadow-2xs' : ''
              }`}
              accessibilityRole="button"
              accessibilityLabel="Activate live voice mode"
            >
              <Mic size={12} className={isVoiceMode ? 'text-primary-foreground' : 'text-muted-foreground'} />
              <Text className={`text-xs font-semibold ${isVoiceMode ? 'text-primary-foreground' : 'text-muted-foreground'}`}>Live Voice</Text>
            </Pressable>
          </View>

          {/* Right Header Area: Voice Speaker Toggle, Clear Chat & Status Indicator */}
          <View className="flex-row items-center gap-1.5 shrink-0">
            <Pressable
              onPress={() => setIsVoiceSelectorOpen(true)}
              className="size-7 items-center justify-center rounded-full border bg-secondary/80 border-border/60 active:bg-secondary"
              accessibilityRole="button"
              accessibilityLabel={`Select voice personality (current: ${currentVoice.shortName})`}
              testID="voice-personality-button"
            >
              <Sparkles size={13} className="text-primary" />
            </Pressable>

            <Pressable
              onPress={toggleTts}
              className={`size-7 items-center justify-center rounded-full border ${
                isTtsEnabled
                  ? 'bg-primary/10 border-primary/30'
                  : 'bg-secondary/80 border-border/60'
              }`}
              accessibilityRole="button"
              accessibilityLabel={isTtsEnabled ? 'Mute voice audio output' : 'Enable voice audio output'}
              testID="toggle-tts-button"
            >
              {isTtsEnabled ? (
                <Volume2 size={13} className="text-primary" />
              ) : (
                <VolumeX size={13} className="text-muted-foreground" />
              )}
            </Pressable>

            {messages.length > 0 && (
              <Pressable
                onPress={clearChat}
                className="size-7 items-center justify-center rounded-full border bg-secondary/80 border-border/60 active:bg-secondary"
                accessibilityRole="button"
                accessibilityLabel="Clear chat conversation"
                testID="clear-chat-button"
              >
                <Trash2 size={12} className="text-muted-foreground" />
              </Pressable>
            )}

            {isVoiceMode ? (
              <VoiceStateBadge status={status} testID="voice-status-badge" />
            ) : (
              <View
                className={`flex-row items-center gap-1.5 px-2.5 py-1 rounded-full border ${
                  isGeneratingText
                    ? 'bg-primary/10 border-primary/30'
                    : 'bg-emerald-500/10 border-emerald-500/20'
                }`}
              >
                <View
                  className={`w-1.5 h-1.5 rounded-full ${
                    isGeneratingText ? 'bg-primary' : 'bg-emerald-500'
                  }`}
                />
                <Text
                  className={`text-[11px] font-semibold ${
                    isGeneratingText
                      ? 'text-primary'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {isGeneratingText ? 'Thinking...' : 'Ready'}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Central Audio Waveform Bar (Active in Voice Mode when keyboard is closed) */}
        {isConnectedVoice && !keyboardShown && (
          <View className="w-full my-1 items-center justify-center bg-card/60 rounded-xl border border-border/40 py-2 shadow-2xs">
            <VoiceWaveform status={status} barCount={9} testID="voice-waveform" />
          </View>
        )}

        {/* Dynamic Status Guidance Text (Shown in voice mode or when conversation is in initial state) */}
        {!keyboardShown && (isVoiceMode || messages.length <= 1) && (
          <View className="items-center px-4 my-1">
            <Text
              testID="voice-status-helper-text"
              className="text-xs text-center text-muted-foreground font-medium"
            >
              {renderStatusHelperText()}
            </Text>
          </View>
        )}

        {/* Navigation Feedback Banner */}
        {Boolean(lastNavigatedScreen) && (
          <View className="flex-row items-center justify-center gap-1.5 self-center my-1 bg-primary/10 px-3 py-1 rounded-full border border-primary/20">
            <Compass size={13} className="text-primary" />
            <Text className="text-xs font-semibold text-primary">
              {lastNavigatedScreen}
            </Text>
          </View>
        )}

        {/* Live Transcript Snippet */}
        {Boolean(transcriptSnippet) && (
          <View className="mx-2 my-1 px-3 py-1.5 bg-card/80 rounded-xl border border-border/60">
            <Text className="text-xs text-foreground italic text-center">
              {transcriptSnippet}
            </Text>
          </View>
        )}
        </View>

        {/* Conversational Stream: User & Assistant Chat Bubbles */}
        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1, minHeight: 0 }}
          showsVerticalScrollIndicator={true}
          keyboardShouldPersistTaps="handled"
          className="w-full my-0.5"
          contentContainerClassName="pt-1 pb-6 px-0.5 flex-grow justify-start"
        >
          {messages.map((msg) => (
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

          {/* Modern Animated AI Thinking Indicator */}
          {(status === 'thinking' || status === 'processing' || status === 'transcribing' || isGeneratingText) && (
            <AIThinkingIndicator
              status={status}
              isGeneratingText={isGeneratingText}
              testID="ai-thinking-indicator"
            />
          )}
        </ScrollView>

        {/* Bottom Section: Permissions/Error CTAs + Quick Chips + Pinned Input Dock */}
        <View className="flex-shrink-0 w-full">
          {/* Error / Permission Denied Recovery Actions */}
        {isVoiceMode && status === 'permission_denied' && (
          <View className="w-full mt-2 gap-2 px-2">
            <Button
              variant="default"
              onPress={retryPermission}
              className="w-full"
              accessibilityLabel="Grant microphone permission"
            >
              <Mic size={16} className="text-primary-foreground me-1" />
              <Text className="text-primary-foreground font-semibold">Grant Microphone Access</Text>
            </Button>
            <Button
              variant="outline"
              onPress={switchToChatMode}
              className="w-full"
              accessibilityLabel="Switch to text chat"
            >
              <Text className="text-foreground">Continue in Text Chat</Text>
            </Button>
          </View>
        )}

        {isVoiceMode && status === 'error' && (
          <View className="w-full mt-2 gap-2 px-2">
            <Button
              variant="default"
              onPress={startSession}
              className="w-full"
              accessibilityLabel="Retry voice connection"
            >
              <RefreshCw size={16} className="text-primary-foreground me-1" />
              <Text className="text-primary-foreground font-semibold">Retry Voice Connection</Text>
            </Button>
            <Button
              variant="outline"
              onPress={switchToChatMode}
              className="w-full"
              accessibilityLabel="Switch to text chat"
            >
              <Text className="text-foreground">Switch to Text Chat</Text>
            </Button>
          </View>
        )}

        {/* Quick Suggestion Chips (shown before custom interaction or after welcome message) */}
        {messages.length <= 1 && !keyboardShown && (
        <View className="w-full mt-1 mb-2">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-1.5 px-2 flex-row items-center"
          >
            {canViewExpenses && (
              <Chip
                label="Community Expenses"
                onPress={() => handleQuickPrompt("What is my current month's community expense?")}
              />
            )}
            {canViewInvoices && !canViewExpenses && (
              <Chip
                label="My Dues"
                onPress={() => handleQuickPrompt("How much maintenance is outstanding for my apartment?")}
              />
            )}
            {canDiscoverAmenities && (
              <Chip
                label="Check Amenities"
                onPress={() => handleQuickPrompt('Check Amenities')}
              />
            )}
            {canBookAmenities && (
              <Chip
                label="My Bookings"
                onPress={() => handleQuickPrompt('My Bookings')}
              />
            )}
            {canViewInvoices && (
              <Chip
                label="My Invoices"
                onPress={() => handleQuickPrompt('What are my maintenance charges and dues?')}
              />
            )}
            {canViewVisitors && (
              <Chip
                label="Visitor Passes"
                onPress={() => handleQuickPrompt('Visitor Passes')}
              />
            )}
            {canViewHelpdesk && (
              <Chip
                label="Helpdesk"
                onPress={() => handleQuickPrompt('Open Helpdesk Tickets')}
              />
            )}
          </ScrollView>
        </View>
        )}

        </View>
      </View>
    </BottomSheet>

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
    </>
  );
};

export const VoiceAssistantModal: React.FC = () => {
  const isModalOpen = useSelector((state: RootState) => Boolean(state.voiceAssistant?.isModalOpen));
  if (!isModalOpen) return null;
  return <VoiceAssistantModalContent />;
};

export default VoiceAssistantModal;
