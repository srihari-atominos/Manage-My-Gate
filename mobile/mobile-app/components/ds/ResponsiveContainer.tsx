import * as React from 'react';
import { Platform, View, type ViewProps } from 'react-native';
import { cn } from '../../lib/utils';
import { useResponsive } from '../../lib/theme/responsive';
import { contentWidth } from '../../lib/theme/tokens';

export interface ResponsiveContainerProps extends ViewProps {
  /**
   * full: fills the screen with the responsive gutter (lists, dashboards).
   * reading: centred column, max 720pt (detail screens, long text).
   * form: centred column, max 520pt (forms, auth, wizards).
   */
  size?: 'full' | 'reading' | 'form';
  /** Skip the horizontal gutter (when the parent already pads). */
  noGutter?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Width + gutter wrapper for screen content.
 * Phones: full width with a 16pt gutter (12pt on small phones).
 * Tablets: 24pt gutter, and content fills the display at every size.
 */
export function ResponsiveContainer({
  size = 'full',
  noGutter = false,
  className,
  style,
  children,
  ...props
}: ResponsiveContainerProps) {
  const { gutter, isTablet } = useResponsive();
  // Tablets fill the display; the caps only matter for wide web windows.
  const fill = isTablet && Platform.OS !== 'web';
  const maxWidth = fill
    ? undefined
    : size === 'form' ? contentWidth.form : size === 'reading' ? contentWidth.reading : undefined;

  return (
    <View
      className={cn('w-full self-center', className)}
      style={[
        { paddingHorizontal: noGutter ? 0 : gutter },
        maxWidth ? { maxWidth: maxWidth + (noGutter ? 0 : gutter * 2) } : null,
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export default ResponsiveContainer;
