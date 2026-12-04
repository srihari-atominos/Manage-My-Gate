import { Text } from './text';
import { cn } from '../../lib/utils';
import { cva } from 'class-variance-authority';
import * as React from 'react';
import { View } from 'react-native';
import { palette, type ThemePalette } from '../../lib/theme/tokens';
import { useTheme } from '../../lib/theme/useTheme';

export interface TimelineItemProps {
  senderName: string;
  content: string;
  timestamp: string;
  type?: 'comment' | 'status_change' | 'system';
  isLast?: boolean;     // hides connector line
  className?: string;
}

export function formatTime(date: string): string {
  const d = new Date(date);
  if (isNaN(d.getTime())) return date || '';
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (diff < 1) return 'Just now';
  if (diff < 60) return `${diff}m ago`;
  if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
  return d.toLocaleDateString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const DOT_COLORS: Record<NonNullable<TimelineItemProps['type']>, string> = {
  comment: palette.light.info,
  status_change: palette.light.success,
  system: palette.light.mutedForeground,
};

const dotColorFor = (type: NonNullable<TimelineItemProps['type']>, colors: ThemePalette): string => {
  switch (type) {
    case 'status_change':
      return colors.success;
    case 'system':
      return colors.mutedForeground;
    default:
      return colors.info;
  }
};

const timelineItemVariants = cva(
  'flex-row',
  {
    variants: {
      type: {
        comment: '',
        status_change: '',
        system: '',
      },
    },
    defaultVariants: {
      type: 'comment',
    },
  }
);

const TimelineItem = React.forwardRef<React.ComponentRef<typeof View>, TimelineItemProps>(
  (
    {
      senderName,
      content,
      timestamp,
      type = 'comment',
      isLast = false,
      className,
    },
    ref
  ) => {
    const { colors } = useTheme();
    const dotColor = dotColorFor(type, colors);
    const formattedTime = formatTime(timestamp);

    return (
      <View
        ref={ref}
        className={cn(timelineItemVariants({ type }), className)}
      >
        {/* Left Indicator Column: Circle dot & vertical line connector */}
        <View className="w-3 shrink-0 items-center">
          <View
            className="mt-1.5 h-2.5 w-2.5 rounded-full border-2 border-card"
            style={{ backgroundColor: dotColor }}
          />
          {!isLast ? (
            <View className="mt-1 w-px flex-1 bg-border" />
          ) : null}
        </View>

        {/* Right Side Content */}
        <View className="ms-3 min-w-0 flex-1 pb-5">
          <Text className="text-sm font-semibold text-foreground">
            {senderName}
          </Text>
          <Text className="mt-1 text-sm font-medium text-foreground">
            {content}
          </Text>
          <Text className="mt-1 text-2xs font-medium text-muted-foreground">
            {formattedTime}
          </Text>
        </View>
      </View>
    );
  }
);

TimelineItem.displayName = 'TimelineItem';

export { TimelineItem, timelineItemVariants };
