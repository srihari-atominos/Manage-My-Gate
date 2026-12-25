import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, TouchableOpacity, Platform } from 'react-native';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { TextInput } from '@/components/forms/TextInput';
import { Text } from '@/components/ui/text';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import {
  EngagementContentType,
  NoticeCategory,
  NoticePriority,
} from '../../types/communityEngagement.types';
import { cn } from '@/lib/utils';
import { Tag, AlertCircle, FileText, HelpCircle } from 'lucide-react-native';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
interface BasicInfoStepProps {
  contentType: EngagementContentType;
  title: string;
  description: string;
  category: NoticeCategory;
  priority: NoticePriority;
  onChangeField: (field: any, value: any) => void;
  error?: string;
}

const NOTICE_CATEGORIES: { label: string; value: NoticeCategory }[] = [
  { label: 'General', value: 'General' },
  { label: 'Maintenance', value: 'Maintenance' },
  { label: 'Events', value: 'Events' },
  { label: 'Emergency', value: 'Emergency' },
  { label: 'Meetings', value: 'Meetings' },
  { label: 'Rules', value: 'Rules' },
];

const PRIORITY_OPTIONS: { label: string; value: NoticePriority; color: string }[] = [
  { label: 'Low', value: 'Low', color: 'border-muted-foreground/30 bg-muted/30' },
  { label: 'Medium', value: 'Medium', color: 'border-info/30 bg-info-soft' },
  { label: 'High', value: 'High', color: 'border-warning/30 bg-warning-soft' },
  { label: 'Critical', value: 'Critical', color: 'border-destructive/30 bg-destructive/10' },
];

export const BasicInfoStep: React.FC<BasicInfoStepProps> = ({
  contentType,
  title,
  description,
  category,
  priority,
  onChangeField,
  error,
}) => {
  const isNotice = contentType === 'NOTICE';

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      extraScrollHeight={80}
      className="flex-1"
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingBottom: 132 }}
    >
      <ResponsiveContainer size="form" className="gap-5 py-4">
        {/* Error banner if present */}
        {error ? (
          <View
              accessibilityRole="alert"
              className="flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
            >
            <Icon as={AlertCircle} size={18} className="text-danger" />
            <Text className="flex-1 text-xs font-medium text-danger">{error}</Text>
          </View>
        ) : null}

        {/* Title / Question Input */}
        <View>
          <TextInput
            label={isNotice ? 'Announcement Headline' : 'Poll Question'}
            placeholder={
              isNotice
                ? 'e.g., Annual Water Tank Cleaning Schedule'
                : 'e.g., Should we install EV charging stations in Basement 2?'
            }
            value={title}
            onChangeText={(val) => onChangeField('title', val)}
            required
            leftIcon={isNotice ? FileText : HelpCircle}
            helperText={
              isNotice
                ? 'Clear headline that residents immediately recognize in their notifications.'
                : 'Clear, objective question for residents to vote on.'
            }
          />
        </View>

        {/* Notice Category Presets */}
        {isNotice && (
          <View className="gap-2">
            <View className="flex-row items-center gap-2">
              <Icon as={Tag} size={15} className="text-primary" />
              <Text className="text-sm font-semibold text-foreground">Category</Text>
            </View>
            <View className="flex-row flex-wrap gap-2">
              {NOTICE_CATEGORIES.map((cat) => {
                const isSelected = category === cat.value;
                return (
                  <TouchableOpacity
                    accessibilityState={{ selected: !!isSelected }}
                    key={cat.value}
                    onPress={() => onChangeField('category', cat.value)}
                    activeOpacity={0.7}
                    className={cn(
                      'px-4 py-2 rounded-xl border',
                      isSelected
                        ? 'border-primary bg-primary/10'
                        : 'border-border bg-card active:bg-muted/40', 'min-h-[2.75rem] justify-center')}
                    accessibilityRole="button"
                    accessibilityLabel={`Category ${cat.label}`}
                  >
                    <Text
                      className={cn(
                        'text-xs font-semibold',
                        isSelected ? 'text-primary-ink' : 'text-muted-foreground'
                      )}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Notice Priority Presets */}
        {isNotice && (
          <View className="gap-2">
            <View className="flex-row items-center gap-2">
              <Icon as={AlertCircle} size={15} className="text-primary" />
              <Text className="text-sm font-semibold text-foreground">Priority Level</Text>
            </View>
            <View className="flex-row gap-2">
              {PRIORITY_OPTIONS.map((p) => {
                const isSelected = priority === p.value;
                return (
                  <TouchableOpacity
                    accessibilityState={{ selected: !!isSelected }}
                    key={p.value}
                    onPress={() => onChangeField('priority', p.value)}
                    activeOpacity={0.7}
                    className={cn(
                      'flex-1 py-3 rounded-xl border items-center justify-center',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                        : cn('border-border bg-card', p.color), 'min-h-[2.75rem]')}
                    accessibilityRole="button"
                    accessibilityLabel={`Priority ${p.label}`}
                  >
                    <Text
                      className={cn(
                        'text-xs font-bold',
                        isSelected ? 'text-primary-foreground' : 'text-foreground'
                      )}
                    >
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Description / Additional Context */}
        <View>
          <TextInput
            label={isNotice ? 'Full Notice Details' : 'Background / Context (Optional)'}
            placeholder={
              isNotice
                ? 'Provide complete information regarding dates, affected blocks, and contact persons...'
                : 'Explain why this vote is taking place and provide any necessary context...'
            }
            value={description}
            onChangeText={(val) => onChangeField('description', val)}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            required={isNotice}
            helperText={
              isNotice
                ? 'Markdown formatting and line breaks will be preserved.'
                : 'Optional context to help voters make an informed choice.'
            }
          />
        </View>
      </ResponsiveContainer>
    </KeyboardAwareScrollView>
  );
};

export default BasicInfoStep;
