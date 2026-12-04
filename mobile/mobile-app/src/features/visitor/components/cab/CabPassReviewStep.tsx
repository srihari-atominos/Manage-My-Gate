import React from 'react';
import { View, ScrollView } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { Text } from '@/components/ui/text';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CabVehicleData } from './CabVehicleStep';
import { CabScheduleData } from './CabScheduleStep';
import { MOCK_WEEKDAYS } from '../../mocks/visitorMocks';

export interface CabPassReviewStepProps {
  provider: string;
  vehicle: CabVehicleData;
  schedule: CabScheduleData;
  customProviderName?: string;
}

export const CabPassReviewStep: React.FC<CabPassReviewStepProps> = ({
  provider,
  vehicle,
  schedule,
  customProviderName,
}) => {
  const formContentStyle = useFormContentStyle();
  const isMultiUse = schedule.usageType === 'MULTI_USE';

  const weekdayLabels = (schedule.selectedWeekdays || [])
    .map((id) => MOCK_WEEKDAYS.find((w) => w.id === id)?.label || id)
    .join(', ');

  const timeSlotLabels = Array.isArray(schedule.timeSlots) && schedule.timeSlots.length > 0
    ? schedule.timeSlots.map((ts) => `${ts.startTime} - ${ts.endTime}`).join(', ')
    : 'Full Day (07:00 AM - 09:00 PM)';

  const displayProvider =
    provider === 'other' && customProviderName && customProviderName.trim()
      ? customProviderName.trim()
      : provider.toUpperCase();

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="p-4 gap-4 pb-10" contentContainerStyle={formContentStyle}>
      <View className="gap-1 mb-2">
        <Text variant="large" className="font-bold text-foreground">
          Review Cab Pre-Approval
        </Text>
        <Text variant="muted" className="text-xs">
          Confirm vehicle plate number and provider service.
        </Text>
      </View>

      <DetailSection title="Cab Details" iconName="Car">
        <DetailRow label="Service Provider" value={displayProvider} iconName="Car" />
        <DetailRow label="Vehicle Type" value={vehicle.vehicleType} iconName="Car" />
        <DetailRow
          label="License Plate Number"
          value={vehicle.vehicleNo}
          iconName="ShieldCheck"
          copyable
        />
        <DetailRow
          label="Driver Contact Phone"
          value={vehicle.driverPhone || 'Not Provided'}
          iconName="Phone"
        />
        <DetailRow
          label="Pass Type"
          value={<StatusBadge label={isMultiUse ? 'Multi-Use Pass' : 'One-Time Ride'} variant={isMultiUse ? 'success' : 'info'} />}
          iconName="ShieldCheck"
        />
        {isMultiUse ? (
          <>
            <DetailRow
              label="Authorized Weekdays"
              value={weekdayLabels || 'Mon - Fri'}
              iconName="Calendar"
            />
            <DetailRow
              label="Time Windows"
              value={timeSlotLabels}
              iconName="Clock"
              isLast
            />
          </>
        ) : (
          <DetailRow
            label="Expected Window"
            value={
              schedule.arrivalWindow === 'CUSTOM' ? (
                <StatusBadge
                  label={`Custom (${schedule.customVisitDate ? `${schedule.customVisitDate} ` : ''}${schedule.customStartTime || '02:00 PM'} - ${schedule.customEndTime || '06:00 PM'})`}
                  variant="info"
                />
              ) : schedule.arrivalWindow === 'FULL_DAY' ? (
                <StatusBadge label="Full Day Pass" variant="info" />
              ) : schedule.arrivalWindow === 'IMMEDIATE' ? (
                <StatusBadge label="Arriving Now" variant="info" />
              ) : (
                <StatusBadge label={schedule.arrivalWindow} variant="info" />
              )
            }
            iconName="Clock"
            isLast
          />
        )}
      </DetailSection>
    </ScrollView>
  );
};

