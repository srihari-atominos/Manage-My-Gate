import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';
import { CircleCheck, CircleX, Clock, DoorClosed, Phone, type LucideIcon } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import type { VillaOption } from '@/src/features/villa/hooks/useVillaResidentOptions';
import type { WalkInApprovalItem } from '@/src/features/visitor/mocks/visitorMocks';
import { phoneForRequest } from '@/src/features/visitor/hooks/useGateFlats';
import {
  CALL_AFTER_MS,
  buildGateQueue,
  flatsOf,
  type GateDecision,
  type GateQueueEntry,
} from '@/src/features/visitor/utils/gateQueue';
import { signalDecision } from '@/src/features/visitor/utils/gateSignals';
import type { MultiVillaApprovalMode } from '@/src/features/visitor/utils/groupWalkInsByBatch';
import { useTranslation } from '@/src/utils/i18n';

const SHOWN = 4;

/** Answers the guard has already acted on. Module state, so they stay gone after switching tabs. */
const cleared = new Set<string>();

const LOOK: Record<GateDecision, { icon: LucideIcon; panel: string; ink: string }> = {
  LET_IN: { icon: CircleCheck, panel: 'bg-success-soft', ink: 'text-success' },
  KEEP_AT_GATE: { icon: DoorClosed, panel: 'bg-warning-soft', ink: 'text-warning' },
  WAITING: { icon: Clock, panel: 'bg-warning-soft', ink: 'text-warning' },
  DENIED: { icon: CircleX, panel: 'bg-danger-soft', ink: 'text-danger' },
};

const clock = (iso?: string) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

const elapsed = (ms: number) => {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

interface GateQueueProps {
  lists: (WalkInApprovalItem[] | undefined)[];
  mode?: MultiVillaApprovalMode;
  flats: VillaOption[];
  onOpen: () => void;
  /** An answer just came in. Used to load who gave it, which the live update leaves out. */
  onDecision?: () => void;
}

/** Everyone at the gate, one row each. Colour, icon and words all say the same thing. */
export function GateQueue({ lists, mode, flats, onOpen, onDecision }: GateQueueProps) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  const [, setClearedCount] = useState(0);
  const entries = buildGateQueue(lists, mode, cleared, now);

  const ticking = entries.length > 0;
  useEffect(() => {
    setNow(Date.now());
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);

  const flatName = useCallback((entry: GateQueueEntry) => flatsOf(entry.group), []);

  // Only a request seen waiting here is announced, so opening the app never reads out old answers.
  const waiting = useRef(new Set<string>());
  const signature = useMemo(() => entries.map((e) => `${e.key}=${e.decision}`).join('|'), [entries]);
  useEffect(() => {
    for (const entry of entries) {
      if (entry.decision === 'WAITING') {
        waiting.current.add(entry.key);
        continue;
      }
      if (!waiting.current.delete(entry.key)) continue;
      const flat = flatName(entry) || entry.group.primary.visitorName;
      const spoken =
        entry.decision === 'LET_IN'
          ? t('gate_say_approved', '{flat} approved. Let in.', { flat })
          : entry.decision === 'DENIED'
            ? t('gate_say_denied', '{flat} denied. Do not allow.', { flat })
            : t('gate_say_keep', '{flat}: keep at the gate.', { flat });
      signalDecision(entry.decision !== 'DENIED', spoken);
      onDecision?.();
    }
    // `signature` stands for `entries`, which is rebuilt every second.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const clear = (key: string) => {
    cleared.add(key);
    setClearedCount((count) => count + 1);
  };

  // The Pending tile above already says nobody is waiting.
  if (entries.length === 0) return null;

  return (
    <View className="gap-2">
      <View className="min-h-touch flex-row items-center justify-between">
        <Text skipTranslate accessibilityRole="header" className="text-base leading-7 font-bold tracking-tight text-foreground">
          {t('gate_at_the_gate', 'At the gate')}
          {` (${entries.length})`}
        </Text>
        {entries.length > SHOWN ? (
          <Pressable onPress={onOpen} accessibilityRole="button" className="min-h-touch justify-center active:opacity-70">
            <Text skipTranslate className="text-sm leading-6 font-semibold text-primary-ink">
              {t('guard_see_all', 'See all')}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {entries.slice(0, SHOWN).map((entry) => (
          <QueueRow
            key={entry.key}
            entry={entry}
            now={now}
            phone={phoneForRequest(flats, entry.group.primary.villaId, residentIdOf(entry))}
            onOpen={onOpen}
            onClear={() => clear(entry.key)}
          />
        ))}
    </View>
  );
}

const residentIdOf = (entry: GateQueueEntry): string | undefined => {
  const resident = entry.group.primary.rawLog?.residentId;
  const id = resident && typeof resident === 'object' ? resident._id || resident.id : resident;
  return id ? String(id) : undefined;
};

function QueueRow({
  entry,
  now,
  phone,
  onOpen,
  onClear,
}: {
  entry: GateQueueEntry;
  now: number;
  phone?: string;
  onOpen: () => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const { decision, group, decidedBy, decidedAt } = entry;
  const { icon, panel, ink } = LOOK[decision];
  const person = group.primary;
  const waited = now - new Date(person.requestTimestamp).getTime();
  const overdue = decision === 'WAITING' && waited >= CALL_AFTER_MS;

  const verdict = {
    WAITING: `${t('gate_waiting', 'Waiting')} ${elapsed(waited)}`,
    LET_IN: t('gate_approved', 'Approved'),
    KEEP_AT_GATE: t('gate_keep_at_gate', 'Keep at the gate'),
    DENIED: t('gate_do_not_allow', 'Do not allow'),
  }[decision];

  const time = clock(decidedAt);
  const record =
    decision === 'WAITING'
      ? t('gate_asked_at', 'Asked at {time}', { time: clock(person.requestTimestamp) })
      : decidedBy
        ? t('gate_decided_by', 'By {name}, {time}', { name: decidedBy, time })
        : t('gate_decided_flat', 'By the flat, {time}', { time });

  return (
    <View className={cn('flex-row items-center gap-3 rounded-3xl p-3', panel)}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        className="min-h-16 min-w-0 flex-1 flex-row items-center gap-3 active:opacity-70"
      >
        {person.photoUrl ? (
          <Image source={{ uri: person.photoUrl }} className="size-14 rounded-2xl" accessible={false} />
        ) : (
          <Icon as={icon} size={32} className={ink} />
        )}
        <View className="min-w-0 flex-1">
          <Text skipTranslate numberOfLines={1} className="text-base leading-7 font-bold text-foreground">
            {person.visitorName}
          </Text>
          <Text skipTranslate numberOfLines={1} className="text-sm leading-6 font-semibold text-foreground">
            {flatsOf(group)}
          </Text>
          <Text
            skipTranslate
            numberOfLines={1}
            accessibilityLiveRegion={decision === 'WAITING' ? 'none' : 'polite'}
            className={cn('text-sm leading-6 font-bold', ink)}
          >
            {verdict}
          </Text>
          <Text skipTranslate numberOfLines={2} className="text-xs leading-5 font-medium text-foreground">
            {record}
          </Text>
        </View>
      </Pressable>

      {decision === 'WAITING' ? (
        phone ? (
          <Button
            variant={overdue ? 'default' : 'outline'}
            onPress={() => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() => {})}
            className="h-16 min-w-[5.5rem] px-4"
            accessibilityLabel={`${t('gate_call', 'Call')} ${flatsOf(group)}`}
          >
            <Icon as={Phone} size={20} className={overdue ? 'text-primary-foreground' : 'text-foreground'} />
            <Text
              skipTranslate
              className={cn('text-sm leading-6 font-bold', overdue ? 'text-primary-foreground' : 'text-foreground')}
            >
              {t('gate_call', 'Call')}
            </Text>
          </Button>
        ) : null
      ) : (
        <Button
          variant={decision === 'LET_IN' ? 'success' : 'outline'}
          onPress={onClear}
          className="h-16 min-w-[5.5rem] px-4"
        >
          <Text
            skipTranslate
            className={cn('text-sm leading-6 font-bold', decision === 'LET_IN' ? 'text-success-foreground' : 'text-foreground')}
          >
            {decision === 'LET_IN' ? t('gate_let_in', 'Let in') : t('gate_ok', 'OK')}
          </Text>
        </Button>
      )}
    </View>
  );
}
