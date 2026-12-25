import { Icon } from '@/components/ui/icon';
import React, { useCallback } from 'react';
import { View, Switch, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { brand, useTheme } from '@/lib/theme';
import { DatePicker } from '@/components/common/DatePicker';
import { AttachmentPicker } from '@/components/ui/AttachmentPicker';
import { LocalAttachment } from '../../types/communityEngagement.types';
import {
  MessageSquare,
  Smile,
  CheckSquare,
  ShieldAlert,
  Paperclip,
  AlertCircle,
  Calendar,
} from 'lucide-react-native';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
interface NoticeConfigStepProps {
  allowComments: boolean;
  allowReactions: boolean;
  requiresAcknowledgement: boolean;
  acknowledgementDeadline?: string;
  isCritical: boolean;
  images: LocalAttachment[];
  onChangeField: (field: any, value: any) => void;
  error?: string;
}

export const NoticeConfigStep: React.FC<NoticeConfigStepProps> = ({
  allowComments,
  allowReactions,
  requiresAcknowledgement,
  acknowledgementDeadline,
  isCritical,
  images,
  onChangeField,
  error,
}) => {
  const { colors } = useTheme();
  const handleAddAttachments = useCallback(
    (newFiles: any[]) => {
      const formatted: LocalAttachment[] = newFiles.map((file) => ({
        id: Math.random().toString(36).substr(2, 9),
        uri: file.uri,
        name: file.name || `photo_${Date.now()}.jpg`,
        type: file.type || 'image/jpeg',
        isRemote: false,
        file: file.file,
      }));

      const combined = [...images, ...formatted].slice(0, 5); // Enforce max 5 attachments
      onChangeField('images', combined);
    },
    [images, onChangeField]
  );

  const handleRemoveAttachment = useCallback(
    (index: number) => {
      const filtered = images.filter((_, i) => i !== index);
      onChangeField('images', filtered);
    },
    [images, onChangeField]
  );

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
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

        <View>
          <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">
            Notice Engagement & Attachments
          </Text>
          <Text variant="muted" className="text-xs mt-0.5">
            Configure resident interaction settings and upload supporting documents or images.
          </Text>
        </View>

        {/* Resident Interactions Section */}
        <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-4">
          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
            Resident Interaction
          </Text>

          {/* Allow Comments */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-3 flex-1 me-3 min-w-0">
              <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center shrink-0">
                <Icon as={MessageSquare} size={18} className="text-primary" />
              </View>
              <View className="flex-1 min-w-0">
                <Text className="text-sm font-bold text-foreground">Allow Comments</Text>
                <Text variant="muted" className="text-xs">
                  Residents can discuss and reply under this announcement.
                </Text>
              </View>
            </View>
            <Switch
              accessibilityLabel={"Allow Comments"}
              value={allowComments}
              onValueChange={(val: boolean) => onChangeField('allowComments', val)}
              trackColor={{ false: colors.input, true: colors.success }}
              thumbColor={brand.white}
            />
          </View>

          {/* Allow Reactions */}
          <View className="flex-row items-center justify-between pt-2 border-t border-border">
            <View className="flex-row items-center gap-3 flex-1 me-3 min-w-0">
              <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center shrink-0">
                <Icon as={Smile} size={18} className="text-primary" />
              </View>
              <View className="flex-1 min-w-0">
                <Text className="text-sm font-bold text-foreground">Allow Reactions</Text>
                <Text variant="muted" className="text-xs">
                  Enable resident emoji reactions (Like, Applaud, Caution).
                </Text>
              </View>
            </View>
            <Switch
              accessibilityLabel={"Allow Reactions"}
              value={allowReactions}
              onValueChange={(val: boolean) => onChangeField('allowReactions', val)}
              trackColor={{ false: colors.input, true: colors.success }}
              thumbColor={brand.white}
            />
          </View>
        </View>

        {/* Governance & Sign-off Section */}
        <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-4">
          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
            Compliance & Alerts
          </Text>

          {/* Requires Acknowledgement */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-3 flex-1 me-3 min-w-0">
              <View className="h-11 w-11 rounded-xl bg-info-soft items-center justify-center shrink-0">
                <Icon as={CheckSquare} size={18} className="text-info" />
              </View>
              <View className="flex-1 min-w-0">
                <Text className="text-sm font-bold text-foreground">
                  Require Resident Sign-off
                </Text>
                <Text variant="muted" className="text-xs">
                  Tracks which residents have confirmed reading this notice.
                </Text>
              </View>
            </View>
            <Switch
              accessibilityLabel={"Require Resident Sign-off"}
              value={requiresAcknowledgement}
              onValueChange={(val: boolean) =>
                onChangeField('requiresAcknowledgement', val)
              }
              trackColor={{ false: colors.input, true: colors.success }}
              thumbColor={brand.white}
            />
          </View>

          {/* Conditional Sign-off Deadline */}
          {requiresAcknowledgement && (
            <View className="pt-2 border-t border-border gap-2">
              <View className="flex-row items-center gap-2">
                <Icon as={Calendar} size={15} className="text-primary" />
                <Text className="text-xs font-semibold text-foreground">Sign-off Deadline</Text>
              </View>
              <DatePicker
                label="Sign-off Deadline"
                value={acknowledgementDeadline ? new Date(acknowledgementDeadline) : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)}
                onChange={(date: Date) => onChangeField('acknowledgementDeadline', date.toISOString())}
              />
            </View>
          )}

          {/* Critical Emergency Broadcast */}
          <View className="flex-row items-center justify-between pt-2 border-t border-border">
            <View className="flex-row items-center gap-3 flex-1 me-3 min-w-0">
              <View className="h-11 w-11 rounded-xl bg-danger-soft items-center justify-center shrink-0">
                <Icon as={ShieldAlert} size={18} className="text-danger" />
              </View>
              <View className="flex-1 min-w-0">
                <Text className="text-sm font-bold text-foreground">
                  Emergency Priority Broadcast
                </Text>
                <Text variant="muted" className="text-xs">
                  Bypasses quiet hours with immediate high-priority push alerts.
                </Text>
              </View>
            </View>
            <Switch
              accessibilityLabel={"Emergency Priority Broadcast"}
              value={isCritical}
              onValueChange={(val: boolean) => onChangeField('isCritical', val)}
              trackColor={{ false: colors.input, true: colors.success }}
              thumbColor={brand.white}
            />
          </View>
        </View>

        {/* Photos & Document Attachments (Details first, media at bottom) */}
        <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
          <View className="flex-row items-center gap-2">
            <Icon as={Paperclip} size={16} className="text-primary" />
            <Text className="text-sm font-bold text-foreground">
              Attachments ({images.length}/5)
            </Text>
          </View>
          <Text variant="muted" className="text-xs">
            Add photos, circular PDFs, or inspection photos. Max 5 files.
          </Text>

          <AttachmentPicker
            attachments={images as any}
            onAdd={handleAddAttachments}
            onRemove={handleRemoveAttachment}
            maxFiles={5}
          />
        </View>
      </ResponsiveContainer>
    </KeyboardAwareScrollView>
  );
};

export default NoticeConfigStep;
