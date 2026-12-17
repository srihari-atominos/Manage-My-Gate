import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { MessageSquare, ThumbsUp, Heart, Award } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

// The icon carries each reaction's identity; the selected state uses one shared tone.
const ACTIVE_BG = 'bg-secondary border-primary/40';
const ACTIVE_TEXT = 'text-foreground';

export const NOTICE_REACTIONS = [
  { type: 'HELPFUL', Icon: ThumbsUp, color: '#2563eb', label: 'Helpful', activeBg: ACTIVE_BG, activeText: ACTIVE_TEXT },
  { type: 'IMPORTANT', Icon: Heart, color: '#e11d48', label: 'Important', activeBg: ACTIVE_BG, activeText: ACTIVE_TEXT },
  { type: 'THANKS', Icon: Award, color: '#d97706', label: 'Thanks', activeBg: ACTIVE_BG, activeText: ACTIVE_TEXT },
];

/**
 * NoticeEngagementBar
 * Renders lightweight, purposeful reactions (Helpful, Important, Thanks)
 * alongside comments trigger using theme tokens and logical spacing.
 */
export function NoticeEngagementBar({
  commentCount = 0,
  reactions = {},
  userReaction = null,
  likeCount = 0,
  isLiked = false,
  allowComments = true,
  allowReactions = true,
  onReactionPress,
  onLikePress,
  onCommentPress,
  loading = false,
  className = '',
}) {
  const { colors } = useTheme();

  if (!allowComments && !allowReactions) {
    return null;
  }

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

  const handleReaction = (type) => {
    if (loading) return;
    if (onReactionPress) {
      onReactionPress(type);
    } else if (onLikePress) {
      onLikePress();
    }
  };

  return (
    <View className={`my-4 gap-2 border-y border-border py-3 ${className}`}>
      {/* Top Row: Comments Count & Header */}
      <View className="flex-row items-center justify-between">
        {allowComments ? (
          <TouchableOpacity
            onPress={onCommentPress}
            activeOpacity={0.7}
            className="min-h-touch flex-row items-center gap-2 rounded-lg pe-2"
            accessibilityRole="button"
            accessibilityLabel={`${commentCount} comments`}
          >
            <MessageSquare size={18} color={colors.mutedForeground} />
            <Text className="text-sm font-semibold text-foreground">
              {commentCount} {commentCount === 1 ? 'Comment' : 'Comments'}
            </Text>
          </TouchableOpacity>
        ) : (
          <View className="min-h-touch flex-row items-center gap-2">
            <MessageSquare size={18} color={colors.subtle} />
            <Text className="text-xs font-medium text-muted-foreground">
              Comments disabled
            </Text>
          </View>
        )}

        <Text className="text-2xs font-semibold text-muted-foreground">
          Community Reactions
        </Text>
      </View>

      {/* 3-Reaction Bar: Helpful, Important, Thanks */}
      {allowReactions ? (
        <View className="flex-row flex-wrap items-center gap-2">
          {NOTICE_REACTIONS.map((item) => {
            const isActive = currentReaction === item.type;
            const count = counts[item.type] || 0;
            const ReactionIcon = item.Icon;

            return (
              <TouchableOpacity
                key={item.type}
                onPress={() => handleReaction(item.type)}
                disabled={loading}
                activeOpacity={0.7}
                className={`min-h-touch flex-row items-center rounded-full border px-4 ${
                  isActive ? item.activeBg : 'border-border bg-card'
                }`}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive, disabled: loading }}
                accessibilityLabel={`${item.label} reaction, count ${count}`}
              >
                <View className="me-2">
                  <ReactionIcon size={16} color={item.color} />
                </View>
                <Text
                  className={`text-xs font-semibold ${
                    isActive ? item.activeText : 'text-foreground'
                  }`}
                >
                  {item.label}
                </Text>
                {count > 0 && (
                  <Text
                    className={`ms-2 text-xs font-bold ${
                      isActive ? 'text-primary-ink' : 'text-muted-foreground'
                    }`}
                  >
                    {count}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <View className="py-1">
          <Text className="text-xs font-medium text-muted-foreground">
            Reactions disabled for this notice
          </Text>
        </View>
      )}
    </View>
  );
}

export default NoticeEngagementBar;
