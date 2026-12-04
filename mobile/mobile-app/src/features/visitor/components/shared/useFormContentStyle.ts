import { useMemo } from 'react';
import type { ViewStyle } from 'react-native';
import { useResponsive } from '@/lib/theme';

/**
 * Content-container style for pass wizard steps: full width on phones,
 * centred at the form max width on tablets so fields never stretch edge to edge.
 */
export function useFormContentStyle(): ViewStyle | undefined {
  const { formMaxWidth, gutter } = useResponsive();
  return useMemo<ViewStyle | undefined>(
    () =>
      formMaxWidth
        ? { width: '100%', maxWidth: formMaxWidth + gutter * 2, alignSelf: 'center' }
        : undefined,
    [formMaxWidth, gutter],
  );
}

export default useFormContentStyle;
