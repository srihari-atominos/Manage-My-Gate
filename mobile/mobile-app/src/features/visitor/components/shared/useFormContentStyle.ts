import { useMemo } from 'react';
import { Platform, type ViewStyle } from 'react-native';
import { useResponsive } from '@/lib/theme';

/**
 * Content-container style for pass wizard steps: full width on phones and
 * tablets; centred at the form max width only in wide web windows.
 */
export function useFormContentStyle(): ViewStyle | undefined {
  const { formMaxWidth, gutter } = useResponsive();
  return useMemo<ViewStyle | undefined>(
    () =>
      formMaxWidth && Platform.OS === 'web'
        ? { width: '100%', maxWidth: formMaxWidth + gutter * 2, alignSelf: 'center' }
        : undefined,
    [formMaxWidth, gutter],
  );
}

export default useFormContentStyle;
