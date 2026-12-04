import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Zap, ZapOff } from 'lucide-react-native';
import { cn } from '@/lib/utils';
import { brand } from '@/lib/theme/tokens';

export type FlashMode = 'off' | 'on';

export interface FlashlightToggleProps {
  mode?: FlashMode;
  isOn?: boolean;
  onModeChange?: (mode: FlashMode) => void;
  onToggle?: () => void;
  variant?: 'segmented' | 'compact-pill' | 'button';
  className?: string;
}

export const FlashlightToggle = ({
  mode,
  isOn,
  onModeChange,
  onToggle,
  variant = 'segmented',
  className,
}: FlashlightToggleProps) => {
  // Derive active mode (support legacy isOn prop if mode not provided)
  const currentMode: FlashMode = mode !== undefined ? mode : isOn ? 'on' : 'off';

  const handleSelectMode = (newMode: FlashMode) => {
    if (onModeChange) {
      onModeChange(newMode);
    } else if (onToggle) {
      onToggle();
    }
  };

  const handleCycleNext = () => {
    const next: FlashMode = currentMode === 'on' ? 'off' : 'on';
    if (onModeChange) {
      onModeChange(next);
    } else if (onToggle) {
      onToggle();
    }
  };

  // White-on-dark is intentional: these controls float over the live camera feed.
  // 1. Segmented Control [ OFF | ON ]
  if (variant === 'segmented') {
    return (
      <View
        accessibilityRole="radiogroup"
        className={cn('flex-row items-center rounded-full bg-black/70 p-1', className)}
      >
        {/* OFF */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleSelectMode('off')}
          hitSlop={{ top: 6, bottom: 6, left: 4 }}
          accessibilityRole="radio"
          accessibilityState={{ selected: currentMode === 'off' }}
          className={cn(
            'min-h-8 flex-row items-center gap-1.5 rounded-full px-3',
            currentMode === 'off' && 'bg-white/20'
          )}
        >
          <ZapOff size={14} color={brand.white} opacity={currentMode === 'off' ? 1 : 0.6} />
          <Text
            className={cn(
              'text-micro font-bold uppercase tracking-widest',
              currentMode === 'off' ? 'text-white' : 'text-white/60'
            )}
          >
            OFF
          </Text>
        </TouchableOpacity>

        {/* ON */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleSelectMode('on')}
          hitSlop={{ top: 6, bottom: 6, right: 4 }}
          accessibilityRole="radio"
          accessibilityState={{ selected: currentMode === 'on' }}
          className={cn(
            'min-h-8 flex-row items-center gap-1.5 rounded-full px-3',
            currentMode === 'on' && 'bg-primary'
          )}
        >
          <Zap
            size={14}
            color={currentMode === 'on' ? brand.navy : brand.white}
            fill={currentMode === 'on' ? brand.navy : 'transparent'}
            opacity={currentMode === 'on' ? 1 : 0.6}
          />
          <Text
            className={cn(
              'text-micro font-bold uppercase tracking-widest',
              currentMode === 'on' ? 'text-primary-foreground' : 'text-white/60'
            )}
          >
            ON
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 2. Compact cycling pill button
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handleCycleNext}
      hitSlop={6}
      accessibilityRole="switch"
      accessibilityState={{ checked: currentMode === 'on' }}
      className={cn(
        'min-h-9 flex-row items-center justify-center gap-1.5 rounded-full px-3.5',
        currentMode === 'on' ? 'bg-primary' : 'bg-black/70',
        className
      )}
    >
      {currentMode === 'on' ? (
        <Zap size={14} color={brand.navy} fill={brand.navy} />
      ) : (
        <ZapOff size={14} color={brand.white} />
      )}
      <Text
        className={cn(
          'text-micro font-bold uppercase tracking-widest',
          currentMode === 'on' ? 'text-primary-foreground' : 'text-white'
        )}
      >
        Flash: {currentMode}
      </Text>
    </TouchableOpacity>
  );
};

export default FlashlightToggle;
