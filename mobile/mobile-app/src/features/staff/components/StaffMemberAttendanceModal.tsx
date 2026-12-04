import React from 'react';
import { View, ScrollView } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StaffAttendanceRecord } from '../services/staffService';
import { Clock, LogIn, LogOut, Calendar } from 'lucide-react-native';

interface StaffMemberAttendanceModalProps {
  visible: boolean;
  onClose: () => void;
  staffName: string;
  department?: string;
  records: StaffAttendanceRecord[];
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
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${mins}m`;
  }
  return isOpen ? 'In Progress' : '0m';
}

export const StaffMemberAttendanceModal: React.FC<StaffMemberAttendanceModalProps> = ({
  visible,
  onClose,
  staffName,
  department,
  records,
}) => {
  const totalCompleted = records.filter((r) => r.status === 'Closed').length;
  const currentlyOnSite = records.some((r) => r.status === 'Open');
  const totalMinutes = records.reduce((acc, r) => acc + (r.durationMinutes || 0), 0);
  const totalHours = (totalMinutes / 60).toFixed(1);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={`${staffName} - Attendance Report`}>
      <ScrollView className="px-4 py-2" contentContainerStyle={{ paddingBottom: 40 }}>
        <ResponsiveContainer size="reading" noGutter>
          {/* Overview Header Card */}
          <View className="mb-6 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
            <View className="mb-3 flex-row items-center justify-between gap-2">
              <View className="min-w-0 flex-1">
                <Text className="text-base font-semibold tracking-tight text-foreground" numberOfLines={1}>{staffName}</Text>
                <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>{department || 'Community Staff'}</Text>
              </View>
              <StatusBadge
                variant={currentlyOnSite ? 'warning' : 'neutral'}
                label={currentlyOnSite ? 'Currently On-Site' : 'Off-Site'}
                dot={currentlyOnSite}
                size="sm"
                className="shrink-0"
              />
            </View>

            {/* Quick Metrics */}
            <View className="flex-row gap-2">
              <View className="min-w-0 flex-1 items-center rounded-xl bg-muted p-2.5">
                <Text className="text-center text-micro font-bold uppercase tracking-widest text-muted-foreground" numberOfLines={1}>Total Shifts</Text>
                <Text className="mt-1 text-lg font-bold tracking-tight text-foreground">{records.length}</Text>
              </View>
              <View className="min-w-0 flex-1 items-center rounded-xl bg-muted p-2.5">
                <Text className="text-center text-micro font-bold uppercase tracking-widest text-muted-foreground" numberOfLines={1}>Completed</Text>
                <Text className="mt-1 text-lg font-bold tracking-tight text-success">
                  {totalCompleted}
                </Text>
              </View>
              <View className="min-w-0 flex-1 items-center rounded-xl bg-muted p-2.5">
                <Text className="text-center text-micro font-bold uppercase tracking-widest text-muted-foreground" numberOfLines={1}>Hours Logged</Text>
                <Text className="mt-1 text-lg font-bold tracking-tight text-primary-ink">{totalHours}h</Text>
              </View>
            </View>
          </View>

          {/* Attendance Sessions Log */}
          <Text accessibilityRole="header" className="mb-3 text-lg font-bold tracking-tight text-foreground">
            Gate Scans & Attendance Sessions ({records.length})
          </Text>

          {records.length === 0 ? (
            <View className="items-center justify-center rounded-2xl border border-border/60 bg-card p-6 shadow-xs">
              <View className="mb-3 h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Icon as={Clock} size={22} className="text-muted-foreground" />
              </View>
              <Text className="text-center text-xs font-medium text-muted-foreground">
                No gate attendance sessions recorded for this staff member yet.
              </Text>
            </View>
          ) : (
            <View className="rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
              {records.map((rec, index) => {
                const isOpen = rec.status === 'Open';
                const isLast = index === records.length - 1;
                return (
                  <View key={rec._id} className="flex-row">
                    {/* Timeline rail */}
                    <View className="w-5 items-center">
                      <View className={isOpen ? 'mt-1 h-2.5 w-2.5 rounded-full bg-warning' : 'mt-1 h-2.5 w-2.5 rounded-full bg-success'} />
                      {!isLast ? <View className="my-1 w-px flex-1 bg-border" /> : null}
                    </View>

                    <View className={isLast ? 'min-w-0 flex-1 ps-2' : 'min-w-0 flex-1 pb-4 ps-2'}>
                      <View className="mb-2 flex-row items-center justify-between gap-2">
                        <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
                          <Icon as={Calendar} size={14} className="text-muted-foreground" />
                          <Text className="min-w-0 flex-1 text-sm font-semibold text-foreground" numberOfLines={1}>
                            {formatDate(rec.checkInTime)}
                          </Text>
                        </View>
                        <StatusBadge
                          variant={isOpen ? 'warning' : 'success'}
                          label={isOpen ? 'In Progress' : 'Completed'}
                          size="sm"
                          className="shrink-0"
                        />
                      </View>

                      {/* Entry & Exit times */}
                      <View className="flex-row items-center justify-between rounded-xl bg-muted p-3">
                        <View className="min-w-0 flex-1">
                          <View className="flex-row items-center gap-1">
                            <Icon as={LogIn} size={12} className="text-success" />
                            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">Entry</Text>
                          </View>
                          <Text className="mt-0.5 text-sm font-bold text-foreground" numberOfLines={1}>
                            {formatTime(rec.checkInTime)}
                          </Text>
                          <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                            {rec.checkInGate || 'Main Gate'}
                          </Text>
                        </View>

                        <View className="mx-2 h-8 w-px bg-border" />

                        <View className="min-w-0 flex-1">
                          <View className="flex-row items-center gap-1">
                            <Icon as={LogOut} size={12} className="text-primary" />
                            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">Exit</Text>
                          </View>
                          <Text className="mt-0.5 text-sm font-bold text-foreground" numberOfLines={1}>
                            {isOpen ? 'On-Site' : formatTime(rec.checkOutTime)}
                          </Text>
                          <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                            {isOpen ? 'Active' : rec.exitGate || 'Main Gate'}
                          </Text>
                        </View>

                        <View className="mx-2 h-8 w-px bg-border" />

                        <View className="shrink-0 items-end">
                          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">Duration</Text>
                          <Text className="mt-0.5 text-sm font-bold text-foreground">
                            {formatDuration(rec.durationMinutes, isOpen)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <View className="mt-6">
            <Button variant="outline" onPress={onClose}>
              Close Report
            </Button>
          </View>
        </ResponsiveContainer>
      </ScrollView>
    </BottomSheet>
  );
};

export default StaffMemberAttendanceModal;
