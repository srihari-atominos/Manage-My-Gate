import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { TextInput } from '@/components/forms/TextInput';
import { TriageTicket } from '../hooks/useComplaintTriage';
import { ShieldAlert, AlertTriangle } from 'lucide-react-native';
import { PressableScale } from '@/lib/theme/motion';
import { cn } from '@/lib/utils';

export interface TicketEscalationModalProps {
  visible: boolean;
  ticket: TriageTicket | null;
  onClose: () => void;
  onConfirm: (id: string, reason: string) => Promise<void>;
}

const ESCALATION_REASONS = [
  'SLA Breach Imminent (< 1h remaining)',
  'Safety or Structural Hazard Risk',
  'Specialized External Vendor Contractor Required',
  'Resident Repeated Complaint / Escalation Request',
  'Parts Unavailable / High Cost Approval Required',
];

export const TicketEscalationModal: React.FC<TicketEscalationModalProps> = ({
  visible,
  ticket,
  onClose,
  onConfirm,
}) => {
  const [selectedReason, setSelectedReason] = useState<string>(ESCALATION_REASONS[0]);
  const [additionalNotes, setAdditionalNotes] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleEscalate = async () => {
    if (!ticket) return;
    setLoading(true);
    setError(null);
    try {
      const fullReason = `${selectedReason}${additionalNotes ? ` - ${additionalNotes.trim()}` : ''}`;
      await onConfirm(ticket._id, fullReason);
      setAdditionalNotes('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to escalate ticket.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={ticket ? `Escalate Ticket (${ticket.complaintNumber})` : 'Escalate Ticket'}
      footer={
        <View className="flex-row gap-2">
          <Button variant="outline" className="flex-1" onPress={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            className="flex-1"
            leftIcon={ShieldAlert}
            onPress={handleEscalate}
            disabled={loading}
            loading={loading}
            numberOfLines={2}
            accessibilityLabel="Confirm Escalation"
          >
            Confirm Escalation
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
          <View className="flex-row items-center gap-2.5 rounded-xl border border-danger/20 bg-danger-soft p-3">
            <Icon as={AlertTriangle} size={16} className="shrink-0 text-danger" />
            <Text className="flex-1 text-xs font-medium text-foreground">
              Escalating this ticket will elevate priority to <Text className="text-xs font-bold text-danger">CRITICAL</Text> and notify facility department heads immediately.
            </Text>
          </View>

          <Text className="text-xs font-semibold text-foreground">Select Primary Escalation Reason</Text>

          {/* Reason Chips */}
          <View className="gap-2">
            {ESCALATION_REASONS.map((r) => {
              const isSelected = selectedReason === r;
              return (
                <PressableScale
                  key={r}
                  onPress={() => setSelectedReason(r)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  className={cn(
                    'min-h-touch justify-center rounded-xl border p-3',
                    isSelected ? 'border-danger bg-danger-soft' : 'border-border bg-card'
                  )}
                >
                  <Text className={cn('text-xs font-semibold', isSelected ? 'text-danger' : 'text-foreground')}>
                    {r}
                  </Text>
                </PressableScale>
              );
            })}
          </View>

          {/* Additional Context */}
          <TextInput
            label="Additional Notes / Action Required (Optional)"
            multiline
            numberOfLines={3}
            value={additionalNotes}
            onChangeText={setAdditionalNotes}
            placeholder="e.g. Contacted facility supervisor for emergency override..."
            inputClassName="h-20 py-2 text-start"
          />
        </View>
      </View>
    </BottomSheet>
  );
};

export default TicketEscalationModal;
