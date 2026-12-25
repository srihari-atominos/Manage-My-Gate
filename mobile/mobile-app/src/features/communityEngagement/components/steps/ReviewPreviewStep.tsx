import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, ScrollView, Image, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  CommunityEngagementFormData,
  PreviewRecipientProjection,
} from '../../types/communityEngagement.types';
import { cn } from '@/lib/utils';
import {
  Users,
  Calendar,
  Clock,
  Pin,
  MessageSquare,
  Smile,
  ShieldCheck,
  CheckCircle,
  AlertTriangle,
  Lock,
  Percent,
} from 'lucide-react-native';
import { AppLoader } from '@/components/ui/AppLoader';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
interface ReviewPreviewStepProps {
  formData: CommunityEngagementFormData;
  previewData: PreviewRecipientProjection | null;
  previewLoading: boolean;
  error?: string;
}

export const ReviewPreviewStep: React.FC<ReviewPreviewStepProps> = ({
  formData,
  previewData,
  previewLoading,
  error,
}) => {
  const isNotice = formData.contentType === 'NOTICE';

  const audienceLabel =
    formData.targetType === 'ALL'
      ? 'All Community Residents'
      : formData.targetType === 'OWNERS_ONLY'
      ? 'Owners Only'
      : formData.targetType === 'STAFF_ONLY'
      ? 'Staff & Security Only'
      : formData.targetType === 'SPECIFIC_ROLE'
      ? 'Specific Role'
      : 'Specific Resident';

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
            <Icon as={AlertTriangle} size={18} className="text-danger" />
            <Text className="flex-1 text-xs font-medium text-danger">{error}</Text>
          </View>
        ) : null}

        <View>
          <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">
            Review & Resident Feed Simulation
          </Text>
          <Text variant="muted" className="text-xs mt-0.5">
            This is exactly how your {isNotice ? 'notice' : 'poll'} will appear to residents on their mobile screens.
          </Text>
        </View>

        {/* Live Simulation Card */}
        <View className="gap-4 rounded-3xl bg-card border border-border p-4 shadow-sm">
          {/* Header row */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2 flex-wrap flex-1 pe-2">
              {isNotice ? (
                <>
                  <View className="bg-primary/10 px-3 py-1 rounded-full border border-primary/20">
                    <Text className="text-xs font-bold text-primary-ink">
                      {formData.category}
                    </Text>
                  </View>
                  <View
                    className={cn(
                      'px-3 py-1 rounded-full border',
                      formData.priority === 'Critical'
                        ? 'bg-destructive/10 border-destructive/20'
                        : formData.priority === 'High'
                        ? 'bg-warning-soft border-warning/20'
                        : 'bg-muted border-border'
                    )}
                  >
                    <Text
                      className={cn(
                        'text-xs font-semibold',
                        formData.priority === 'Critical'
                          ? 'text-destructive'
                          : formData.priority === 'High'
                          ? 'text-warning'
                          : 'text-foreground'
                      )}
                    >
                      {formData.priority}
                    </Text>
                  </View>
                </>
              ) : (
                <>
                  <View className="bg-primary/10 px-3 py-1 rounded-full border border-primary/20">
                    <Text className="text-xs font-bold text-primary">
                      {formData.choiceType === 'SINGLE_CHOICE'
                        ? 'Single Choice'
                        : `Multi Choice (Max ${formData.maxChoices})`}
                    </Text>
                  </View>
                  {formData.isAnonymous && (
                    <View className="flex-row items-center gap-1 bg-info-soft px-2 py-0.5 rounded-full border border-info/20">
                      <Icon as={Lock} size={10} className="text-info" />
                      <Text className="text-2xs font-semibold text-info">
                        Anonymous
                      </Text>
                    </View>
                  )}
                </>
              )}

              {formData.isPinned && (
                <View className="flex-row items-center gap-1 bg-warning-soft px-2 py-0.5 rounded-full border border-warning/20">
                  <Icon as={Pin} size={11} className="text-warning" />
                  <Text className="text-2xs font-bold text-warning">PINNED</Text>
                </View>
              )}
            </View>

            {/* Projected Status Badge */}
            <StatusBadge
              variant={formData.publishNow ? 'success' : 'warning'}
              label={formData.publishNow ? 'Will Publish' : 'Will Schedule'}
            />
          </View>

          {/* Headline & Body */}
          <View className="gap-1">
            <Text className="text-lg font-bold text-foreground">{formData.title}</Text>
            {formData.description ? (
              <Text variant="muted" className="text-xs leading-5">
                {formData.description}
              </Text>
            ) : null}
          </View>

          {/* Poll Options Simulation */}
          {!isNotice && (
            <View className="gap-2 pt-1">
              {formData.options
                .filter((opt) => opt.trim().length > 0)
                .map((opt, idx) => (
                  <View
                    key={idx}
                    className="flex-row items-center gap-3 p-3 bg-muted/30 border border-border rounded-xl"
                  >
                    <View
                      className={cn(
                        'w-4 h-4 rounded-full border border-primary items-center justify-center',
                        formData.choiceType === 'MULTIPLE_CHOICE' ? 'rounded-md' : ''
                      )}
                    />
                    <Text className="text-xs font-semibold text-foreground flex-1">
                      {opt}
                    </Text>
                  </View>
                ))}
            </View>
          )}

          {/* Notice Attachments Preview */}
          {isNotice && formData.images.length > 0 && (
            <View className="flex-row gap-2 pt-1 flex-wrap">
              {formData.images.map((img, idx) => (
                <View
                  key={idx}
                  className="w-16 h-16 rounded-xl border border-border overflow-hidden bg-muted"
                >
                  <Image
                    accessible accessibilityLabel="Attached image"
                    source={{ uri: img.uri }}
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                </View>
              ))}
            </View>
          )}

          {/* Interaction preview footer */}
          {isNotice && (
            <View className="flex-row items-center gap-4 pt-2 border-t border-border">
              {formData.allowComments && (
                <View className="flex-row items-center gap-2">
                  <Icon as={MessageSquare} size={13} className="text-muted-foreground" />
                  <Text className="text-2xs text-muted-foreground">Comments on</Text>
                </View>
              )}
              {formData.allowReactions && (
                <View className="flex-row items-center gap-2">
                  <Icon as={Smile} size={13} className="text-muted-foreground" />
                  <Text className="text-2xs text-muted-foreground">Reactions on</Text>
                </View>
              )}
              {formData.requiresAcknowledgement && (
                <View className="flex-row items-center gap-2 ms-auto">
                  <Icon as={ShieldCheck} size={13} className="text-info" />
                  <Text className="text-2xs font-semibold text-info">
                    Sign-off required
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Backend Target & Lifecycle Telemetry Card */}
        <View className="gap-3 rounded-2xl bg-muted p-4">
          <Text className="text-xs font-bold text-foreground uppercase tracking-wider">
            Targeting & Delivery Breakdown
          </Text>

          {/* Audience */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Icon as={Users} size={14} className="text-primary" />
              <Text className="text-xs text-muted-foreground">Audience</Text>
            </View>
            <Text className="text-xs font-bold text-foreground">{audienceLabel}</Text>
          </View>

          {/* Estimated Recipients */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Icon as={CheckCircle} size={14} className="text-primary" />
              <Text className="text-xs text-muted-foreground">Eligible Recipients</Text>
            </View>
            {previewLoading ? (
              <AppLoader variant="inline" />
            ) : (
              <Text className="text-xs font-bold text-foreground">
                {previewData?.estimatedRecipients !== undefined
                  ? `${previewData.estimatedRecipients} accounts`
                  : 'Resolving...'}
              </Text>
            )}
          </View>

          {/* Publication Date */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Icon as={Clock} size={14} className="text-primary" />
              <Text className="text-xs text-muted-foreground">Activation</Text>
            </View>
            <Text className="text-xs font-semibold text-foreground">
              {formData.publishNow
                ? 'Immediately upon submit'
                : new Date(formData.scheduleDate).toLocaleDateString()}
            </Text>
          </View>

          {/* Expiry Date */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Icon as={Calendar} size={14} className="text-primary" />
              <Text className="text-xs text-muted-foreground">
                {isNotice ? 'Archival Date' : 'Voting Closes'}
              </Text>
            </View>
            <Text className="text-xs font-semibold text-foreground">
              {new Date(formData.expiryDate).toLocaleDateString()}
            </Text>
          </View>

          {/* Quorum (Poll) */}
          {!isNotice && formData.quorumPercentage > 0 && (
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <Icon as={Percent} size={14} className="text-primary" />
                <Text className="text-xs text-muted-foreground">Quorum Threshold</Text>
              </View>
              <Text className="text-xs font-bold text-primary-ink">
                {formData.quorumPercentage}% required
              </Text>
            </View>
          )}
        </View>
      </ResponsiveContainer>
    </ScrollView>
  );
};

export default ReviewPreviewStep;
