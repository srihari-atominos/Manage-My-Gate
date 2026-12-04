import React, { useRef } from 'react';
import { View, PanResponder, TouchableOpacity } from 'react-native';
import { cn } from '@/lib/utils';

export interface SheetGrabHandleProps {
  onClose: () => void;
  className?: string;
  pillClassName?: string;
}

/**
 * Standardized Grab Handle for Bottom Sheets & Modals.
 * - Tap / click dismisses the sheet immediately.
 * - Dragging / swiping down dismisses the sheet.
 */
export const SheetGrabHandle: React.FC<SheetGrabHandleProps> = ({
  onClose,
  className,
  pillClassName,
}) => {
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Trigger if moving downward
        return gestureState.dy > 4;
      },
      onPanResponderRelease: (_, gestureState) => {
        // If pulled down more than 16px or with downward velocity, close
        if (gestureState.dy > 16 || gestureState.vy > 0.25) {
          onClose();
        } else if (Math.abs(gestureState.dy) < 6 && Math.abs(gestureState.dx) < 6) {
          // User clicked / tapped
          onClose();
        }
      },
    })
  ).current;

  return (
    <View
      {...panResponder.panHandlers}
      className={cn('w-full items-center pb-1 pt-2.5', className)}
    >
      <TouchableOpacity
        onPress={onClose}
        activeOpacity={0.6}
        hitSlop={{ top: 12, bottom: 12, left: 36, right: 36 }}
        className="cursor-pointer items-center justify-center px-4 py-1"
        accessibilityRole="button"
        accessibilityLabel="Close sheet"
        accessibilityHint="Tap or swipe down to close"
      >
        <View className={cn('h-1 w-10 rounded-full bg-muted-foreground/30', pillClassName)} />
      </TouchableOpacity>
    </View>
  );
};

export default SheetGrabHandle;
