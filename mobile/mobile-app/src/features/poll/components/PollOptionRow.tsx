import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { CheckCircle2, Circle } from 'lucide-react-native';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';
import { PollResultBar } from './PollResultBar';

export interface PollOptionRowProps {
  text: string;
  votesCount: number;
  percentage: number;
  isSelected: boolean;
  showResults?: boolean;
  onSelect: () => void;
  disabled?: boolean;
}

export function PollOptionRow({
  text,
  votesCount,
  percentage,
  isSelected,
  showResults = false,
  onSelect,
  disabled = false,
}: PollOptionRowProps) {
  const { translateText } = useTranslation();
  const isInteractive = !disabled && !showResults;

  return (
    <Pressable
      onPress={onSelect}
      disabled={!isInteractive}
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected, disabled: !isInteractive }}
      accessibilityLabel={`${text}, ${votesCount} votes, ${percentage} percent`}
      className={cn(
        'relative min-h-touch justify-center overflow-hidden rounded-xl border px-3.5 py-3',
        isSelected ? 'border-primary bg-primary/10' : 'border-border bg-card',
        disabled && !showResults ? 'opacity-60' : 'active:opacity-80',
      )}
    >
      {/* Result fill behind the label when displaying results */}
      {showResults && (
        <PollResultBar
          percentage={percentage}
          className={cn('absolute inset-y-0 start-0', isSelected ? 'bg-primary/25' : 'bg-muted')}
        />
      )}

      <View className="relative z-10 flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
          {/* Radio / selection indicator */}
          {(!showResults || isSelected) &&
            (isSelected ? (
              <Icon as={CheckCircle2} size={20} className="shrink-0 text-primary" />
            ) : (
              <Icon as={Circle} size={20} className="shrink-0 text-muted-foreground" />
            ))}

          <Text
            className={cn(
              'min-w-0 flex-1 text-sm text-foreground',
              isSelected ? 'font-bold' : 'font-medium',
            )}
          >
            {translateText(text)}
          </Text>
        </View>

        {/* Vote share and count */}
        {showResults ? (
          <View className="shrink-0 items-end gap-1">
            {isSelected && (
              <View className="rounded-full bg-primary px-2 py-0.5">
                <Text className="text-2xs font-bold text-primary-foreground">Your Vote</Text>
              </View>
            )}
            <View className="flex-row items-baseline gap-1.5">
              <Text className="text-sm font-bold text-foreground">{percentage}%</Text>
              <Text className="text-2xs font-medium text-muted-foreground">
                ({votesCount} {votesCount === 1 ? 'vote' : 'votes'})
              </Text>
            </View>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export default PollOptionRow;
