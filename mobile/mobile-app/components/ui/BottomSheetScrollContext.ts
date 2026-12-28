import React from 'react';
import type { ScrollView } from 'react-native';

/**
 * Exposes the BottomSheet's internal ScrollView ref so nested form hooks
 * (such as useFormErrorFocus) can scroll directly to an invalid field
 * without prop drilling.
 */
export const BottomSheetScrollContext = React.createContext<
  React.RefObject<React.ComponentRef<typeof ScrollView> | null> | null
>(null);
