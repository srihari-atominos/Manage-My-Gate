import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ChevronRight } from 'lucide-react-native';

/**
 * The one card style used across Community Finance, so every block lines up:
 * same corners, border, padding, spacing, and header layout.
 */
export const CARD_CLASS = 'mb-4 rounded-2xl border border-border/60 bg-card p-4';

export type CardTone = 'primary' | 'good' | 'watch' | 'bad' | 'neutral';

export const TONE_ICON: Record<CardTone, { bg: string; fg: string }> = {
  primary: { bg: 'bg-primary/10', fg: 'text-primary' },
  good: { bg: 'bg-emerald-500/10', fg: 'text-emerald-600 dark:text-emerald-400' },
  watch: { bg: 'bg-amber-500/10', fg: 'text-amber-600 dark:text-amber-400' },
  bad: { bg: 'bg-rose-500/10', fg: 'text-rose-600 dark:text-rose-400' },
  neutral: { bg: 'bg-muted', fg: 'text-muted-foreground' },
};

interface FinanceCardProps {
  title?: string;
  subtitle?: string;
  icon?: any;
  tone?: CardTone;
  /** Small link on the right of the header, e.g. "See all". */
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
  children?: React.ReactNode;
}

export const FinanceCard: React.FC<FinanceCardProps> = ({
  title,
  subtitle,
  icon,
  tone = 'primary',
  actionLabel,
  onAction,
  className = '',
  children,
}) => (
  <View className={`${CARD_CLASS} ${className}`}>
    {title ? (
      <View className="mb-3 flex-row items-center">
        {icon ? (
          <View className={`me-3 h-9 w-9 items-center justify-center rounded-xl ${TONE_ICON[tone].bg}`}>
            <Icon as={icon} size={18} className={TONE_ICON[tone].fg} />
          </View>
        ) : null}
        <View className="min-w-0 flex-1">
          <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text className="mt-0.5 text-xs text-muted-foreground" numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {actionLabel && onAction ? (
          <Pressable
            onPress={onAction}
            hitSlop={8}
            className="ms-2 flex-row items-center"
            accessibilityRole="button"
            accessibilityLabel={actionLabel}>
            <Text className="text-xs font-semibold text-primary">{actionLabel}</Text>
            <Icon as={ChevronRight} size={14} className="text-primary" />
          </Pressable>
        ) : null}
      </View>
    ) : null}
    {children}
  </View>
);

/** Small grey heading that groups cards into sections on the page. */
export const SectionLabel: React.FC<{ title: string; right?: React.ReactNode }> = ({ title, right }) => (
  <View className="mb-2 mt-1 flex-row items-center justify-between px-1">
    <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</Text>
    {right}
  </View>
);

/** Shown inside a card when there is nothing to list yet. */
export const EmptyNote: React.FC<{ text: string }> = ({ text }) => (
  <View className="items-center justify-center rounded-xl bg-muted/30 px-4 py-6">
    <Text className="text-center text-sm text-muted-foreground">{text}</Text>
  </View>
);

export default FinanceCard;
