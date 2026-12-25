import * as React from 'react';
import { View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';

import { Icon } from './icon';
import { PressableScale } from '../../lib/theme/motion';
import { cn } from '../../lib/utils';

export interface BackButtonProps {
  onPress: () => void;
  /** Spoken label. Defaults to "Go back"; a wizard step can say what it goes back to. */
  accessibilityLabel?: string;
  /** For a header sitting on an ink panel or a photo, where the card disc disappears. */
  tone?: 'card' | 'onInk';
  className?: string;
  testID?: string;
}

/**
 * The one back affordance in the app: a chevron in a round card disc, top-left.
 *
 * `ScreenShell` renders this shape inline for the ~90 screens it wraps. Every
 * other header — the wizards, the full-screen modals — must use this component
 * rather than rolling its own, which is how the app ended up with square grey
 * arrow tiles in four wizards and a down-chevron in the assistant: all of them
 * read as "something else", so people stopped looking in the top-left for back.
 *
 * A camera or scanner surface is the one exception: it is black whatever the
 * theme is, so it keeps its own white-on-glass control.
 */
export function BackButton({
  onPress,
  accessibilityLabel = 'Go back',
  tone = 'card',
  className,
  testID,
}: BackButtonProps) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.88}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <View
        className={cn(
          'size-10 shrink-0 items-center justify-center rounded-full',
          tone === 'onInk' ? 'bg-navy-foreground/10' : 'border border-border bg-card shadow-2xs',
          className,
        )}
      >
        <Icon
          as={ChevronLeft}
          size={20}
          className={tone === 'onInk' ? 'text-navy-foreground' : 'text-foreground'}
        />
      </View>
    </PressableScale>
  );
}

export default BackButton;
