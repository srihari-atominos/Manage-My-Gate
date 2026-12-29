import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { RotateCcw } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme/useTheme';
import { cn } from '@/lib/utils';
import { flatsToAsk, secondsToAsk } from '@/src/features/visitor/utils/askAgain';
import type { WalkInBatchGroup } from '@/src/features/visitor/utils/groupWalkInsByBatch';
import { useTranslation } from '@/src/utils/i18n';

interface AskAgainActionsProps {
  group: WalkInBatchGroup;
  /** Alerts the hosts again. Rejects with the message to show. */
  onAskAgain: (ids: string[]) => Promise<void>;
}

/** What a guard can do when the host is silent or said no: ask once more. Calling them is at the top of the card. */
export function AskAgainActions({ group, onAskAgain }: AskAgainActionsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  const [asking, setAsking] = useState(false);

  const items = flatsToAsk(group);
  const wait = items.length > 0 ? secondsToAsk(items, now) : 0;
  const counting = wait > 0;
  const lastAsked = items.map((item) => item.askedAt || '').sort().pop();

  useEffect(() => {
    setNow(Date.now());
    if (!counting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [counting, lastAsked]);

  if (items.length === 0) return null;
  const askedAgain = items.some((item) => item.rawLog?.lastAskedAt);

  const ask = async () => {
    setAsking(true);
    try {
      await onAskAgain(items.map((item) => item.id));
    } catch (error: any) {
      Alert.alert(t('error', 'Error'), error?.message || t('gate_ask_again_failed', 'Could not ask again. Try once more.'));
    } finally {
      setAsking(false);
    }
  };

  return (
    <View className="gap-2 pt-3">
      <View className="flex-row">
        <Button
          variant="outline"
          onPress={ask}
          disabled={counting || asking}
          loading={asking}
          // Soft, not solid: one of these sits on every waiting card.
          className={cn('h-12 flex-1 px-3', !counting && 'border-primary/50 bg-primary/10 active:bg-primary/20')}
        >
          <Icon as={RotateCcw} size={18} color={counting ? colors.foreground : colors.primaryInk} />
          <Text
            skipTranslate
            numberOfLines={1}
            className={cn('shrink text-sm leading-6 font-bold', counting ? 'text-foreground' : 'text-primary-ink')}
          >
            {t('retry', 'Retry')}
            {counting ? ` 0:${String(wait).padStart(2, '0')}` : ''}
          </Text>
        </Button>
      </View>
      {askedAgain && lastAsked ? (
        <Text skipTranslate className="text-xs leading-5 font-medium text-muted-foreground">
          {t('gate_asked_again_at', 'Asked again at {time}', {
            time: new Date(lastAsked).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          })}
        </Text>
      ) : null}
    </View>
  );
}
