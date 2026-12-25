import React, { forwardRef } from 'react';
import GorhomBottomSheet, { BottomSheetView, BottomSheetBackdrop } from '@gorhom/bottom-sheet';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme/useTheme';
import { radius } from '@/lib/theme/tokens';
import { cn } from '../../lib/utils';

/**
 * @deprecated Use `BottomSheet` from `@/components/ui/BottomSheet` as the single canonical bottom sheet primitive.
 */
export interface BottomSheetProps {
  snapPoints?: (string | number)[];
  children: React.ReactNode;
  title?: string;
  className?: string;
  onChange?: (index: number) => void;
}

/**
 * @deprecated Use `BottomSheet` from `@/components/ui/BottomSheet`.
 */
export const BottomSheet = forwardRef<GorhomBottomSheet, BottomSheetProps>(
  // One stop, not ['50%', '90%']: two stops meant every sheet opened half-way
  // and had to be dragged up before its content was readable.
  ({ snapPoints = ['90%'], children, title, className, onChange }, ref) => {
    const { colors } = useTheme();
    return (
      <GorhomBottomSheet
        ref={ref}
        snapPoints={snapPoints}
        enablePanDownToClose
        index={-1}
        onChange={onChange}
        backdropComponent={(props) => (
          <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />
        )}
        backgroundStyle={{
          backgroundColor: colors.popover,
          borderTopLeftRadius: radius['3xl'],
          borderTopRightRadius: radius['3xl'],
        }}
        handleIndicatorStyle={{ backgroundColor: colors.input, width: 40, height: 4 }}
      >
        <BottomSheetView className={cn('flex-1 px-4 pb-8', className)}>
          {Boolean(title) && (
            <Text skipTranslate accessibilityRole="header" className="mb-4 text-lg font-bold tracking-tight text-foreground">
              {title}
            </Text>
          )}
          {children}
        </BottomSheetView>
      </GorhomBottomSheet>
    );
  }
);
BottomSheet.displayName = 'BottomSheet';

export default BottomSheet;
