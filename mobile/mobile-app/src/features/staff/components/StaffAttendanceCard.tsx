import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StaffAttendanceRecord, getDepartmentLabel } from '../services/staffService';
import { StaffAvatar } from './StaffAvatar';
import { Clock, LogIn, LogOut, ShieldAlert } from 'lucide-react-native';

export interface StaffAttendanceCardProps {
  record: StaffAttendanceRecord;
  compact?: boolean;
  hideStaffHeader?: boolean;
}

function formatTime(isoString?: string | null): string {
  if (!isoString) return '--:--';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '--:--';
  }
}

function formatDate(isoString?: string | null): string {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}

function formatDuration(minutes?: number | null, isOpen?: boolean): string {
  if (minutes !== undefined && minutes !== null) {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs > 0) {
      return `${hrs}h ${mins}m`;
    }
    return `${mins}m`;
  }
  return isOpen ? 'In Progress' : '0m';
}

export const StaffAttendanceCard: React.FC<StaffAttendanceCardProps> = ({
  record,
  compact = false,
  hideStaffHeader = false,
}) => {
  const staffObj =
    (record as any).technician ||
    (typeof record.technicianId === 'object' && record.technicianId ? record.technicianId : null);
  const staffName = staffObj?.name || record.staffCode || 'Staff Member';
  const staffDepartment = getDepartmentLabel(staffObj) || 'General';
  const staffCode = record.staffCode || staffObj?.staffCode || '';

  const isOpen = record.status === 'Open';
  const isMissing = Boolean(record.isMissingCheckout);

  const statusBadge = isMissing ? (
    <StatusBadge variant="danger" label="Missing Checkout" dot size="sm" className="shrink-0" />
  ) : isOpen ? (
    <StatusBadge variant="warning" label="On-Site" dot size="sm" className="shrink-0" />
  ) : (
    <StatusBadge variant="success" label="Completed" size="sm" className="shrink-0" />
  );

  return (
    <View className="mb-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      {/* Header */}
      {!hideStaffHeader ? (
        <View className="mb-3 flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            <View className="shrink-0">
              <StaffAvatar name={staffName} photoUrl={staffObj?.photoUrl} size={44} />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-base font-semibold tracking-tight text-foreground" numberOfLines={1}>
                {staffName}
              </Text>
              <View className="mt-0.5 flex-row items-center gap-2">
                <Text className="shrink text-xs font-medium text-muted-foreground" numberOfLines={1}>
                  {staffDepartment}
                </Text>
                {staffCode ? (
                  <View className="shrink-0 rounded-md bg-muted px-1.5 py-0.5">
                    <Text className="text-2xs font-semibold text-muted-foreground">
                      {staffCode}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>
          {statusBadge}
        </View>
      ) : (
        <View className="mb-3 flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
            <Icon as={Clock} size={16} className="text-muted-foreground" />
            <Text className="min-w-0 flex-1 text-sm font-semibold text-foreground" numberOfLines={1}>
              {formatDate(record.checkInTime) || 'Attendance Log'}
            </Text>
          </View>
          {statusBadge}
        </View>
      )}

      {/* Missing Checkout Alert Banner */}
      {isMissing ? (
        <View
          accessibilityRole="alert"
          className="mb-3 flex-row items-center gap-2.5 rounded-xl border border-danger/20 bg-danger-soft p-3"
        >
          <Icon as={ShieldAlert} size={16} className="text-danger" />
          <Text className="flex-1 text-xs font-medium text-foreground">
            Session open for over 12 hours without exit scan. Manual admin review required.
          </Text>
        </View>
      ) : null}

      {/* Gate entry and exit as a two-step timeline, duration on the trailing edge */}
      <View className="flex-row items-stretch gap-3 rounded-xl bg-muted p-3">
        <View className="min-w-0 flex-1">
          {/* Check-In */}
          <View className="flex-row">
            <View className="w-5 items-center">
              <View className="mt-1 h-2.5 w-2.5 rounded-full bg-success" />
              <View className="my-1 w-px flex-1 bg-border" />
            </View>
            <View className="min-w-0 flex-1 pb-3 ps-2">
              <View className="flex-row items-center gap-1">
                <Icon as={LogIn} size={12} className="text-success" />
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground" numberOfLines={1}>
                  Entry Gate
                </Text>
              </View>
              <Text className="mt-0.5 text-sm font-bold text-foreground" numberOfLines={1}>
                {formatTime(record.checkInTime)}
              </Text>
              <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                {record.checkInGate || 'Main Gate'}
              </Text>
            </View>
          </View>

          {/* Check-Out */}
          <View className="flex-row">
            <View className="w-5 items-center">
              <View
                className={isOpen ? 'mt-1 h-2.5 w-2.5 rounded-full border-2 border-primary bg-card' : 'mt-1 h-2.5 w-2.5 rounded-full bg-primary'}
              />
            </View>
            <View className="min-w-0 flex-1 ps-2">
              <View className="flex-row items-center gap-1">
                <Icon as={LogOut} size={12} className="text-primary" />
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground" numberOfLines={1}>
                  Exit Gate
                </Text>
              </View>
              <Text className="mt-0.5 text-sm font-bold text-foreground" numberOfLines={1}>
                {isOpen ? 'In Progress' : formatTime(record.checkOutTime)}
              </Text>
              <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                {isOpen ? 'Active On-Site' : record.exitGate || 'Main Gate'}
              </Text>
            </View>
          </View>
        </View>

        {/* Duration */}
        <View className="shrink-0 items-end justify-center">
          <View className="mb-1 flex-row items-center gap-1">
            <Icon as={Clock} size={12} className="text-muted-foreground" />
            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
              Duration
            </Text>
          </View>
          <View className="items-center rounded-full bg-card px-2.5 py-1">
            <Text className="text-xs font-bold text-foreground">
              {formatDuration(record.durationMinutes, isOpen)}
            </Text>
          </View>
        </View>
      </View>

      {/* Date & Session ID subtle footer */}
      <View className="mt-3 flex-row items-center justify-between gap-2">
        <Text className="text-2xs font-medium text-muted-foreground">
          {formatDate(record.checkInTime)}
        </Text>
        <Text className="font-mono text-2xs text-muted-foreground">
          Session #{record._id.slice(-6)}
        </Text>
      </View>
    </View>
  );
};

export default StaffAttendanceCard;
