import React from 'react';
import { View } from 'react-native';
import { AlertTriangle, ArrowDown, ArrowUp, Flag, type LucideIcon } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';

export interface PriorityTagProps {
  /** Priority value as stored on the ticket (Low / Medium / High / Critical). */
  priority?: string | null;
  className?: string;
}

const PRIORITY_STYLES: Record<string, { icon: LucideIcon; border: string; text: string }> = {
  critical: { icon: AlertTriangle, border: 'border-danger/40', text: 'text-danger' },
  high: { icon: ArrowUp, border: 'border-warning/40', text: 'text-warning' },
  medium: { icon: Flag, border: 'border-info/40', text: 'text-info' },
  low: { icon: ArrowDown, border: 'border-border', text: 'text-muted-foreground' },
};

/**
 * Ticket priority as a small outline tag with an icon.
 *
 * Status is always a filled `StatusBadge`; priority is always this outline
 * tag, so the two never read as the same thing in a ticket row.
 */
export const PriorityTag: React.FC<PriorityTagProps> = ({ priority, className }) => {
  const { t, hasKey, translateText } = useTranslation();
  const raw = String(priority || '').trim();
  if (!raw) return null;

  const style = PRIORITY_STYLES[raw.toLowerCase()] ?? PRIORITY_STYLES.low;
  const key = raw.toLowerCase().replace(/[\s/-]+/g, '_');
  const label = hasKey(`status_${key}`) ? t(`status_${key}`) : hasKey(key) ? t(key) : translateText(raw);

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Priority: ${label}`}
      className={cn('flex-row items-center gap-1 self-start rounded-md border px-1.5 py-0.5', style.border, className)}
    >
      <Icon as={style.icon} size={12} className={style.text} />
      <Text className={cn('text-micro font-bold uppercase tracking-wider', style.text)}>{label}</Text>
    </View>
  );
};

export default PriorityTag;
