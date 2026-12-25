import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Pressable,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
  StyleSheet,
  BackHandler,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  type SharedValue,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';
import { Text } from './text';
import { useTheme } from '../../lib/theme/useTheme';
import {
  calculateArcOffsets,
} from '../../src/utils/draggablePhysics';

export interface SpeedDialAction {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string; color?: string }> | React.ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
}

export interface DraggableSpeedDialProps {
  actions: SpeedDialAction[];
  mainIcon?: React.ComponentType<{ size?: number; className?: string; color?: string }> | React.ReactNode;
  initialBottom?: number;
  initialRight?: number;
  fabSize?: number;
  accessibilityLabel?: string;
  onOpenChange?: (isOpen: boolean) => void;
  draggable?: boolean;
}

export const DraggableSpeedDial: React.FC<DraggableSpeedDialProps> = ({
  actions,
  mainIcon = Plus,
  initialBottom = 112,
  initialRight = 20,
  fabSize = 58,
  accessibilityLabel = 'Quick action menu',
  onOpenChange,
}) => {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const [isOpen, setIsOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  const dialProgress = useSharedValue(0);

  const closeDial = useCallback(() => {
    setIsOpen(false);
    dialProgress.value = reduceMotion ? 0 : withTiming(0, { duration: 180 });
    if (onOpenChange) onOpenChange(false);
  }, [dialProgress, onOpenChange, reduceMotion]);

  useEffect(() => {
    if (!isOpen) return;

    const onBackPress = () => {
      closeDial();
      return true;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => {
      subscription.remove();
    };
  }, [isOpen, closeDial]);

  const toggleDial = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      dialProgress.value = reduceMotion
        ? (next ? 1 : 0)
        : withSpring(next ? 1 : 0, {
            damping: 15,
            stiffness: 180,
          });
      if (onOpenChange) onOpenChange(next);
      return next;
    });
  }, [dialProgress, onOpenChange, reduceMotion]);

  // Animated style for FAB icon rotation on open/close
  const iconRotateStyle = useAnimatedStyle(() => {
    const rotation = interpolate(dialProgress.value, [0, 1], [0, 45]);
    return {
      transform: [{ rotate: `${rotation}deg` }],
    };
  });

  const renderMainIcon = () => {
    if (React.isValidElement(mainIcon)) {
      return mainIcon;
    }
    if (typeof mainIcon === 'function') {
      const MainIconComp = mainIcon as React.ComponentType<{ size?: number; color?: string }>;
      return <MainIconComp size={26} color={colors.onPrimary} />;
    }
    return <Plus size={26} color={colors.onPrimary} />;
  };

  const effectiveBottom = Math.max(initialBottom, insets.bottom + 104);
  const effectiveRight = Math.max(initialRight, 20);

  return (
    <View
      pointerEvents="box-none"
      style={[
        StyleSheet.absoluteFill,
        { zIndex: 9990, overflow: 'visible', pointerEvents: 'box-none' },
      ]}
    >
      {/* Semi-transparent Dimmed Backdrop when Speed Dial is open */}
      {isOpen && (
        <Pressable className="active:opacity-70"
          onPress={closeDial}
          accessible={false}
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: colors.overlay,
              zIndex: 9990,
            },
          ]}
        />
      )}

      {/* Speed Dial Sub-Actions Container attached to active FAB Position */}
      <View
        pointerEvents={isOpen ? 'box-none' : 'none'}
        style={[
          StyleSheet.absoluteFill,
          { zIndex: 9995, pointerEvents: isOpen ? 'box-none' : 'none' },
        ]}
      >
        {actions.map((action, index) => {
          const { targetX, targetY } = calculateArcOffsets(
            index,
            actions.length,
            false // Always resting on the right side in anchored mode
          );

          return (
            <SpeedDialActionItem
              key={action.id}
              action={action}
              targetX={targetX}
              targetY={targetY}
              progress={dialProgress}
              fabBottom={effectiveBottom}
              fabRight={effectiveRight}
              fabSize={fabSize}
              screenWidth={screenWidth}
              isOpen={isOpen}
              onPress={() => {
                action.onPress();
                closeDial();
              }}
            />
          );
        })}
      </View>

      {/* Main Anchored FAB Button (Draggable Pan Animation Removed for Stability) */}
      <View
        style={{
          position: 'absolute',
          bottom: effectiveBottom,
          right: effectiveRight,
          width: fabSize,
          height: fabSize,
          zIndex: 9998,
          overflow: 'visible',
          pointerEvents: 'auto',
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ expanded: isOpen }}
          onPress={toggleDial}
          className="h-full w-full items-center justify-center rounded-full bg-primary active:opacity-90"
          style={{
            elevation: 8,
            shadowColor: colors.primary,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.28,
            shadowRadius: 20,
            cursor: Platform.OS === 'web' ? 'pointer' : undefined,
          }}
        >
          <Animated.View style={iconRotateStyle}>
            {renderMainIcon()}
          </Animated.View>
        </Pressable>
      </View>
    </View>
  );
};

interface SpeedDialActionItemProps {
  action: SpeedDialAction;
  targetX: number;
  targetY: number;
  progress: SharedValue<number>;
  fabBottom: number;
  fabRight: number;
  fabSize: number;
  screenWidth: number;
  isOpen: boolean;
  onPress: () => void;
}

const SpeedDialActionItem: React.FC<SpeedDialActionItemProps> = ({
  action,
  targetX,
  targetY,
  progress,
  fabBottom,
  fabRight,
  fabSize,
  isOpen,
  onPress,
}) => {
  const { colors } = useTheme();
  const fabOffset = (fabSize - 48) / 2;
  const itemBottom = fabBottom + fabOffset - targetY;
  const itemRight = fabRight + fabOffset - targetX;

  const handleActionPress = useCallback(() => {
    if (!isOpen) return;
    onPress();
  }, [isOpen, onPress]);

  const itemStyle = useAnimatedStyle(() => {
    const transX = interpolate(progress.value, [0, 1], [-targetX, 0]);
    const transY = interpolate(progress.value, [0, 1], [-targetY, 0]);
    const opacity = interpolate(progress.value, [0, 0.35, 1], [0, 0.5, 1]);
    const scale = interpolate(progress.value, [0, 0.7, 1], [0.3, 1.0, 1]);

    return {
      transform: [{ translateX: transX }, { translateY: transY }, { scale }],
      opacity,
    };
  });

  const renderActionIcon = () => {
    if (React.isValidElement(action.icon)) {
      return action.icon;
    }
    if (typeof action.icon === 'function') {
      const IconComponent = action.icon as React.ComponentType<{
        size?: number;
        className?: string;
        color?: string;
      }>;
      return <IconComponent size={20} color={colors.primaryInk} />;
    }
    return null;
  };

  return (
    <Animated.View
      pointerEvents={isOpen ? 'box-none' : 'none'}
      style={[
        {
          position: 'absolute',
          bottom: itemBottom,
          right: itemRight,
          zIndex: 9999,
          pointerEvents: isOpen ? 'box-none' : 'none',
        },
        itemStyle,
      ]}
    >
      <View
        className="flex-row-reverse items-center gap-3"
        style={{ pointerEvents: isOpen ? 'box-none' : 'none' }}
      >
        {/* Circular Sub-Action Button (Logo) */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleActionPress}
          accessibilityRole="button"
          accessibilityLabel={action.accessibilityLabel || action.label}
          testID={`speed-dial-action-${action.id}-logo`}
          hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
          className="h-12 w-12 items-center justify-center rounded-full bg-popover shadow-lg"
          style={{
            cursor: Platform.OS === 'web' ? 'pointer' : undefined,
            elevation: 8,
            zIndex: 10000,
            pointerEvents: 'auto',
          }}
        >
          <View pointerEvents="none" style={{ pointerEvents: 'none' }}>
            {renderActionIcon()}
          </View>
        </TouchableOpacity>

        {/* Inward-facing Pill Label (Name) */}
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={0.75}
          onPress={handleActionPress}
          testID={`speed-dial-action-${action.id}-label`}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          className="rounded-full bg-popover px-4 py-2 shadow-md"
          style={{
            cursor: Platform.OS === 'web' ? 'pointer' : undefined,
            elevation: 8,
            zIndex: 10000,
            pointerEvents: 'auto',
          }}
        >
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            className="max-w-[170px] text-xs font-semibold text-foreground"
            style={Platform.OS === 'web' ? ({ whiteSpace: 'nowrap', pointerEvents: 'none' } as any) : undefined}
          >
            {action.label}
          </Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

export default DraggableSpeedDial;
