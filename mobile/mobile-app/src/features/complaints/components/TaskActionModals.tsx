import React, { useState, useEffect } from 'react';
import { View, Alert } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/forms/TextInput';
import { Send } from 'lucide-react-native';
import { Complaint } from '../types';

interface TaskActionModalProps {
  visible: boolean;
  type: 'REJECT' | 'PAUSE' | 'NOTES';
  complaint: Complaint | null;
  onClose: () => void;
  onSubmit: (id: string, text: string) => Promise<any>;
}

export const TaskActionModal: React.FC<TaskActionModalProps> = ({
  visible,
  type,
  complaint,
  onClose,
  onSubmit,
}) => {
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setReason('');
    }
  }, [visible]);

  if (!complaint) return null;

  const getTitle = () => {
    switch (type) {
      case 'REJECT':
        return `Reject Assignment #${complaint.complaintNumber}`;
      case 'PAUSE':
        return `Pause Work on #${complaint.complaintNumber}`;
      case 'NOTES':
        return `Add Task Notes to #${complaint.complaintNumber}`;
      default:
        return 'Task Action';
    }
  };

  const getPlaceholder = () => {
    switch (type) {
      case 'REJECT':
        return 'Why are you rejecting this assignment? (e.g., Schedule conflict, out of scope)';
      case 'PAUSE':
        return 'Enter reason for holding/pausing work... (e.g., Waiting for spare parts)';
      case 'NOTES':
        return 'Enter work progress details or technician notes...';
      default:
        return 'Enter details...';
    }
  };

  const getButtonVariant = () => {
    switch (type) {
      case 'REJECT':
        return 'destructive' as const;
      case 'PAUSE':
        return 'warning-solid' as const;
      case 'NOTES':
      default:
        return 'info-solid' as const;
    }
  };

  const getButtonLabel = () => {
    if (isSubmitting) return 'Submitting...';
    switch (type) {
      case 'REJECT':
        return 'Confirm Rejection';
      case 'PAUSE':
        return 'Confirm Pause Work';
      case 'NOTES':
        return 'Save Notes';
      default:
        return 'Submit';
    }
  };

  const handleSubmit = async () => {
    if (type !== 'NOTES' && !reason.trim()) {
      Alert.alert('Reason Required', 'Please enter a explanation before submitting.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmit(complaint._id, reason.trim());
      onClose();
    } catch (err: any) {
      console.error(`Failed to submit ${type}:`, err);
      Alert.alert('Submission Error', err?.message || `Failed to perform ${type} action.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={getTitle()}>
      <View className="gap-4 pb-4">
        {/* Ticket Header Banner */}
        <View className="flex-row items-center justify-between gap-3 rounded-xl bg-muted p-3">
          <View className="min-w-0 flex-1">
            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">Target Task</Text>
            <Text className="mt-0.5 text-sm font-semibold text-foreground" numberOfLines={1}>
              {complaint.title}
            </Text>
          </View>
          <View className="shrink-0 rounded-md bg-primary/10 px-2 py-1">
            <Text className="text-2xs font-bold text-primary-ink">{complaint.category}</Text>
          </View>
        </View>

        {/* Reason / Notes Multiline Input */}
        <TextInput
          label={type === 'REJECT' ? 'Rejection Reason *' : type === 'PAUSE' ? 'Pause Reason *' : 'Technician Work Log Notes'}
          placeholder={getPlaceholder()}
          value={reason}
          onChangeText={setReason}
          multiline
          numberOfLines={3}
        />

        {/* Submit Action Button */}
        <Button
          variant={getButtonVariant()}
          leftIcon={Send}
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          {getButtonLabel()}
        </Button>
      </View>
    </BottomSheet>
  );
};

export default TaskActionModal;
