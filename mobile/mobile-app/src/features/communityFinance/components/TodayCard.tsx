import React from 'react';
import { View, Pressable, ActivityIndicator } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ChevronRight, Grid3x3, BellRing, Sparkles } from 'lucide-react-native';
import { FinanceCard } from './FinanceCard';
import { type TodaySummary } from '../types';
import { formatINR } from '../utils/financeFormatters';

type Tone = 'good' | 'watch' | 'bad';

const TONE: Record<Tone, { dot: string; text: string }> = {
  good: { dot: 'bg-success', text: 'text-success dark:text-success' },
  watch: { dot: 'bg-warning', text: 'text-warning dark:text-warning' },
  bad: { dot: 'bg-danger', text: 'text-danger dark:text-danger' },
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

interface Line {
  key: string;
  tone: Tone;
  headline: string;
  hint: string;
  onPress?: () => void;
}

/** Turns the raw numbers into short sentences an admin who isn't an accountant can act on. */
export const buildTodayLines = (t: TodaySummary, go: { overdue: () => void; bills: () => void; verify: () => void }): Line[] => {
  const lines: Line[] = [
    {
      key: 'collected',
      tone: 'good',
      headline: `${formatINR(t.collectedThisMonth)} collected in ${t.month}`,
      hint: 'Money received from residents this month, after refunds.',
    },
  ];

  lines.push(
    t.overdueHomes > 0
      ? {
          key: 'overdue',
          tone: 'bad',
          headline: `${t.overdueHomes} ${plural(t.overdueHomes, 'home hasn\'t', 'homes haven\'t')} paid (${formatINR(t.overdueAmount)})`,
          hint: 'Their due date has passed. Tap to see who, and send a reminder.',
          onPress: go.overdue,
        }
      : { key: 'overdue', tone: 'good', headline: 'No overdue homes', hint: 'Everyone is within their due date.' }
  );

  if (t.dueSoonHomes > 0) {
    lines.push({
      key: 'soon',
      tone: 'watch',
      headline: `${t.dueSoonHomes} ${plural(t.dueSoonHomes, 'home has', 'homes have')} a bill due this week (${formatINR(t.dueSoonAmount)})`,
      hint: 'Not late yet. A gentle reminder now can save chasing later.',
    });
  }

  if (t.paymentsToVerify > 0) {
    lines.push({
      key: 'verify',
      tone: 'watch',
      headline: `${t.paymentsToVerify} ${plural(t.paymentsToVerify, 'payment is', 'payments are')} waiting for you to check`,
      hint: 'Residents paid by cash or transfer. Confirm it so their invoice shows as paid.',
      onPress: go.verify,
    });
  }

  if (t.unpaidBillsCount > 0) {
    lines.push({
      key: 'bills',
      tone: 'watch',
      headline: `${formatINR(t.unpaidBillsAmount)} in bills still to pay (${t.unpaidBillsCount} ${plural(t.unpaidBillsCount, 'bill', 'bills')})`,
      hint: 'Money the community owes to vendors and staff.',
      onPress: go.bills,
    });
  }

  if (t.unresolvedExceptions > 0) {
    lines.push({
      key: 'exceptions',
      tone: 'bad',
      headline: `${t.unresolvedExceptions} ${plural(t.unresolvedExceptions, 'record doesn\'t', 'records don\'t')} match`,
      hint: 'A payment and the books disagree. Worth a look so the numbers stay trustworthy.',
    });
  }
  return lines;
};

interface TodayCardProps {
  today: TodaySummary | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenOverdue: () => void;
  onOpenTracker: () => void;
  onOpenBills: () => void;
  onOpenVerify: () => void;
}

export const TodayCard: React.FC<TodayCardProps> = ({
  today,
  loading,
  error,
  onRetry,
  onOpenOverdue,
  onOpenTracker,
  onOpenBills,
  onOpenVerify,
}) => {
  const lines = today ? buildTodayLines(today, { overdue: onOpenOverdue, bills: onOpenBills, verify: onOpenVerify }) : [];

  return (
    <FinanceCard title="Needs your attention" subtitle={today ? `${today.month} · updated just now` : 'This month'} icon={Sparkles}>

      {loading && !today ? (
        <View className="items-center py-6">
          <ActivityIndicator />
        </View>
      ) : error && !today ? (
        <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel="Retry loading today's summary">
          <Text className="text-sm text-destructive">{error}</Text>
          <Text className="mt-1 font-semibold text-sm text-primary-ink">Tap to try again</Text>
        </Pressable>
      ) : (
        <View className="gap-2">
          {lines.map((line) => {
            const tone = TONE[line.tone];
            const body = (
              <View className="flex-row items-start gap-3 rounded-xl bg-muted/30 px-3 py-2.5">
                <View className={`mt-1.5 h-2.5 w-2.5 rounded-full ${tone.dot}`} />
                <View className="flex-1">
                  <Text className={`font-semibold text-sm ${tone.text}`}>{line.headline}</Text>
                  <Text className="mt-0.5 text-xs text-muted-foreground">{line.hint}</Text>
                </View>
                {line.onPress ? <Icon as={ChevronRight} size={16} className="mt-0.5 text-muted-foreground" /> : null}
              </View>
            );
            return line.onPress ? (
              <Pressable key={line.key} onPress={line.onPress} accessibilityRole="button" accessibilityLabel={line.headline}>
                {body}
              </Pressable>
            ) : (
              <View key={line.key}>{body}</View>
            );
          })}
        </View>
      )}

      <View className="mt-3 flex-row gap-2">
        <Pressable
          onPress={onOpenOverdue}
          className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5"
          accessibilityRole="button"
          accessibilityLabel="Send reminders to homes that haven't paid">
          <Icon as={BellRing} size={15} className="text-primary-foreground" />
          <Text numberOfLines={1} className="shrink font-bold text-xs text-primary-foreground">Send reminders</Text>
        </Pressable>
        <Pressable
          onPress={onOpenTracker}
          className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-border px-2 py-2.5"
          accessibilityRole="button"
          accessibilityLabel="Open the collection tracker">
          <Icon as={Grid3x3} size={15} className="text-foreground" />
          <Text numberOfLines={1} className="shrink font-bold text-xs text-foreground">Collection tracker</Text>
        </Pressable>
      </View>
    </FinanceCard>
  );
};

export default TodayCard;
