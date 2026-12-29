import type { ViewStyle } from 'react-native';

/** The resident's raised card. The app's own `shadow-*` classes draw nothing, so this is a style. */
export const RESIDENT_CARD = 'rounded-3xl border border-border bg-card';
export const residentCardShadow: ViewStyle = {
  shadowColor: '#14161A',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.07,
  shadowRadius: 12,
  elevation: 3,
};
