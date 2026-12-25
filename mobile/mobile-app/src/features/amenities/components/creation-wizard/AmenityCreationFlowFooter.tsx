import { Icon } from '@/components/ui/icon';
import { useKeyboard } from '@/components/layout/useKeyboard';
import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ArrowRight, ArrowLeft, CheckCircle2, Bookmark } from 'lucide-react-native';

export interface AmenityCreationFlowFooterProps {
  onBack: () => void;
  onNext: () => void;
  onSaveDraft?: () => void;
  isFirstStep: boolean;
  isLastStep: boolean;
  loading?: boolean;
  savingDraft?: boolean;
  disabled?: boolean;
  isEditing?: boolean;
  allowSaveDraft?: boolean;
}

export const AmenityCreationFlowFooter: React.FC<AmenityCreationFlowFooterProps> = ({
  onBack,
  onNext,
  onSaveDraft,
  isFirstStep,
  isLastStep,
  loading = false,
  savingDraft = false,
  disabled = false,
  isEditing = false,
  allowSaveDraft,
}) => {
  // Hidden while the keyboard is open so the field being typed in has room.
  const { keyboardShown } = useKeyboard();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompactWidth = width < 360;

  if (keyboardShown) return null;

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      className="bg-card border-t border-border px-4 pt-3 flex-row items-center gap-2 shadow-md"
    >
      {/* Previous / Back CTA */}
      {!isFirstStep && (
        <Button
          variant="outline"
          onPress={onBack}
          disabled={loading || savingDraft}
          className="flex-1 min-w-0 px-2 flex-row items-center justify-center gap-1"
          accessibilityRole="button"
          accessibilityLabel="Back to previous step"
        >
          <Icon as={ArrowLeft} size={16} className="text-foreground" />
          <Text numberOfLines={1} className="font-bold text-foreground text-xs">Previous</Text>
        </Button>
      )}

      {/* Save Draft CTA */}
      {onSaveDraft && (allowSaveDraft !== undefined ? allowSaveDraft : true) && (
        <Button
          variant="outline"
          onPress={onSaveDraft}
          disabled={loading || savingDraft || disabled}
          className="flex-1 min-w-0 px-2 flex-row items-center justify-center gap-1"
          accessibilityRole="button"
          accessibilityLabel="Save Facility as Draft"
        >
          <Icon as={Bookmark} size={15} className="text-primary" />
          <Text numberOfLines={1} className="font-bold text-primary-ink text-xs">
            {savingDraft ? 'Saving...' : 'Save Draft'}
          </Text>
        </Button>
      )}

      {/* Next / Submit CTA */}
      <Button
        variant="default"
        onPress={onNext}
        disabled={loading || savingDraft || disabled}
        className="flex-1 min-w-0 px-2 flex-row items-center justify-center gap-1"
        accessibilityRole="button"
        accessibilityLabel={
          isLastStep
            ? isEditing
              ? 'Save Facility Updates'
              : 'Publish Facility to Catalog'
            : 'Continue to next step'
        }
      >
        {isLastStep ? (
          <>
            {!isCompactWidth && <Icon as={CheckCircle2} size={17} className="text-primary-foreground" />}
            <Text numberOfLines={1} className="font-bold text-primary-foreground text-xs">
              {loading
                ? 'Saving...'
                : isEditing
                ? 'Update Facility'
                : 'Publish Facility'}
            </Text>
          </>
        ) : (
          <>
            <Text numberOfLines={1} className="font-bold text-primary-foreground text-xs">Continue</Text>
            {!isCompactWidth && <Icon as={ArrowRight} size={15} className="text-primary-foreground" />}
          </>
        )}
      </Button>
    </View>
  );
};

export default AmenityCreationFlowFooter;
