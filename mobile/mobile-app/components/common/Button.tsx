/**
 * Compatibility entry point.
 *
 * The app has ONE button implementation: `components/ui/button.tsx`.
 * This module re-exports it so existing imports of `@/components/common/Button`
 * keep working and pick up every design-system change automatically.
 * To restyle buttons, edit `components/ui/button.tsx` (see NAHOM_DESIGN_SYSTEM.md).
 */
export { Button, buttonVariants, buttonTextVariants } from '../ui/button';
export type { ButtonProps } from '../ui/button';
