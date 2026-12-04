import React, { useState } from 'react';
import { View, TouchableOpacity, ScrollView } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { ShieldAlert, Check, Flag, AlertTriangle } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';

export interface ReportNoteModalProps {
  visible: boolean;
  noteId: string;
  authorName: string;
  authorUserId: string;
  noteContent: string;
  onClose: () => void;
  /**
   * Called when the user confirms the report. May be async; return `false` (or throw) to keep
   * the sheet open so the user can retry when the report could not be delivered.
   */
  onReportSubmitted: (reason: string, blockAuthor: boolean) => void | boolean | Promise<void | boolean>;
  /** Singular noun for the reported item, e.g. "note" or "comment". */
  contentNoun?: string;
}

const REPORT_CATEGORIES = [
  { id: 'harassment', label: 'Harassment or Bullying', desc: 'Targeted attacks, threats, or intimidation' },
  { id: 'inappropriate', label: 'Inappropriate or Offensive Content', desc: 'Profanity, vulgarity, or sexually suggestive remarks' },
  { id: 'spam', label: 'Spam or Commercial Solicitation', desc: 'Repeated ads, links, or unsolicited promotions' },
  { id: 'hate_speech', label: 'Hate Speech or Discrimination', desc: 'Attacks based on race, religion, nationality, or identity' },
  { id: 'misleading', label: 'False or Defamatory Claims', desc: 'Misleading community claims or harmful rumors' },
  { id: 'other', label: 'Other Guidelines Violation', desc: 'Breach of community conduct policies' },
];

export function ReportNoteModal({
  visible,
  noteId,
  authorName,
  authorUserId,
  noteContent,
  onClose,
  onReportSubmitted,
  contentNoun = 'note',
}: ReportNoteModalProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [selectedReason, setSelectedReason] = useState<string>('harassment');
  const [blockAuthorChecked, setBlockAuthorChecked] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const reasonObj = REPORT_CATEGORIES.find((c) => c.id === selectedReason);
      const reasonLabel = reasonObj?.label || selectedReason;
      const result = await onReportSubmitted(reasonLabel, blockAuthorChecked);
      if (result !== false) onClose();
    } catch {
      // Parent surfaces the failure; keep the sheet open so the report can be retried.
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('report_note_title', `Report Community ${contentNoun.charAt(0).toUpperCase()}${contentNoun.slice(1)}`)}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-4 pb-6"
      >
        {/* Banner with notice of policy */}
        <View className="flex-row items-start gap-3 rounded-2xl bg-danger-soft p-3.5">
          <ShieldAlert size={20} color={colors.danger} />
          <View className="min-w-0 flex-1">
            <Text className="text-xs font-bold text-danger">
              {t('safety_first_title', 'Zero Tolerance for Objectionable Content')}
            </Text>
            <Text className="mt-0.5 text-2xs font-medium leading-relaxed text-muted-foreground">
              {t(
                'safety_first_desc',
                'Nahom enforces strict community safety guidelines. Reports are logged and reviewed by administration immediately.'
              )}
            </Text>
          </View>
        </View>

        {/* Note Preview Quote */}
        <View className="rounded-2xl bg-muted p-3.5">
          <Text className="mb-1 text-2xs font-semibold text-muted-foreground">
            {t('reported_note_by', `Reported ${contentNoun.charAt(0).toUpperCase()}${contentNoun.slice(1)} by`)} {authorName}:
          </Text>
          <Text className="text-xs italic text-foreground" numberOfLines={2}>
            "{noteContent}"
          </Text>
        </View>

        {/* Category List */}
        <View className="gap-2">
          <Text className="text-sm font-bold text-foreground">
            {t('select_report_reason', `Why are you reporting this ${contentNoun}?`)}
          </Text>

          <View className="gap-2">
            {REPORT_CATEGORIES.map((category) => {
              const isSelected = selectedReason === category.id;
              return (
                <TouchableOpacity
                  key={category.id}
                  activeOpacity={0.7}
                  onPress={() => setSelectedReason(category.id)}
                  className={`min-h-touch flex-row items-center justify-between rounded-2xl border p-3.5 ${
                    isSelected
                      ? 'border-primary bg-primary/10'
                      : 'border-border/60 bg-card'
                  }`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View className="min-w-0 flex-1 pe-2">
                    <Text
                      className={`text-xs text-foreground ${
                        isSelected ? 'font-bold' : 'font-semibold'
                      }`}
                    >
                      {category.label}
                    </Text>
                    <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">
                      {category.desc}
                    </Text>
                  </View>

                  <View
                    className={`size-5 rounded-full border items-center justify-center shrink-0 ${
                      isSelected
                        ? 'border-primary bg-primary'
                        : 'border-input bg-transparent'
                    }`}
                  >
                    {isSelected && <Check size={12} color={colors.onPrimary} strokeWidth={3} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Block Author Option */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setBlockAuthorChecked(!blockAuthorChecked)}
          className="min-h-touch flex-row items-center gap-3 rounded-2xl bg-muted p-3.5"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: blockAuthorChecked }}
        >
          <View
            className={`size-5 rounded-md border items-center justify-center shrink-0 ${
              blockAuthorChecked
                ? 'border-destructive bg-destructive'
                : 'border-input bg-card'
            }`}
          >
            {blockAuthorChecked && <Check size={12} color={colors.onDestructive} strokeWidth={3} />}
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-xs font-semibold text-foreground">
              {t('also_block_resident', 'Also block this neighbor')}
            </Text>
            <Text className="text-2xs font-medium text-muted-foreground">
              {t('block_resident_help', 'Their notes and comments will no longer be visible to you.')}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Action Buttons */}
        <View className="flex-row gap-3 pt-2">
          <Button
            variant="outline"
            className="min-w-0 flex-1"
            onPress={onClose}
            disabled={isSubmitting}
          >
            <Text className="text-xs font-semibold text-foreground">{t('cancel', 'Cancel')}</Text>
          </Button>

          <Button
            variant="destructive"
            className="min-w-0 flex-1"
            onPress={handleSubmit}
            loading={isSubmitting}
            leftIcon={Flag}
          >
            <Text className="text-xs font-bold text-white">
              {t('submit_report', 'Submit Report')}
            </Text>
          </Button>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}
