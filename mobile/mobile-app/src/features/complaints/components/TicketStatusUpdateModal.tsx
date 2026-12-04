import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { TextInput } from '@/components/forms/TextInput';
import { TriageTicket } from '../hooks/useComplaintTriage';
import { Check, ShieldAlert } from 'lucide-react-native';
import { PressableScale } from '@/lib/theme/motion';
import { cn } from '@/lib/utils';

export interface TicketStatusUpdateModalProps {
  visible: boolean;
  ticket: TriageTicket | null;
  onClose: () => void;
  onSubmit: (id: string, newStatus: string, remarks?: string) => Promise<void>;
}

const STATUS_CHOICES = [
  { label: 'Open / Unassigned', value: 'Open' },
  { label: 'In Progress', value: 'In Progress' },
  { label: 'On Hold (Awaiting Parts)', value: 'On Hold' },
  { label: 'Work Completed', value: 'Work Completed' },
  { label: 'Resolved', value: 'Resolved' },
  { label: 'Closed (Administrative)', value: 'Closed' },
  { label: 'Rejected / Invalid', value: 'Rejected' },
];

export const TicketStatusUpdateModal: React.FC<TicketStatusUpdateModalProps> = ({
  visible,
  ticket,
  onClose,
  onSubmit,
}) => {
  const [selectedStatus, setSelectedStatus] = useState<string>('In Progress');
  const [remarks, setRemarks] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ticket) {
      setSelectedStatus(ticket.status || 'In Progress');
      setRemarks('');
      setError(null);
    }
  }, [ticket]);

  const handleSave = async () => {
    if (!ticket) return;
    setLoading(true);
    setError(null);
    try {
      await onSubmit(ticket._id, selectedStatus, remarks.trim());
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update ticket status');
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={ticket ? `Update Status (${ticket.complaintNumber})` : 'Update Ticket Status'}
      footer={
        <View className="flex-row gap-2">
          <Button variant="outline" className="flex-1" onPress={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="default"
            className="flex-1"
            onPress={handleSave}
            disabled={loading}
            loading={loading}
            accessibilityLabel="Save Status"
          >
            Save Status
          </Button>
        </View>
      }
    >
      <View className="gap-4 pb-2">
        {error && (
          <View
            accessibilityRole="alert"
            className="flex-row items-center gap-2.5 rounded-xl border border-danger/20 bg-danger-soft p-3"
          >
            <Icon as={ShieldAlert} size={16} className="shrink-0 text-danger" />
            <Text className="flex-1 text-xs font-semibold text-danger">{error}</Text>
          </View>
        )}

        <View className="gap-3 pb-2">
          <Text className="text-xs font-semibold text-foreground">Select New Status</Text>

          {/* Status Selection Cards */}
          <View className="gap-2">
            {STATUS_CHOICES.map((choice) => {
              const isSelected = selectedStatus === choice.value;
              return (
                <PressableScale
                  key={choice.value}
                  onPress={() => setSelectedStatus(choice.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  className={cn(
                    'min-h-touch flex-row items-center justify-between gap-2 rounded-xl border p-3',
                    isSelected ? 'border-primary bg-primary/10' : 'border-border bg-card'
                  )}
                >
                  <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground">
                    {choice.label}
                  </Text>
                  {isSelected && <Icon as={Check} size={16} className="text-primary" />}
                </PressableScale>
              );
            })}
          </View>

          {/* Remarks */}
          <TextInput
            label="Manager Remarks & Transition Notes (Optional)"
            multiline
            numberOfLines={3}
            value={remarks}
            onChangeText={setRemarks}
            placeholder="e.g. Parts approved by storekeeper, work resumed..."
            inputClassName="h-20 py-2 text-start"
          />
        </View>
      </View>
    </BottomSheet>
  );
};

export default TicketStatusUpdateModal;
