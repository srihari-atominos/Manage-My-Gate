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
import { useTheme } from '@/lib/theme';
import {
  Mic,
  MicOff,
  PhoneOff,
  Sparkles,
  Compass,
  RefreshCw,
  Send,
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
  const { colors } = useTheme();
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
      title="NAHOM AI"
      snapPoints={['100%']}
      testID="voice-assistant-modal"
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
        <View className="mb-3 w-full flex-row flex-wrap items-center justify-between gap-2">
          {/* Segmented Mode Selector: Chat vs Live Voice */}
          <View className="flex-row items-center rounded-full bg-muted p-1">
            <Pressable
              onPress={switchToChatMode}
              hitSlop={{ top: 6, bottom: 6 }}
              className={`min-h-[32px] flex-row items-center gap-2 rounded-full px-3 ${
                !isVoiceMode ? 'bg-card shadow-xs' : ''
              } active:opacity-70`}
              accessibilityState={{ selected: !isVoiceMode }}
              accessibilityRole="button"
              accessibilityLabel="Switch to text chat mode"
            >
              <MessageSquare size={14} color={!isVoiceMode ? colors.foreground : colors.mutedForeground} />
              <Text className={`text-xs font-semibold ${!isVoiceMode ? 'text-foreground' : 'text-muted-foreground'}`}>Chat</Text>
            </Pressable>

            <Pressable
              onPress={switchToVoiceMode}
              hitSlop={{ top: 6, bottom: 6 }}
              className={`min-h-[32px] flex-row items-center gap-2 rounded-full px-3 ${
                isVoiceMode ? 'bg-card shadow-xs' : ''
              } active:opacity-70`}
              accessibilityState={{ selected: isVoiceMode }}
              accessibilityRole="button"
              accessibilityLabel="Activate live voice mode"
            >
              <Mic size={14} color={isVoiceMode ? colors.foreground : colors.mutedForeground} />
              <Text className={`text-xs font-semibold ${isVoiceMode ? 'text-foreground' : 'text-muted-foreground'}`}>Live Voice</Text>
            </Pressable>
          </View>

          {/* Right Header Area: Voice Speaker Toggle, Clear Chat & Status Indicator */}
          <View className="ms-auto shrink-0 flex-row items-center gap-2">
            <Pressable
              onPress={() => setIsVoiceSelectorOpen(true)}
              hitSlop={4}
              className="size-9 items-center justify-center rounded-full bg-muted active:opacity-80"
              accessibilityRole="button"
              accessibilityLabel={`Select voice personality (current: ${currentVoice.shortName})`}
              testID="voice-personality-button"
            >
              <Sparkles size={16} color={colors.primaryInk} />
            </Pressable>

            <Pressable
              onPress={toggleTts}
              hitSlop={4}
              className={`size-9 items-center justify-center rounded-full active:opacity-80 ${
                isTtsEnabled ? 'bg-primary/10' : 'bg-muted'
              }`}
              accessibilityRole="button"
              accessibilityLabel={isTtsEnabled ? 'Mute voice audio output' : 'Enable voice audio output'}
              testID="toggle-tts-button"
            >
              {isTtsEnabled ? (
                <Volume2 size={16} color={colors.primaryInk} />
              ) : (
                <VolumeX size={16} color={colors.mutedForeground} />
              )}
            </Pressable>

            {messages.length > 0 && (
              <Pressable
                onPress={clearChat}
                hitSlop={4}
              className="size-9 items-center justify-center rounded-full bg-muted active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="Clear chat conversation"
                testID="clear-chat-button"
              >
                <Trash2 size={16} color={colors.mutedForeground} />
              </Pressable>
            )}

            {isVoiceMode ? (
              <VoiceStateBadge status={status} testID="voice-status-badge" />
            ) : isGeneratingText ? (
              <View
                className="h-[26px] flex-row items-center gap-2 rounded-full bg-primary/10 px-3"
              >
                <View
                  className={`h-1.5 w-1.5 rounded-full ${
                    isGeneratingText ? 'bg-primary' : 'bg-success'
                  }`}
                />
                <Text
                  className={`text-2xs font-semibold ${
                    isGeneratingText ? 'text-primary-ink' : 'text-success'
                  }`}
                >
                  {isGeneratingText ? 'Thinking...' : 'Ready'}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Central Audio Waveform Bar (Active in Voice Mode when keyboard is closed) */}
        {isConnectedVoice && !keyboardShown && (
          <View className="my-1 w-full items-center justify-center rounded-3xl bg-navy py-3">
            <VoiceWaveform status={status} barCount={9} testID="voice-waveform" />
          </View>
        )}

        {/* Dynamic Status Guidance Text (Shown in voice mode or when conversation is in initial state) */}
        {!keyboardShown && isVoiceMode && (
          <View className="my-2 items-center px-4">
            <Text
              testID="voice-status-helper-text"
              className="text-center text-xs font-medium text-muted-foreground"
            >
              {renderStatusHelperText()}
            </Text>
          </View>
        )}

        {/* Navigation Feedback Banner */}
        {Boolean(lastNavigatedScreen) && (
          <View className="my-1 flex-row items-center justify-center gap-2 self-center rounded-full bg-primary/10 px-3 py-2">
            <Compass size={14} color={colors.primary} />
            <Text className="text-xs font-semibold text-primary-ink">
              {lastNavigatedScreen}
            </Text>
          </View>
        )}

        {/* Live Transcript Snippet */}
        {Boolean(transcriptSnippet) && (
          <View className="my-1 rounded-xl bg-muted px-3 py-2">
            <Text className="text-center text-xs italic text-foreground">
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
          {messages.length <= 1 && !isVoiceMode && (
            <View className="items-center px-6 pb-4 pt-10" testID="ai-welcome">
              <View className="mb-4 h-14 w-14 items-center justify-center rounded-full border border-primary/20 bg-primary/10">
                <Sparkles size={26} color={colors.primary} />
              </View>
              <Text className="text-center text-2xl font-bold tracking-tight text-foreground">
                How can I help you today?
              </Text>
              <Text className="mt-1 text-center text-sm text-muted-foreground">
                Ask about your community, bookings, dues, visitors or notices.
              </Text>
            </View>
          )}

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
          <View className="mt-2 w-full gap-2">
            <Button
              variant="default"
              onPress={retryPermission}
              className="w-full"
              leftIcon={Mic}
              accessibilityLabel="Grant microphone permission"
            >
              Grant Microphone Access
            </Button>
            <Button
              variant="outline"
              onPress={switchToChatMode}
              className="w-full"
              accessibilityLabel="Switch to text chat"
            >
              Continue in Text Chat
            </Button>
          </View>
        )}

        {isVoiceMode && status === 'error' && (
          <View className="mt-2 w-full gap-2">
            <Button
              variant="default"
              onPress={startSession}
              className="w-full"
              leftIcon={RefreshCw}
              accessibilityLabel="Retry voice connection"
            >
              Retry Voice Connection
            </Button>
            <Button
              variant="outline"
              onPress={switchToChatMode}
              className="w-full"
              accessibilityLabel="Switch to text chat"
            >
              Switch to Text Chat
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
            contentContainerClassName="flex-row items-center gap-2 px-0.5"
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

        {/* Unified Input Dock: Stable layout with permanent Mic button, Text input, and Action button */}
        <View className={`w-full px-0.5 pt-1 ${keyboardShown ? 'pb-1' : 'pb-3'}`}>
          <View className="flex-row items-end gap-2 rounded-[28px] bg-muted p-1.5">
            {/* Mic / Mode Button — ALWAYS rendered at fixed size so the input bar layout never jumps */}
            <Pressable
              accessibilityState={{ selected: status === 'listening' || status === 'transcribing' }}
              onPress={handleMicButtonPress}
              className={`h-11 w-11 items-center justify-center rounded-full active:opacity-80 ${
                isVoiceMode
                  ? isMuted
                    ? 'bg-danger-soft'
                    : status === 'listening' || status === 'transcribing'
                    ? 'bg-primary'
                    : 'bg-primary/10'
                  : 'bg-card'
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
                  <MicOff size={20} color={colors.danger} />
                ) : (
                  <Mic
                    size={20}
                    color={
                      status === 'listening' || status === 'transcribing'
                        ? colors.onPrimary
                        : colors.primary
                    }
                  />
                )
              ) : (
                <Mic size={20} color={colors.mutedForeground} />
              )}
            </Pressable>

            {/* Text Input for Typing to AI */}
            <TextInput
              accessibilityLabel={"Type a message or command..."}
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={handleSendText}
              onFocus={() => {
                if (status === 'listening' || status === 'transcribing') {
                  cancelListening();
                }
              }}
              placeholder="Type a message or command..."
              placeholderTextColor={colors.subtle}
              className="min-w-0 flex-1 px-2 py-2 text-base text-foreground"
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
                className="h-11 w-11 items-center justify-center rounded-full"
                accessibilityLabel="Stop response"
              >
                <Square size={14} color={colors.onDestructive} />
              </Button>
            ) : (
              <Button
                variant="default"
                size="icon"
                onPress={handleSendText}
                disabled={!inputText.trim() || isGeneratingText}
                className="h-11 w-11 items-center justify-center rounded-full"
                accessibilityLabel="Send message"
              >
                <Send size={18} color={colors.onPrimary} />
              </Button>
            )}
          </View>

          {/* Voice Mode Active Controls Row: End Voice Session / Switch to Text */}
          {isVoiceMode && !keyboardShown && (
            <View className="mt-3 w-full flex-row items-center justify-between">
              <Pressable
                onPress={switchToChatMode}
                className="min-h-touch flex-row items-center gap-2 rounded-full px-3 active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="Switch to text mode"
              >
                <MessageSquare size={16} color={colors.mutedForeground} />
                <Text className="text-xs font-semibold text-muted-foreground">Switch to Text</Text>
              </Pressable>

              <Button
                variant="destructive"
                size="sm"
                onPress={handleClose}
                leftIcon={PhoneOff}
                accessibilityLabel="End voice assistant session"
              >
                End Call
              </Button>
            </View>
          )}

          {/* Apple Guideline 1.2 & Generative AI Compliance Disclaimer */}
          <View className="w-full items-center pb-0.5 pt-2">
            <Text className="text-center text-2xs font-medium text-muted-foreground">
              Nahom AI can make mistakes. Verify critical actions and maintenance details.
            </Text>
          </View>
        </View>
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
