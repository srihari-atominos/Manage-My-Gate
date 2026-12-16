import React from 'react';
import { View, ScrollView } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { Text } from '@/components/ui/text';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DeliveryDetailsData } from './DeliveryDetailsStep';
import { DeliveryValidityData } from './DeliveryValidityStep';
import { MOCK_WEEKDAYS } from '../../mocks/visitorMocks';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface DeliveryPassReviewStepProps {
  partner: string;
  details: DeliveryDetailsData;
  validity: DeliveryValidityData;
  customPartnerName?: string;
}

export const DeliveryPassReviewStep: React.FC<DeliveryPassReviewStepProps> = ({
  partner,
  details,
  validity,
  customPartnerName,
}) => {
  const formContentStyle = useFormContentStyle();
  const isMultiUse = validity.usageType === 'MULTI_USE';

  const displayPartner =
    partner === 'other' && customPartnerName && customPartnerName.trim()
      ? customPartnerName.trim()
      : partner;

  const weekdayLabels = (validity.selectedWeekdays || [])
    .map((id) => MOCK_WEEKDAYS.find((w) => w.id === id)?.label || id)
    .join(', ');

  const timeSlotLabels = Array.isArray(validity.timeSlots) && validity.timeSlots.length > 0
    ? validity.timeSlots.map((ts) => `${ts.startTime} - ${ts.endTime}`).join(', ')
    : 'Full Day (06:00 AM - 09:00 PM)';

  return (
    <ScrollView {...screenScrollProps} className="flex-1 bg-background" contentContainerClassName="p-4 gap-4" contentContainerStyle={formContentStyle}>
      <View className="gap-1">
        <Text variant="large" className="font-bold text-foreground">
          Review Delivery Pass
        </Text>
        <Text variant="muted" className="text-xs">
          Confirm delivery agent pre-approval details.
        </Text>
      </View>

      <DetailSection title="Delivery Summary" iconName="Package">
        <DetailRow label="Delivery Partner" value={displayPartner.toUpperCase()} iconName="Package" />
        <DetailRow
          label="Pass Type"
          value={<StatusBadge label={isMultiUse ? 'Multi-Use Pass' : 'One-Time Delivery'} variant={isMultiUse ? 'success' : 'info'} />}
          iconName="ShieldCheck"
        />
        <DetailRow
          label="Location Preference"
          value={<StatusBadge label={details.deliveryAction} variant="info" />}
          iconName="DoorOpen"
        />
        <DetailRow
          label="Order / Tracking ID"
          value={details.orderId || 'Not Specified'}
          iconName="Hash"
        />
        <DetailRow
          label="Package Count"
          value={details.packageCount || '1 Package'}
          iconName="Package"
        />

        {isMultiUse ? (
          <DetailRow
            label="Authorized Weekdays"
            value={weekdayLabels || 'Everyday (Full Day)'}
            iconName="Calendar"
          />
        ) : (
          <DetailRow
            label="Valid Date"
            value={
              <StatusBadge
                label={validity.customVisitDate ? `${validity.customVisitDate} (Full Day)` : 'Today (Full Day)'}
                variant="info"
              />
            }
            iconName="Calendar"
          />
        )}

        <DetailRow
          label="Security Instructions"
          value={details.instructions || 'Standard Gate Desk Check'}
          iconName="ShieldCheck"
          isLast
        />
      </DetailSection>
    </ScrollView>
  );
};
