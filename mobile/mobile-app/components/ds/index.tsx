/**
 * NAHOM design-system components — the vocabulary for building screens.
 *
 *   import { PrimaryButton, AppCard, StatCard, CustomInput, EmptyState } from '@/components/ds';
 *
 * Most names here are aliases of the canonical implementation (listed on the
 * right), so there is exactly one place to restyle each component.
 * See NAHOM_DESIGN_SYSTEM.md → "Component catalogue".
 */
import * as React from 'react';
import { Button, type ButtonProps } from '../ui/button';

/** The main action on a screen. One per view. */
export const PrimaryButton = React.forwardRef<React.ComponentRef<typeof Button>, Omit<ButtonProps, 'variant'>>(
  (props, ref) => <Button ref={ref} variant="default" {...props} />,
);
PrimaryButton.displayName = 'PrimaryButton';

/** Supporting action next to (or instead of) a primary action. */
export const SecondaryButton = React.forwardRef<
  React.ComponentRef<typeof Button>,
  Omit<ButtonProps, 'variant'> & { variant?: 'secondary' | 'outline' | 'ghost' }
>(({ variant = 'outline', ...props }, ref) => <Button ref={ref} variant={variant} {...props} />);
SecondaryButton.displayName = 'SecondaryButton';

export { Button } from '../ui/button';                                   // all variants
export { ScreenShell } from '../ui/ScreenShell';                         // screen frame + header + bottom nav
export { AppHeader } from './AppHeader';                                 // standalone header for custom flows
export { Card as AppCard, CardHeader, CardContent, CardFooter } from '../common/Card';
export { ListCard } from '../ui/ListCard';                               // list row card
export { KPICard as StatCard } from '../ui/KPICard';                     // metric tile
export { TextInput as CustomInput } from '../forms/TextInput';           // labelled text field
export { SearchBar } from '../forms/SearchBar';
export { Modal as CustomModal } from '../common/Modal';                  // centred dialog
export { ConfirmationModal } from '../ui/ConfirmationModal';             // confirm / destructive confirm
export { BottomSheet } from '../ui/BottomSheet';
export { EmptyState } from '../feedback/EmptyState';
export { LoadingState } from './LoadingState';
export { ErrorState } from './ErrorState';
export { Skeleton } from '../ui/Skeleton';
export { AppLoader } from '../ui/AppLoader';
export { StatusBadge } from '../ui/StatusBadge';
export { ResponsiveContainer } from './ResponsiveContainer';
export { AdaptiveGrid } from './AdaptiveGrid';
export { Text } from '../ui/text';
export { Icon } from '../ui/icon';

// Motion + theme helpers, re-exported for convenience.
export { PressableScale, EnterView, enter, usePressScale } from '../../lib/theme/motion';
export { useTheme } from '../../lib/theme/useTheme';
export { useResponsive } from '../../lib/theme/responsive';
