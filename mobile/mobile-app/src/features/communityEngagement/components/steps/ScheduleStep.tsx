import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, TouchableOpacity, ScrollView, Switch, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { brand, useTheme } from '@/lib/theme';
import { DatePicker } from '@/components/common/DatePicker';
import {
  EngagementContentType,
} from '../../types/communityEngagement.types';
import { cn } from '@/lib/utils';
import {
  Zap,
  CalendarClock,
  Pin,
  Clock,
  AlertCircle,
} from 'lucide-react-native';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
interface ScheduleStepProps {
  contentType: EngagementContentType;
  publishNow: boolean;
  scheduleDate: string;
  expiryDate: string;
  isPinned: boolean;
  onChangeField: (field: any, value: any) => void;
  error?: string;
}

export const ScheduleStep: React.FC<ScheduleStepProps> = ({
  contentType,
  publishNow,
  scheduleDate,
  expiryDate,
  isPinned,
  onChangeField,
  error,
}) => {
  const { colors } = useTheme();
  const isNotice = contentType === 'NOTICE';

  const scheduleDateObj = scheduleDate ? new Date(scheduleDate) : new Date();
  const expiryDateObj = expiryDate
    ? new Date(expiryDate)
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  return (
    <ScrollView {...screenScrollProps}
      className="flex-1"
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingBottom: 132 }}
    >
      <ResponsiveContainer size="form" className="gap-5 py-4">
        {/* Error banner */}
        {error ? (
          <View
              accessibilityRole="alert"
              className="flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
            >
            <Icon as={AlertCircle} size={18} className="text-danger" />
            <Text className="flex-1 text-xs font-medium text-danger">{error}</Text>
          </View>
        ) : null}

        {/* Publication timing mode */}
        <View className="gap-2">
          <Text className="text-sm font-semibold text-foreground">Publication Timing</Text>
          <View className="flex-row gap-3">
            <TouchableOpacity
              accessibilityState={{ selected: !!(publishNow) }}
              onPress={() => onChangeField('publishNow', true)}
              activeOpacity={0.7}
              className={cn(
                'flex-1 p-4 rounded-2xl border bg-card items-center justify-center gap-2',
                publishNow
                  ? 'border-primary shadow-xs'
                  : 'border-border active:bg-muted/40'
              )}
              accessibilityRole="button"
              accessibilityLabel="Publish Immediately"
            >
              {publishNow && (
                <View pointerEvents="none" className="absolute inset-0 rounded-2xl bg-primary/10" />
              )}
              <Icon as={Zap}
                size={20}
                className={publishNow ? 'text-primary' : 'text-muted-foreground'}
              />
              <Text
                className={cn(
                  'text-xs font-bold',
                  publishNow ? 'text-primary-ink' : 'text-foreground'
                )}
              >
                Publish Immediately
              </Text>
              <Text variant="muted" className="text-2xs text-center">
                Live right away
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityState={{ selected: !publishNow }}
              onPress={() => onChangeField('publishNow', false)}
              activeOpacity={0.7}
              className={cn(
                'flex-1 p-4 rounded-2xl border bg-card items-center justify-center gap-2',
                !publishNow
                  ? 'border-primary shadow-xs'
                  : 'border-border active:bg-muted/40'
              )}
              accessibilityRole="button"
              accessibilityLabel="Schedule for Later"
            >
              {!publishNow && (
                <View pointerEvents="none" className="absolute inset-0 rounded-2xl bg-primary/10" />
              )}
              <Icon as={CalendarClock}
                size={20}
                className={!publishNow ? 'text-primary' : 'text-muted-foreground'}
              />
              <Text
                className={cn(
                  'text-xs font-bold',
                  !publishNow ? 'text-primary-ink' : 'text-foreground'
                )}
              >
                Schedule for Later
              </Text>
              <Text variant="muted" className="text-2xs text-center">
                Pick future date
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Schedule Date (if not publishing now) */}
        {!publishNow && (
          <View className="gap-1">
            <DatePicker
              label={isNotice ? 'Scheduled Publication Date' : 'Poll Voting Start Date'}
              value={scheduleDateObj}
              onChange={(date: Date) => onChangeField('scheduleDate', date.toISOString())}
              minDate={new Date()}
            />
            <Text variant="muted" className="text-2xs px-1">
              Content will remain hidden in drafts until this date is reached by the background scheduler.
            </Text>
          </View>
        )}

        {/* Expiration / Closing Date */}
        <View className="gap-1">
          <DatePicker
            label={isNotice ? 'Announcement Expiry Date' : 'Poll Voting Deadline'}
            value={expiryDateObj}
            onChange={(date: Date) => onChangeField('expiryDate', date.toISOString())}
            minDate={new Date(Date.now() + 60 * 60 * 1000)}
          />
          <Text variant="muted" className="text-2xs px-1">
            {isNotice
              ? 'Notice will automatically be archived from the resident bulletin board after this date.'
              : 'Voting closes at midnight on this date and results become final.'}
          </Text>
        </View>

        {/* Notice Pinning Card */}
        {isNotice && (
          <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-2 mt-2">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-3 flex-1 me-3 min-w-0">
                <View className="h-11 w-11 rounded-xl bg-warning-soft items-center justify-center shrink-0">
                  <Icon as={Pin} size={18} className="text-warning" />
                </View>
                <View className="flex-1 min-w-0">
                  <Text className="text-sm font-bold text-foreground">Pin to Top of Feed</Text>
                  <Text variant="muted" className="text-xs">
                    {isNotice
                      ? 'Keep this announcement pinned at the head of the resident board and dashboard banner.'
                      : 'Keep this poll pinned at the head of the poll list and dashboard banner.'}
                  </Text>
                </View>
              </View>
              <Switch
                accessibilityLabel={"Pin to Top of Feed"}
                value={isPinned}
                onValueChange={(val: boolean) => onChangeField('isPinned', val)}
                trackColor={{ false: colors.input, true: colors.success }}
                thumbColor={brand.white}
              />
            </View>
          </View>
        )}
      </ResponsiveContainer>
    </ScrollView>
  );
};

export default ScheduleStep;
