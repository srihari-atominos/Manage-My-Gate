import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';

export const POLL_REACTIONS = [
  {
    type: 'HELPFUL',
    emoji: '👍',
    label: 'Helpful',
    activeBg: 'bg-info-soft border-info/40',
    activeText: 'text-info',
  },
  {
    type: 'IMPORTANT',
    emoji: '❤️',
    label: 'Important',
    activeBg: 'bg-danger-soft border-danger/40',
    activeText: 'text-danger',
  },
  {
    type: 'THANKS',
    emoji: '🙏',
    label: 'Thanks',
    activeBg: 'bg-warning-soft border-warning/40',
    activeText: 'text-warning',
  },
];

/**
 * PollEngagementBar Component (Pure JSX)
 * Clean, lightweight, purposeful reactions bar:
 * 👍 Helpful  ❤️ Important  🙏 Thanks
 */
export function PollEngagementBar({
  reactions = {},
  userReaction = null,
  likeCount = 0,
  isLiked = false,
  onReactionPress,
  onLikePress,
  loading = false,
  className = '',
}) {
  // Normalize user reaction
  let currentReaction = userReaction;
  if (!currentReaction && isLiked) {
    currentReaction = 'HELPFUL';
  } else if (currentReaction === 'LIKE') {
    currentReaction = 'HELPFUL';
  } else if (currentReaction === 'LOVE') {
    currentReaction = 'IMPORTANT';
  } else if (currentReaction === 'APPLAUD') {
    currentReaction = 'THANKS';
  }

  // Normalize counts
  const counts = {
    HELPFUL: (reactions?.HELPFUL || 0) + (reactions?.LIKE || 0) || (isLiked && likeCount > 0 ? likeCount : 0),
    IMPORTANT: (reactions?.IMPORTANT || 0) + (reactions?.LOVE || 0),
    THANKS: (reactions?.THANKS || 0) + (reactions?.APPLAUD || 0),
  };

  const handlePress = (type) => {
    if (loading) return;
    if (onReactionPress) {
      onReactionPress(type);
    } else if (onLikePress) {
      onLikePress();
    }
  };

  return (
    <View className={`mb-4 rounded-2xl border border-border/60 bg-card p-4 shadow-xs ${className}`}>
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-xs font-semibold text-muted-foreground">
          Community Reactions
        </Text>
      </View>

      {/* 3-Reaction Bar: 👍 Helpful  ❤️ Important  🙏 Thanks */}
      <View className="flex-row flex-wrap items-center gap-2">
        {POLL_REACTIONS.map((item) => {
          const isActive = currentReaction === item.type;
          const count = counts[item.type] || 0;

          return (
            <TouchableOpacity
              key={item.type}
              onPress={() => handlePress(item.type)}
              disabled={loading}
              activeOpacity={0.7}
              className={`min-h-touch flex-row items-center rounded-full border px-3.5 ${
                isActive ? item.activeBg : 'border-transparent bg-muted'
              }`}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive, disabled: loading }}
              accessibilityLabel={`${item.label} reaction, count ${count}`}
            >
              <Text className="text-sm me-1.5">{item.emoji}</Text>
              <Text
                className={`text-xs font-semibold ${
                  isActive ? item.activeText : 'text-foreground'
                }`}
              >
                {item.label}
              </Text>
              {count > 0 && (
                <Text
                  className={`text-xs font-bold ms-1.5 ${
                    isActive ? item.activeText : 'text-muted-foreground'
                  }`}
                >
                  {count}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default PollEngagementBar;
