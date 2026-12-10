import { useCallback, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from '@/src/utils/safeRouter';
import { AppState, AppStateStatus, Platform } from 'react-native';

import {
  openModal,
  closeModal,
  setMode,
  setIsGeneratingText,
  setStatus,
  setError,
  setMuted,
  setTtsEnabled,
  toggleTtsEnabled,
  setTranscriptSnippet,
  incrementElapsed,
  setAuthorizedFeatures,
  setMaxDurationSeconds,
  setLastNavigatedScreen,
  setConversationState,
  resetVoiceSession,
  addMessage,
  editAndTruncateMessages,
  updateLastAssistantMessage,
  clearMessages,
  setSelectedVoiceId,
  VoiceAssistantStatus,
  AssistantMessage,
} from '../store/voiceAssistantSlice';
import {
  requestSessionToken,
  releaseAssistantSession,
  sendChatMessage,
  executeAssistantTool,
  fetchAssistantConfig,
  AssistantFeature,
} from '../services/aiAssistantApi';
import speechRecognitionService from '../services/speechRecognitionService';
import textToSpeechService from '../services/textToSpeechService';
import { validateVoiceNavigation } from '../services/voiceNavigationGuard';
import storage from '../../../utils/storage';
import {
  VOICE_PRESETS,
  DEFAULT_VOICE_ID,
  getVoicePreset,
  VOICE_STORAGE_KEY,
  VoicePreset,
} from '../constants/voicePresets';

const EMPTY_FEATURES: AssistantFeature[] = [];
const EMPTY_MESSAGES: AssistantMessage[] = [];

export const useVoiceAssistant = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  const status = useSelector(
    (state: any) => (state.voiceAssistant?.status || 'idle') as VoiceAssistantStatus
  );
  const mode = useSelector(
    (state: any) => (state.voiceAssistant?.mode || 'chat') as 'chat' | 'voice'
  );
  const isModalOpen = useSelector((state: any) => Boolean(state.voiceAssistant?.isModalOpen));
  const isMuted = useSelector((state: any) => Boolean(state.voiceAssistant?.isMuted));
  const isTtsEnabled = useSelector((state: any) =>
    state.voiceAssistant?.isTtsEnabled !== undefined ? Boolean(state.voiceAssistant.isTtsEnabled) : true
  );
  const isGeneratingText = useSelector((state: any) => Boolean(state.voiceAssistant?.isGeneratingText));
  const errorMessage = useSelector((state: any) => state.voiceAssistant?.errorMessage as string | null);
  const transcriptSnippet = useSelector(
    (state: any) => (state.voiceAssistant?.transcriptSnippet || '') as string
  );
  const elapsedSeconds = useSelector((state: any) => (state.voiceAssistant?.elapsedSeconds || 0) as number);
  const maxDurationSeconds = useSelector(
    (state: any) => (state.voiceAssistant?.maxDurationSeconds || 600) as number
  );
  const authorizedFeatures = useSelector(
    (state: any) => (state.voiceAssistant?.authorizedFeatures || EMPTY_FEATURES) as AssistantFeature[]
  );
  const lastNavigatedScreen = useSelector(
    (state: any) => state.voiceAssistant?.lastNavigatedScreen as string | null
  );
  const conversationState = useSelector((state: any) => state.voiceAssistant?.conversationState || null);
  const messages = useSelector(
    (state: any) => (state.voiceAssistant?.messages || EMPTY_MESSAGES) as AssistantMessage[]
  );
  const currentUser = useSelector((state: any) => state.auth?.user || null);
  const selectedVoiceId = useSelector(
    (state: any) => (state.voiceAssistant?.selectedVoiceId || DEFAULT_VOICE_ID) as string
  );
  const currentVoice = getVoicePreset(selectedVoiceId);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resumeListeningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const currentSessionIdRef = useRef<string | null>(null);
  const isMutedRef = useRef(isMuted);
  const isTtsEnabledRef = useRef(isTtsEnabled);
  const authorizedFeaturesRef = useRef(authorizedFeatures);
  const statusRef = useRef(status);
  const isModalOpenRef = useRef(isModalOpen);
  const modeRef = useRef(mode);
  const messagesRef = useRef(messages);
  const conversationStateRef = useRef(conversationState);
  const selectedVoiceIdRef = useRef(selectedVoiceId);
  const currentVoiceRef = useRef(currentVoice);
  const isSubmittingVoiceRef = useRef(false);
  const transcriptSnippetRef = useRef('');
  const startListeningRef = useRef<() => Promise<void>>(() => Promise.resolve());

  useEffect(() => {
    selectedVoiceIdRef.current = selectedVoiceId;
    currentVoiceRef.current = getVoicePreset(selectedVoiceId);
  }, [selectedVoiceId]);

  useEffect(() => {
    let isMounted = true;
    storage.getItem(VOICE_STORAGE_KEY).then((savedVoiceId) => {
      if (isMounted && savedVoiceId && savedVoiceId !== selectedVoiceIdRef.current) {
        const matched = VOICE_PRESETS.find((v) => v.id === savedVoiceId);
        if (matched) {
          dispatch(setSelectedVoiceId(savedVoiceId));
        }
      }
    });
    return () => {
      isMounted = false;
    };
  }, [dispatch]);

  const changeVoice = useCallback(
    async (voiceId: string) => {
      const preset = getVoicePreset(voiceId);
      dispatch(setSelectedVoiceId(preset.id));
      try {
        await storage.setItem(VOICE_STORAGE_KEY, preset.id);
      } catch {
        // Safe ignore
      }
    },
    [dispatch]
  );

  const previewVoice = useCallback(
    async (voiceId: string) => {
      const preset = getVoicePreset(voiceId);
      await textToSpeechService.stop();
      await textToSpeechService.speak(preset.samplePhrase, {
        language: preset.language,
        pitch: preset.pitch,
        rate: preset.rate,
        voice: preset.systemVoiceIdentifier,
      });
    },
    []
  );

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    isTtsEnabledRef.current = isTtsEnabled;
  }, [isTtsEnabled]);

  useEffect(() => {
    authorizedFeaturesRef.current = authorizedFeatures;
  }, [authorizedFeatures]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    isModalOpenRef.current = isModalOpen;
  }, [isModalOpen]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    messagesRef.current = messages;
    transcriptSnippetRef.current = transcriptSnippet;
  }, [messages]);

  useEffect(() => {
    conversationStateRef.current = conversationState;
  }, [conversationState]);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (resumeListeningTimerRef.current) {
      clearTimeout(resumeListeningTimerRef.current);
      resumeListeningTimerRef.current = null;
    }
  }, []);

  /**
   * Stops ongoing speech playback immediately.
   */
  const stopSpeaking = useCallback(async () => {
    await textToSpeechService.stop();
    if (statusRef.current === 'speaking') {
      dispatch(setStatus('idle'));
    }
  }, [dispatch]);

  /**
   * Cancels any active listening session.
   */
  const cancelListening = useCallback(async () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    await speechRecognitionService.cancelListening();
    dispatch(setTranscriptSnippet(''));
    if (statusRef.current === 'listening' || statusRef.current === 'transcribing') {
      dispatch(setStatus('idle'));
    }
  }, [dispatch]);

  /**
   * Full session termination: stops voice recognition, speech playback, releases temporary locks.
   */
  const endVoiceSession = useCallback(async () => {
    clearTimer();
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    isSubmittingVoiceRef.current = false;

    await speechRecognitionService.cancelListening();
    await textToSpeechService.stop();

    if (currentSessionIdRef.current) {
      const activeSessionId = currentSessionIdRef.current;
      currentSessionIdRef.current = null;
      try {
        await releaseAssistantSession(activeSessionId);
      } catch {
        // Safe ignore
      }
    }

    dispatch(resetVoiceSession());
  }, [clearTimer, dispatch]);

  const endSession = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    dispatch(setIsGeneratingText(false));
    await endVoiceSession();
  }, [endVoiceSession, dispatch]);

  const handleClose = useCallback(async () => {
    await endSession();
    dispatch(closeModal());
  }, [endSession, dispatch]);

  /**
   * Stops ongoing generation or speech synthesis (barge-in / interruption).
   */
  const interruptAssistant = useCallback(() => {
    clearTimer();
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    dispatch(setIsGeneratingText(false));
    speechRecognitionService.cancelListening();
    textToSpeechService.stop();
    isSubmittingVoiceRef.current = false;
    dispatch(setStatus('idle'));
  }, [clearTimer, dispatch]);

  /**
   * Internal submission pipeline for both transcribed voice and typed text.
   * Directly consumes the canonical backend /api/v1/ai-assistant/chat endpoint.
   */
  const executeChatRequest = useCallback(
    async (text: string, isFromVoice: boolean = false, attachments: any[] = []): Promise<boolean> => {
      const trimmed = (text || '').trim();
      const hasAttachments = Array.isArray(attachments) && attachments.length > 0;
      if (!trimmed && !hasAttachments) return false;

      // Deduplication guard for voice submissions
      if (isFromVoice) {
        if (!speechRecognitionService.canSubmit(trimmed)) {
          return false;
        }
        speechRecognitionService.markSubmitted(trimmed);
      }

      // Stop any active speech before starting new conversational turn
      await textToSpeechService.stop();

      // 1. Append user bubble with attachments metadata
      dispatch(
        addMessage({
          id: `user_${Date.now()}`,
          sender: 'user',
          text: trimmed || (hasAttachments ? `${attachments.length} photo(s) attached` : ''),
          timestamp: Date.now(),
          metadata: hasAttachments ? { attachments } : undefined,
        })
      );

      // 2. Set processing state
      dispatch(setStatus('processing'));
      dispatch(setIsGeneratingText(true));

      const assistantMsgId = `assistant_${Date.now() + 1}`;
      dispatch(
        addMessage({
          id: assistantMsgId,
          sender: 'assistant',
          text: '',
          timestamp: Date.now(),
        })
      );

      try {
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
        }
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        const historyList = messagesRef.current
          .filter((m) => m && m.text && m.text.trim().length > 0 && !m.isError)
          .slice(-15)
          .map((m) => ({
            role: (m.sender === 'user' ? 'user' : 'model') as 'user' | 'model',
            text: m.text.trim(),
          }));

        const currentConvState = conversationStateRef.current || conversationState;
        const cleanConversationState =
          currentConvState && typeof currentConvState === 'object'
            ? currentConvState
            : undefined;

        const payloadAttachments = hasAttachments
          ? await Promise.all(
              attachments.map(async (a: any) => {
                if (typeof a === 'string') return a;
                if (a.data && typeof a.data === 'string') return a.data;
                if (a.base64 && typeof a.base64 === 'string') {
                  return a.base64.startsWith('data:')
                    ? a.base64
                    : `data:${a.type || 'image/jpeg'};base64,${a.base64}`;
                }
                if (a.file && Platform.OS === 'web' && typeof FileReader !== 'undefined') {
                  try {
                    return await new Promise<string>((resolve) => {
                      const reader = new FileReader();
                      reader.onload = () => resolve(reader.result as string);
                      reader.onerror = () => resolve(a.uri || a.url || '');
                      reader.readAsDataURL(a.file);
                    });
                  } catch {}
                }
                if (a.uri && typeof a.uri === 'string' && a.uri.startsWith('data:')) return a.uri;
                if (a.uri && typeof a.uri === 'string' && a.uri.startsWith('file://') && Platform.OS !== 'web') {
                  try {
                    const FileSystem = require('expo-file-system');
                    const b64 = await FileSystem.readAsStringAsync(a.uri, { encoding: FileSystem.EncodingType.Base64 });
                    if (b64) return `data:${a.type || 'image/jpeg'};base64,${b64}`;
                  } catch {}
                }
                return a.uri || a.url || '';
              })
            )
          : undefined;

        const result = await sendChatMessage(
          {
            message: trimmed || (hasAttachments ? `${attachments.length} photo(s) attached` : ''),
            history: historyList,
            attachments: payloadAttachments,
            context: {
              currentRoute: (router as any)?.pathname || '',
              ...(cleanConversationState ? { conversationState: cleanConversationState } : {}),
            },
          },
          abortController.signal
        );

        if (result) {
          if (result.conversationState) {
            conversationStateRef.current = result.conversationState;
            dispatch(setConversationState(result.conversationState));
          }

          const primaryText = result.message || result.reply || 'Here is what I found for you.';
          const primaryAction =
            (result.actions && result.actions[0]) ||
            (result.toolCall
              ? {
                  route: result.toolCall.targetRoute || '',
                  targetName: result.toolCall.targetName || '',
                  category: result.toolCall.category,
                  screenId: result.toolCall.args?.screenId,
                }
              : null);

          dispatch(
            updateLastAssistantMessage({
              text: primaryText,
              isError: false,
              metadata: primaryAction
                ? {
                    targetRoute: primaryAction.route,
                    targetName: primaryAction.targetName,
                    category: primaryAction.category,
                    screenId: primaryAction.screenId,
                    data: result.data,
                    actionCard: primaryAction,
                  }
                : (result.data ? { data: result.data } : undefined),
            })
          );

          if (primaryAction?.targetName) {
            dispatch(setLastNavigatedScreen(primaryAction.targetName));
          }

          // Auto-Navigation Support: When backend signals immediate navigation (e.g. Archetype selected)
          const shouldAutoNavigate =
            (result as any).status === 'navigating' ||
            (result as any).autoNavigate === true ||
            (result.data as any)?.autoNavigate === true ||
            (result.conversationState?.activeIntent === 'amenity_create' &&
              result.conversationState?.collectedDetails?.archetype &&
              primaryAction?.route?.includes('admin-master'));

          if (shouldAutoNavigate && primaryAction?.route) {
            setTimeout(() => {
              navigateToFeature(primaryAction.route!);
            }, 300);
          }

          // Check if this turn requires explicit action confirmation
          const isAwaitingConfirmation =
            result.conversationState?.awaitingConfirmation ||
            result.actions?.some((a) => a.type === 'confirmation') ||
            result.status === 'clarification';

          if (isAwaitingConfirmation) {
            dispatch(setStatus('awaiting_confirmation'));
          }

          // Text-to-Speech Playback (spoken when enabled or in voice mode)
          const shouldSpeak = isTtsEnabledRef.current && (isFromVoice || modeRef.current === 'voice');

          const resumeListeningIfInVoiceMode = () => {
            if (
              modeRef.current === 'voice' &&
              isModalOpenRef.current &&
              !isMutedRef.current
            ) {
              if (resumeListeningTimerRef.current) {
                clearTimeout(resumeListeningTimerRef.current);
              }
              // 750ms buffer to allow acoustic room decay and physical speaker output to clear
              resumeListeningTimerRef.current = setTimeout(() => {
                resumeListeningTimerRef.current = null;
                if (
                  modeRef.current === 'voice' &&
                  isModalOpenRef.current &&
                  !isMutedRef.current &&
                  statusRef.current !== 'listening' &&
                  statusRef.current !== 'transcribing' &&
                  statusRef.current !== 'processing' &&
                  statusRef.current !== 'speaking'
                ) {
                  startListeningRef.current?.();
                }
              }, 750);
            }
          };

          if (shouldSpeak && primaryText) {
            dispatch(setStatus('speaking'));
            await textToSpeechService.speak(primaryText, {
              language: currentVoiceRef.current.language,
              pitch: currentVoiceRef.current.pitch,
              rate: currentVoiceRef.current.rate,
              voice: currentVoiceRef.current.systemVoiceIdentifier,
              fishAudioModelId: currentVoiceRef.current.fishAudioModelId,
              onDone: () => {
                if (statusRef.current === 'speaking') {
                  dispatch(setStatus(isAwaitingConfirmation ? 'awaiting_confirmation' : 'idle'));
                  resumeListeningIfInVoiceMode();
                }
              },
              onError: () => {
                if (statusRef.current === 'speaking') {
                  dispatch(setStatus(isAwaitingConfirmation ? 'awaiting_confirmation' : 'idle'));
                  resumeListeningIfInVoiceMode();
                }
              },
              onStopped: () => {
                if (statusRef.current === 'speaking') {
                  dispatch(setStatus(isAwaitingConfirmation ? 'awaiting_confirmation' : 'idle'));
                  resumeListeningIfInVoiceMode();
                }
              },
            });
          } else if (!isAwaitingConfirmation) {
            resumeListeningIfInVoiceMode();
            dispatch(setStatus('idle'));
          }
        }
        return true;
      } catch (err: any) {
        if (err?.name === 'CanceledError' || err?.name === 'AbortError') {
          return false;
        }

        const serverError = err?.response?.data?.message;
        const details = err?.response?.data?.details;
        let fallbackText = (err?.response?.status === 404 || (typeof serverError === 'string' && serverError.includes('Not Found')))
          ? 'I couldn\'t connect to the assistant just now. Try again in a moment.'
          : (serverError ? `${serverError}` : 'I encountered an issue connecting to the AI assistant. Please check your network and tap Retry.');

        if (details && Array.isArray(details) && details.length > 0) {
          const detailMsg = details
            .map((d: any) => `${d.field ? `${d.field}: ` : ''}${d.message}`)
            .join(', ');
          fallbackText = `${serverError} (${detailMsg})`;
        }

        dispatch(
          updateLastAssistantMessage({
            text: fallbackText,
            isError: true,
            failedPrompt: trimmed,
          })
        );

        dispatch(setError(fallbackText));
        dispatch(setStatus('error'));

        if (isTtsEnabledRef.current && (isFromVoice || modeRef.current === 'voice')) {
          textToSpeechService.speak(
            serverError || 'Sorry, I encountered an issue connecting to the assistant. Please try again.',
            {
              language: currentVoiceRef.current.language,
              pitch: currentVoiceRef.current.pitch,
              rate: currentVoiceRef.current.rate,
              voice: currentVoiceRef.current.systemVoiceIdentifier,
              fishAudioModelId: currentVoiceRef.current.fishAudioModelId,
              onDone: () => {
                if (statusRef.current === 'speaking') dispatch(setStatus('error'));
              },
            }
          );
        }

        return false;
      } finally {
        dispatch(setIsGeneratingText(false));
        abortControllerRef.current = null;
        isSubmittingVoiceRef.current = false;
        speechRecognitionService.resetSubmission();
      }
    },
    [dispatch, conversationState, router]
  );

  /**
   * Starts capturing speech and transcribing in real-time.
   */
  const startListening = useCallback(async () => {
    if (
      statusRef.current === 'listening' ||
      statusRef.current === 'transcribing' ||
      statusRef.current === 'processing'
    ) {
      return;
    }

    // Stop ongoing speech before listening
    await textToSpeechService.stop();

    dispatch(setStatus('requesting_permission'));

    const hasPermission = await speechRecognitionService.checkPermission();
    if (!hasPermission) {
      const granted = await speechRecognitionService.requestPermission();
      if (!granted) {
        dispatch(setStatus('permission_denied'));
        return;
      }
    }

    if (!speechRecognitionService.isAvailable()) {
      dispatch(setStatus('idle'));
      dispatch(
        setError('Speech recognition is not supported on this device. You can chat seamlessly using text below.')
      );
      return;
    }

    dispatch(setStatus('listening'));
    dispatch(setTranscriptSnippet(''));

    try {
      await speechRecognitionService.startListening(
        {
          onStart: () => {
            dispatch(setStatus('listening'));
          },
          onResult: ({ transcript, isFinal }) => {
            const trimmed = (transcript || '').trim();
            transcriptSnippetRef.current = trimmed;
            dispatch(setTranscriptSnippet(trimmed));

            // Immediate barge-in: If user speaks while assistant was speaking, cut off audio output
            if (statusRef.current === 'speaking') {
              textToSpeechService.stop().catch(() => {});
            }

            if (silenceTimerRef.current) {
              clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = null;
            }

            // Incomplete grammatical trailing particle guard
            const endsWithTrailingParticle =
              /\b(?:and|or|to|for|in|my|at|with|is|the|a|an|about|on|because|please|can\s+you|could\s+you|i\s+want\s+to|what\s+about)\s*$/i.test(
                trimmed
              );

            // Adaptive silence duration:
            // 1200ms for short atomic confirmation/options, 2000ms for descriptive requests
            const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
            const adaptiveSilenceMs = wordCount <= 2 ? 1200 : 2000;

            if (!isFinal) {
              if (statusRef.current !== 'transcribing') {
                dispatch(setStatus('transcribing'));
              }
              // Only arm submission if not ending in a dangling conjunction or preposition
              if (trimmed && !endsWithTrailingParticle) {
                silenceTimerRef.current = setTimeout(() => {
                  silenceTimerRef.current = null;
                  const snippet = (transcriptSnippetRef.current || '').trim();
                  if (
                    snippet &&
                    !isSubmittingVoiceRef.current &&
                    (statusRef.current === 'listening' || statusRef.current === 'transcribing')
                  ) {
                    isSubmittingVoiceRef.current = true;
                    speechRecognitionService.stopListening();
                    executeChatRequest(snippet, true);
                  }
                }, adaptiveSilenceMs);
              }
            } else {
              // Final transcription delivered
              const finalTranscript = trimmed;
              if (!finalTranscript) {
                dispatch(setStatus('idle'));
                return;
              }

              if (isSubmittingVoiceRef.current) return;
              isSubmittingVoiceRef.current = true;

              speechRecognitionService.stopListening();
              executeChatRequest(finalTranscript, true);
            }
          },
          onError: (err) => {
            if (silenceTimerRef.current) {
              clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = null;
            }
            isSubmittingVoiceRef.current = false;
            speechRecognitionService.resetSubmission();
            // Ignore aborted or no-speech events cleanly
            if (err.message.includes('aborted') || err.message.includes('no-speech')) {
              dispatch(setStatus('idle'));
              return;
            }
            dispatch(setError(err.message || 'Speech recognition failed'));
            dispatch(setStatus('error'));
          },
          onEnd: () => {
            if (silenceTimerRef.current) {
              clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = null;
            }
            if (statusRef.current === 'listening' || statusRef.current === 'transcribing') {
              if (!isSubmittingVoiceRef.current) {
                const pendingSnippet = (transcriptSnippetRef.current || '').trim();
                if (pendingSnippet) {
                  isSubmittingVoiceRef.current = true;
                  executeChatRequest(pendingSnippet, true);
                  return;
                }
                dispatch(setStatus('idle'));
              }
            }
          },
        },
        {
          lang: currentVoiceRef.current.language || 'en-IN',
        }
      );
    } catch (err: any) {
      dispatch(setError(err?.message || 'Failed to start microphone'));
      dispatch(setStatus('error'));
    }
  }, [dispatch, executeChatRequest]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  /**
   * Starts a voice session: initializes config and starts listening immediately.
   */
  const startVoiceSession = useCallback(async () => {
    dispatch(setMode('voice'));
    dispatch(openModal());

    // Fetch authorized config in background if not already loaded
    if (authorizedFeaturesRef.current.length === 0) {
      fetchAssistantConfig()
        .then((cfg) => {
          if (cfg?.authorizedFeatures) {
            dispatch(setAuthorizedFeatures(cfg.authorizedFeatures));
          }
        })
        .catch(() => {});
    }

    await startListening();
  }, [dispatch, startListening]);

  /**
   * Opens the assistant interface with an optional mode ('chat' | 'voice').
   */
  const openAssistant = useCallback(
    async (options?: { mode?: 'chat' | 'voice' }) => {
      const targetMode = options?.mode || 'chat';
      dispatch(openModal());

      if (messages.length === 0) {
        const firstName = currentUser?.name ? `, ${currentUser.name.trim().split(' ')[0]}` : '';
        const unitNo = currentUser?.unitNumber || currentUser?.unit || currentUser?.villaNumber || '';
        const unitSuffix = unitNo ? ` for Unit ${unitNo}` : '';
        dispatch(
          addMessage({
            id: 'welcome_assistant',
            sender: 'assistant',
            text: `Hi${firstName}! I'm Nexa, your NAHOM assistant. How can I help you${unitSuffix} today? You can speak or type to check expenses, unpaid invoices, amenities, bookings, complaints, visitors, or notices.`,
            timestamp: Date.now(),
          })
        );
      }

      if (targetMode === 'voice') {
        await startVoiceSession();
      } else {
        dispatch(setMode('chat'));
      }
    },
    [dispatch, messages.length, currentUser, startVoiceSession]
  );

  const startSession = useCallback(async () => {
    await openAssistant({ mode: 'chat' });
  }, [openAssistant]);

  const switchToVoiceMode = useCallback(async () => {
    await startVoiceSession();
  }, [startVoiceSession]);

  const switchToChatMode = useCallback(async () => {
    await cancelListening();
    await textToSpeechService.stop();
    dispatch(setMode('chat'));
    dispatch(setStatus('idle'));
  }, [cancelListening, dispatch]);

  const toggleMute = useCallback(() => {
    dispatch(setMuted(!isMuted));
  }, [dispatch, isMuted]);

  const toggleTts = useCallback(() => {
    const nextVal = !isTtsEnabled;
    dispatch(setTtsEnabled(nextVal));
    if (!nextVal) {
      textToSpeechService.stop();
    }
  }, [dispatch, isTtsEnabled]);

  /**
   * Primary Mic Button interaction handler:
   * - In voice mode:
   *   - If assistant is speaking: interrupt immediately.
   *   - If listening/transcribing: if speech snippet exists, finalize and submit immediately; else toggle mute.
   *   - Otherwise: start listening.
   * - In chat mode: switch to voice mode and start listening.
   */
  const handleMicButtonPress = useCallback(async () => {
    const isVoice = modeRef.current === 'voice' || statusRef.current !== 'idle';
    if (isVoice) {
      if (statusRef.current === 'speaking') {
        interruptAssistant();
        return;
      }
      if (statusRef.current === 'listening' || statusRef.current === 'transcribing') {
        const snippet = (transcriptSnippetRef.current || '').trim();
        if (snippet && !isSubmittingVoiceRef.current) {
          isSubmittingVoiceRef.current = true;
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
          }
          await speechRecognitionService.stopListening();
          executeChatRequest(snippet, true);
        } else {
          toggleMute();
        }
        return;
      }
      await startListening();
    } else {
      await switchToVoiceMode();
    }
  }, [interruptAssistant, executeChatRequest, toggleMute, startListening, switchToVoiceMode]);

  const sendTextMessage = useCallback(
    async (text: string, attachments?: any[]): Promise<boolean> => {
      return await executeChatRequest(text, false, attachments || []);
    },
    [executeChatRequest]
  );

  const editUserPrompt = useCallback(
    async (messageId: string, newText: string): Promise<boolean> => {
      const trimmed = (newText || '').trim();
      if (!trimmed || isGeneratingText) return false;

      // 1. Interrupt any active speech or in-flight generation
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      await textToSpeechService.stop();

      // 2. Find target message index and capture history strictly prior to this turn
      const allMsgs = messagesRef.current || [];
      const targetIdx = allMsgs.findIndex((m) => m.id === messageId);
      if (targetIdx === -1) return false;

      const priorHistory = allMsgs
        .slice(0, targetIdx)
        .filter((m) => m && m.text && m.text.trim().length > 0 && !m.isError)
        .slice(-15)
        .map((m) => ({
          role: (m.sender === 'user' ? 'user' : 'model') as 'user' | 'model',
          text: m.text.trim(),
        }));

      // 3. Dispatch Redux action to update user message text and truncate messages after it
      dispatch(editAndTruncateMessages({ messageId, newText: trimmed }));

      // 4. Set processing state and create new assistant response placeholder
      dispatch(setStatus('processing'));
      dispatch(setIsGeneratingText(true));

      const assistantMsgId = `assistant_${Date.now() + 1}`;
      dispatch(
        addMessage({
          id: assistantMsgId,
          sender: 'assistant',
          text: '',
          timestamp: Date.now(),
        })
      );

      try {
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        const result = await sendChatMessage(
          {
            message: trimmed,
            history: priorHistory,
            context: {
              currentRoute: (router as any)?.pathname || '',
            },
          },
          abortController.signal
        );

        if (result) {
          if (result.conversationState) {
            conversationStateRef.current = result.conversationState;
            dispatch(setConversationState(result.conversationState));
          }

          const primaryText = result.message || result.reply || 'Here is what I found for you.';
          const primaryAction =
            (result.actions && result.actions[0]) ||
            (result.toolCall
              ? {
                  route: result.toolCall.targetRoute || '',
                  targetName: result.toolCall.targetName || '',
                  category: result.toolCall.category,
                  screenId: result.toolCall.args?.screenId,
                }
              : null);

          dispatch(
            updateLastAssistantMessage({
              text: primaryText,
              isError: false,
              metadata: primaryAction
                ? {
                    targetRoute: primaryAction.route,
                    targetName: primaryAction.targetName,
                    category: primaryAction.category,
                    screenId: primaryAction.screenId,
                    data: result.data,
                    actionCard: primaryAction,
                  }
                : (result.data ? { data: result.data } : undefined),
            })
          );

          if (primaryAction?.targetName) {
            dispatch(setLastNavigatedScreen(primaryAction.targetName));
          }

          // Auto-Navigation Support: When backend signals immediate navigation (e.g. Archetype selected)
          const shouldAutoNavigate =
            (result as any).status === 'navigating' ||
            (result as any).autoNavigate === true ||
            (result.data as any)?.autoNavigate === true ||
            (result.conversationState?.activeIntent === 'amenity_create' &&
              result.conversationState?.collectedDetails?.archetype &&
              primaryAction?.route?.includes('admin-master'));

          if (shouldAutoNavigate && primaryAction?.route) {
            setTimeout(() => {
              navigateToFeature(primaryAction.route!);
            }, 300);
          }

          const isAwaitingConfirmation =
            result.conversationState?.awaitingConfirmation ||
            result.actions?.some((a) => a.type === 'confirmation') ||
            result.status === 'clarification';

          if (isAwaitingConfirmation) {
            dispatch(setStatus('awaiting_confirmation'));
          } else {
            dispatch(setStatus('idle'));
          }

          if (isTtsEnabledRef.current && primaryText && !isAwaitingConfirmation) {
            await textToSpeechService.speak(primaryText, {
              language: currentVoiceRef.current.language,
              pitch: currentVoiceRef.current.pitch,
              rate: currentVoiceRef.current.rate,
              voice: currentVoiceRef.current.systemVoiceIdentifier,
              fishAudioModelId: currentVoiceRef.current.fishAudioModelId,
              onStart: () => dispatch(setStatus('speaking')),
              onDone: () => dispatch(setStatus('idle')),
              onError: () => dispatch(setStatus('idle')),
            });
          }
        }
        return true;
      } catch (err: any) {
        if (err?.name === 'CanceledError' || err?.name === 'AbortError') {
          return false;
        }

        const serverError = err?.response?.data?.message;
        const details = err?.response?.data?.details;
        let fallbackText = (err?.response?.status === 404 || (typeof serverError === 'string' && serverError.includes('Not Found')))
          ? 'I couldn\'t connect to the assistant just now. Try again in a moment.'
          : (serverError ? `${serverError}` : 'I encountered an issue connecting to the AI assistant. Please check your network and tap Retry.');

        if (details && Array.isArray(details) && details.length > 0) {
          const detailMsg = details
            .map((d: any) => `${d.field ? `${d.field}: ` : ''}${d.message}`)
            .join(', ');
          fallbackText = `${serverError} (${detailMsg})`;
        }

        dispatch(
          updateLastAssistantMessage({
            text: fallbackText,
            isError: true,
            failedPrompt: trimmed,
          })
        );
        dispatch(setError(fallbackText));
        dispatch(setStatus('error'));
        return false;
      } finally {
        dispatch(setIsGeneratingText(false));
        abortControllerRef.current = null;
      }
    },
    [dispatch, isGeneratingText, router]
  );

  const confirmAction = useCallback(
    async (actionId: string, confirmationToken: string) => {
      if (actionId && confirmationToken) {
        const nextState = {
          ...(conversationStateRef.current || conversationState || {}),
          awaitingConfirmation: true,
          pendingAction: {
            id: actionId,
            confirmationToken,
          },
        };
        conversationStateRef.current = nextState;
        dispatch(setConversationState(nextState));
      }
      await executeChatRequest('Confirm', false);
    },
    [conversationState, dispatch, executeChatRequest]
  );

  const cancelAction = useCallback(
    async (actionId: string) => {
      if (actionId) {
        const nextState = {
          ...(conversationStateRef.current || conversationState || {}),
          awaitingConfirmation: true,
          pendingAction: {
            id: actionId,
          },
        };
        conversationStateRef.current = nextState;
        dispatch(setConversationState(nextState));
      }
      await executeChatRequest('Cancel', false);
    },
    [conversationState, dispatch, executeChatRequest]
  );

  const clearChat = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    speechRecognitionService.cancelListening();
    textToSpeechService.stop();
    dispatch(setIsGeneratingText(false));
    dispatch(clearMessages());
    dispatch(setStatus('idle'));
  }, [clearTimer, dispatch]);

  const navigateToFeature = useCallback(
    (route: string) => {
      if (!route) return;
      try {
        dispatch(closeModal());

        // Parse path and query parameters cleanly for Expo Router stack transitions
        const [pathname, queryString] = route.split('?');
        const params: Record<string, string> = {};
        if (queryString) {
          const pairs = queryString.split('&');
          pairs.forEach((pair) => {
            const [k, v] = pair.split('=');
            if (k) params[decodeURIComponent(k)] = decodeURIComponent(v || '');
          });
        }

        // Defer stack transition until after BottomSheet dismiss tick so navigation is not aborted
        setTimeout(() => {
          try {
            router.push(route as any);
          } catch (directErr) {
            console.warn('Direct router.push(route) failed, attempting pathname+params push:', directErr);
            if (Object.keys(params).length > 0) {
              router.push({ pathname: pathname as any, params });
            } else {
              router.push(pathname as any);
            }
          }
        }, 150);
      } catch (err) {
        console.warn('Failed to navigate to route:', route, err);
      }
    },
    [dispatch, router]
  );

  // AppState Backgrounding Guard:
  // Immediately stops speech recognition and speech synthesis if app transitions to background
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState.match(/inactive|background/)) {
        speechRecognitionService.cancelListening();
        textToSpeechService.stop();
        if (
          statusRef.current === 'listening' ||
          statusRef.current === 'transcribing' ||
          statusRef.current === 'speaking'
        ) {
          dispatch(setStatus('idle'));
        }
      }
    });

    return () => {
      subscription.remove();
    };
  }, [dispatch]);

  // Clean up on component unmount
  useEffect(() => {
    return () => {
      clearTimer();
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      speechRecognitionService.cancelListening();
      textToSpeechService.stop();
      if (currentSessionIdRef.current) {
        const idToRelease = currentSessionIdRef.current;
        currentSessionIdRef.current = null;
        releaseAssistantSession(idToRelease).catch(() => {});
      }
    };
  }, [clearTimer]);

  return {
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
    authorizedFeatures,
    lastNavigatedScreen,
    messages,
    startSession,
    startVoiceSession,
    endVoiceSession,
    endSession,
    openAssistant,
    handleClose,
    toggleMute,
    toggleTts,
    handleMicButtonPress,
    sendTextMessage,
    editUserPrompt,
    confirmAction,
    cancelAction,
    clearChat,
    interruptAssistant,
    switchToVoiceMode,
    switchToChatMode,
    navigateToFeature,
    retryPermission: startVoiceSession,
    startListening,
    cancelListening,
    stopSpeaking,
    selectedVoiceId,
    currentVoice,
    voicePresets: VOICE_PRESETS,
    changeVoice,
    previewVoice,
  };
};

export default useVoiceAssistant;
