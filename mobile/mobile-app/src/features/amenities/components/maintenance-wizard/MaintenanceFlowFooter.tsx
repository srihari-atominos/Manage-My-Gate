import { useKeyboard } from '@/components/layout/useKeyboard';
import React from 'react';
import { View } from 'react-native';
import { SlideToConfirm } from '@/components/ui/SlideToConfirm';

export interface MaintenanceFlowFooterProps {
  /** Kept for API compatibility; going back is handled by the header arrow. */
  onBack?: () => void;
  onNext: () => void;
  canGoBack?: boolean;
  nextLabel?: string;
  isLastStep?: boolean;
  loading?: boolean;
  disabled?: boolean;
}

export const MaintenanceFlowFooter: React.FC<MaintenanceFlowFooterProps> = ({
  onNext,
  nextLabel,
  isLastStep = false,
  loading = false,
  disabled = false,
}) => {
  // Hidden while the keyboard is open so the field being typed in has room.
  const { keyboardShown } = useKeyboard();
  const labelText = nextLabel || (isLastStep ? 'Confirm & Schedule Upkeep' : 'Continue');

  if (keyboardShown) return null;

  return (
    <View className="bg-card border-t border-border px-4 pt-3 pb-6">
      <SlideToConfirm label={labelText} onConfirm={onNext} loading={loading} disabled={disabled} />
    </View>
  );
};

export default MaintenanceFlowFooter;
