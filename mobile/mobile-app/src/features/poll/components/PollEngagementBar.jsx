import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { ThumbsUp, Heart, Award } from 'lucide-react-native';
import { Text } from '@/components/ui/text';

export const POLL_REACTIONS = [
  {
    type: 'HELPFUL',
    Icon: ThumbsUp,
    color: '#2563eb',
    label: 'Helpful',
    activeBg: 'bg-info-soft border-info/40',
    activeText: 'text-info',
  },
  {
    type: 'IMPORTANT',
    Icon: Heart,
    color: '#e11d48',
    label: 'Important',
    activeBg: 'bg-danger-soft border-danger/40',
    activeText: 'text-danger',
  },
  {
    type: 'THANKS',
    Icon: Award,
    color: '#d97706',
    label: 'Thanks',
    activeBg: 'bg-warning-soft border-warning/40',
    activeText: 'text-warning',
  },
];

/**
 * PollEngagementBar Component (Pure JSX)
 * Clean, lightweight, purposeful reactions bar:
 *Helpful Important Thanks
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
    <View className={`mb-4 rounded-3xl bg-card border border-border/60 p-4 shadow-sm ${className}`}>
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-xs font-semibold text-muted-foreground">
          Community Reactions
        </Text>
      </View>

      {/* 3-Reaction Bar: Helpful Important Thanks */}
      <View className="flex-row flex-wrap items-center gap-2">
        {POLL_REACTIONS.map((item) => {
          const isActive = currentReaction === item.type;
          const count = counts[item.type] || 0;
          const ReactionIcon = item.Icon;

          return (
            <TouchableOpacity
              key={item.type}
              onPress={() => handlePress(item.type)}
              disabled={loading}
              activeOpacity={0.7}
              className={`min-h-touch flex-row items-center rounded-full border px-4 ${
                isActive ? item.activeBg : 'border-transparent bg-muted'
              }`}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive, disabled: loading }}
              accessibilityLabel={`${item.label} reaction, count ${count}`}
            >
              <Text className="text-sm me-2">{item.emoji}</Text>
              <Text
                className={`text-xs font-semibold ${
                  isActive ? item.activeText : 'text-foreground'
                }`}
              >
                {item.label}
              </Text>
              {count > 0 && (
                <Text
                  className={`text-xs font-bold ms-2 ${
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
