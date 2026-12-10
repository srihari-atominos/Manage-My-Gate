import { useKeyboard } from '@/components/layout/useKeyboard';
import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ArrowRight, ArrowLeft, CheckCircle2, Bookmark } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';

export interface CommunityEngagementFlowFooterProps {
  onBack: () => void;
  onNext: () => void;
  onSaveDraft?: () => void;
  isFirstStep: boolean;
  isLastStep: boolean;
  isEditMode?: boolean;
  loading?: boolean;
  savingDraft?: boolean;
  disabled?: boolean;
  publishNow?: boolean;
}

export const CommunityEngagementFlowFooter: React.FC<CommunityEngagementFlowFooterProps> = ({
  onBack,
  onNext,
  onSaveDraft,
  isFirstStep,
  isLastStep,
  isEditMode = false,
  loading = false,
  savingDraft = false,
  disabled = false,
  publishNow = true,
}) => {
  // Hidden while the keyboard is open so the field being typed in has room.
  const { keyboardShown } = useKeyboard();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompactWidth = width < 360;

  if (keyboardShown) return null;

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      className="flex-row items-center justify-center gap-2 border-t border-border/60 bg-card px-4 pt-3 shadow-sm"
    >
      {/* Previous / Back CTA */}
      {!isFirstStep && (
        <Button
          variant="outline"
          onPress={onBack}
          disabled={loading || savingDraft}
          className="min-w-0 max-w-[240px] flex-1 gap-1 px-2"
          accessibilityRole="button"
          accessibilityLabel="Back to previous step"
        >
          <ArrowLeft size={16} color={colors.foreground} />
          <Text className="shrink text-xs font-bold text-foreground" numberOfLines={1}>{t('previous', 'Previous')}</Text>
        </Button>
      )}

      {/* Save Draft CTA */}
      {onSaveDraft && (
        <Button
          variant="outline"
          onPress={onSaveDraft}
          disabled={loading || savingDraft || disabled}
          className="min-w-0 max-w-[240px] flex-1 gap-1 px-2"
          accessibilityRole="button"
          accessibilityLabel="Save as Draft"
        >
          <Bookmark size={16} color={colors.primary} />
          <Text className="shrink text-xs font-bold text-primary-ink" numberOfLines={1}>
            {savingDraft ? t('saving', 'Saving...') : t('save_draft', 'Save Draft')}
          </Text>
        </Button>
      )}

      {/* Next / Publish CTA */}
      <Button
        variant={isLastStep ? "default" : "continue"}
        onPress={onNext}
        disabled={loading || savingDraft || disabled}
        className="min-w-0 max-w-[240px] flex-1 gap-1 px-2"
        accessibilityRole="button"
        accessibilityLabel={
          isLastStep
            ? isEditMode
              ? 'Save Changes'
              : publishNow
              ? 'Publish Announcement Now'
              : 'Schedule Announcement'
            : 'Continue to next step'
        }
      >
        {isLastStep ? (
          <>
            {!isCompactWidth && <CheckCircle2 size={16} color={colors.onPrimary} />}
            <Text numberOfLines={1} className="shrink text-xs font-bold text-primary-foreground">
              {loading
                ? t('saving', 'Saving...')
                : isEditMode
                ? t('save_changes', 'Save Changes')
                : publishNow
                ? t('publish_now', 'Publish Now')
                : t('schedule_for_later', 'Schedule Content')}
            </Text>
          </>
        ) : (
          <>
            <Text numberOfLines={1} className="shrink text-xs font-bold text-foreground">{t('continue', 'Continue')}</Text>
            {!isCompactWidth && <ArrowRight size={16} color={colors.foreground} />}
          </>
        )}
      </Button>
    </View>
  );
};

export default CommunityEngagementFlowFooter;
