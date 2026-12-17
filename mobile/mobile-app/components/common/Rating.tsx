import React from 'react';
import { View, Pressable } from 'react-native';
import { Star } from 'lucide-react-native';
import { useTheme } from '@/lib/theme/useTheme';
import { cn } from '../../lib/utils';

export interface RatingProps {
  rating: number; // 1 to maxRating
  maxRating?: number;
  onRatingChange?: (rating: number) => void;
  size?: number;
  readOnly?: boolean;
  className?: string;
}

export const Rating = ({
  rating,
  maxRating = 5,
  onRatingChange,
  size = 24,
  readOnly = false,
  className,
}: RatingProps) => {
  const { colors } = useTheme();
  // Stars stay visually compact; hitSlop tops the target up to 44pt.
  const slop = Math.max(0, Math.ceil((44 - (size + 8)) / 2));

  const renderStars = () => {
    const stars = [];
    for (let i = 1; i <= maxRating; i++) {
      const isFilled = i <= rating;
      stars.push(
        <Pressable
          key={i}
          disabled={readOnly}
          onPress={() => !readOnly && onRatingChange && onRatingChange(i)}
          className="p-1 active:opacity-70 min-h-[2.75rem] min-w-[2.75rem] justify-center items-center"
          hitSlop={{ top: slop, bottom: slop }}
          accessibilityRole={readOnly ? 'image' : 'button'}
          accessibilityLabel={`Rate ${i} stars`}
          accessibilityState={readOnly ? undefined : { selected: isFilled }}
        >
          <Star
            size={size}
            color={isFilled ? colors.primary : colors.input}
            fill={isFilled ? colors.primary : 'transparent'}
          />
        </Pressable>
      );
    }
    return stars;
  };

  return (
    <View className={cn('flex-row items-center', className)}>
      {renderStars()}
    </View>
  );
};
