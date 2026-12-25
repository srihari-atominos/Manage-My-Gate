import { Icon } from '@/components/ui/icon';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Mic, Square } from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { ScrollContainer } from '@/components/layout/ScrollContainer';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { TextInput } from '@/components/forms/TextInput';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { PressableScale } from '@/lib/theme/motion';
import apiClient from '@/src/services/apiClient';
import { parseBackendError } from '@/src/utils/validation';
import complaintService from '@/src/features/complaints/services/complaintService';
import visitorService from '@/src/features/visitor/services/visitorService';
import { speechRecognitionService } from '@/src/features/voiceAssistant/services/speechRecognitionService';
import { hasAiConsent } from '@/src/features/voiceAssistant/utils/aiConsent';

interface Draft {
  intent: 'complaint' | 'visitor' | 'unknown';
  category?: string;
  title?: string;
  passType?: 'GUEST' | 'DELIVERY' | 'CAB';
  visitorName?: string;
  time?: { hour: number; minute: number } | null;
  dayOffset?: number;
  villaId?: string | null;
}

const TEXT = {
  'en-IN': {
    tap: 'Tap and speak', listening: 'Listening… tap to stop', examples: 'Say: "Call plumber" or "My son is coming at 5"',
    heard: 'You said', complaint: 'Send this complaint?', visitor: 'Allow this visitor at the gate?',
    unknown: 'Sorry, I did not understand. Please say it again.', yes: 'Yes, send', no: 'No, try again',
    phone: "Visitor's phone number", sentComplaint: 'Done. Your complaint has been sent.',
    sentVisitor: 'Done. The visitor pass is ready.', now: 'now',
  },
  'ta-IN': {
    tap: 'தொட்டு பேசுங்கள்', listening: 'கேட்கிறேன்… நிறுத்த தொடவும்', examples: 'சொல்லுங்கள்: "பிளம்பர் கூப்பிடு" அல்லது "என் மகன் 5 மணிக்கு வருகிறார்"',
    heard: 'நீங்கள் சொன்னது', complaint: 'இந்த புகாரை அனுப்பலாமா?', visitor: 'இவரை கேட்டில் அனுமதிக்கலாமா?',
    unknown: 'மன்னிக்கவும், புரியவில்லை. மீண்டும் சொல்லுங்கள்.', yes: 'ஆம், அனுப்பு', no: 'இல்லை, மீண்டும்',
    phone: 'வருபவரின் தொலைபேசி எண்', sentComplaint: 'முடிந்தது. உங்கள் புகார் அனுப்பப்பட்டது.',
    sentVisitor: 'முடிந்தது. அனுமதி தயார்.', now: 'இப்போது',
  },
} as const;

/** The pass runs from now (or the start of the chosen day) until three hours after the expected time. */
export function passValidity(draft: Pick<Draft, 'time' | 'dayOffset'>, now = new Date()) {
  const expected = new Date(now);
  expected.setDate(expected.getDate() + (draft.dayOffset || 0));
  if (draft.time) expected.setHours(draft.time.hour, draft.time.minute, 0, 0);
  // "at 5" said after 5 means the next day.
  if (draft.time && expected.getTime() < now.getTime()) expected.setDate(expected.getDate() + 1);
  const start = new Date(expected);
  if (expected.toDateString() === now.toDateString()) start.setTime(now.getTime());
  else start.setHours(0, 0, 0, 0);
  return { expected, startDate: start.toISOString(), endDate: new Date(expected.getTime() + 3 * 3600 * 1000).toISOString() };
}

export function VoiceHelpScreen() {
  const [lang, setLang] = useState<'en-IN' | 'ta-IN'>('en-IN');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [heard, setHeard] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const transcript = useRef('');
  const requestId = useRef('');
  const t = TEXT[lang];

  useEffect(() => () => { void speechRecognitionService.stopListening(); }, []);

  const reset = () => {
    transcript.current = '';
    setHeard('');
    setDraft(null);
    setPhone('');
    setError(null);
    setDone(null);
  };

  const understand = useCallback(async () => {
    const text = transcript.current.trim();
    transcript.current = '';
    if (text.length < 2) return;
    setBusy(true);
    try {
      // The sentence only goes to the AI model if this person has already agreed to that.
      const res: any = await apiClient.post('/ai-assistant/voice-help', { text, useAi: await hasAiConsent() });
      requestId.current = `voice-${Date.now()}`;
      setDraft(res?.data?.data ?? res?.data ?? res);
    } catch (err) {
      setError(parseBackendError(err, 'Could not reach the server. Please try again.').userMessage);
    } finally {
      setBusy(false);
    }
  }, []);

  const toggleMic = async () => {
    if (listening) {
      await speechRecognitionService.stopListening();
      setListening(false);
      void understand();
      return;
    }
    reset();
    const started = await speechRecognitionService.startListening(
      {
        onStart: () => setListening(true),
        onResult: ({ transcript: said }) => {
          transcript.current = said;
          setHeard(said);
        },
        onError: (err) => {
          setListening(false);
          setError(err.message);
        },
        onEnd: () => {
          setListening(false);
          void understand();
        },
      },
      { lang, interimResults: true }
    );
    if (started) setListening(true);
  };

  const needsPhone = draft?.intent === 'visitor' && draft.passType === 'GUEST';

  const confirm = async () => {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      if (draft.intent === 'complaint') {
        await complaintService.create({
          title: draft.title && draft.title.length >= 5 ? draft.title : `${draft.category} help needed`,
          category: draft.category,
          priority: 'Medium',
          description: heard,
          clientRequestId: requestId.current,
        });
        setDone(t.sentComplaint);
      } else {
        const { startDate, endDate } = passValidity(draft);
        await visitorService.createPass({
          passType: draft.passType,
          villaId: draft.villaId || undefined,
          visitorDetails: { name: draft.visitorName, ...(phone.trim() ? { phone: phone.trim() } : {}) },
          validity: { startDate, endDate },
        });
        setDone(t.sentVisitor);
      }
      setDraft(null);
    } catch (err) {
      setError(parseBackendError(err, 'Could not send. Please try again.').userMessage);
    } finally {
      setBusy(false);
    }
  };

  const visitTime = draft?.intent === 'visitor' && draft.time
    ? passValidity(draft).expected.toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit' })
    : t.now;

  return (
    <ScreenShell title="Voice Help" subtitle="Speak in English or Tamil" iconName="Mic">
      <ScrollContainer contentContainerStyle={{ paddingVertical: 16, paddingBottom: 110 }}>
        <ResponsiveContainer size="form">
          <View className="mb-4 flex-row gap-2">
            {(['en-IN', 'ta-IN'] as const).map((code) => (
              <Button key={code} className="flex-1" variant={lang === code ? 'default' : 'secondary'} disabled={listening}
                onPress={() => { reset(); setLang(code); }}>
                {code === 'en-IN' ? 'English' : 'தமிழ்'}
              </Button>
            ))}
          </View>

          {error ? <View className="mb-4"><ErrorBanner message={error} onDismiss={() => setError(null)} /></View> : null}

          <View className="items-center gap-4 py-6">
            <PressableScale onPress={toggleMic} disabled={busy} accessibilityRole="button"
              accessibilityLabel={listening ? t.listening : t.tap}>
              <View className={`h-40 w-40 items-center justify-center rounded-full ${listening ? 'bg-destructive' : 'bg-primary'}`}>
                {listening ? <Square size={56} color="#fff" /> : <Icon as={Mic} size={64} className="text-primary-foreground" />}
              </View>
            </PressableScale>
            <Text className="text-center text-2xl font-bold text-foreground">{listening ? t.listening : t.tap}</Text>
            <Text className="text-center text-base text-muted-foreground">{t.examples}</Text>
          </View>

          {heard ? <Text className="mb-4 text-center text-lg text-foreground">{t.heard}: “{heard}”</Text> : null}
          {done ? <Text className="text-center text-2xl font-bold text-foreground">{done}</Text> : null}
          {draft?.intent === 'unknown' ? <Text className="text-center text-xl text-foreground">{t.unknown}</Text> : null}

          {draft && draft.intent !== 'unknown' ? (
            <View className="gap-4 rounded-2xl border border-border bg-card p-5">
              <Text className="text-2xl font-bold text-foreground">{draft.intent === 'complaint' ? t.complaint : t.visitor}</Text>
              <Text className="text-xl text-foreground">
                {draft.intent === 'complaint' ? `${draft.category}: ${draft.title}` : `${draft.visitorName} · ${visitTime}`}
              </Text>
              {needsPhone ? (
                <TextInput label={t.phone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              ) : null}
              <Button size="lg" onPress={confirm} disabled={busy || (needsPhone && phone.replace(/\D/g, '').length < 10)}>
                {t.yes}
              </Button>
              <Button size="lg" variant="secondary" onPress={reset} disabled={busy}>{t.no}</Button>
            </View>
          ) : null}
        </ResponsiveContainer>
      </ScrollContainer>
    </ScreenShell>
  );
}

export default VoiceHelpScreen;
