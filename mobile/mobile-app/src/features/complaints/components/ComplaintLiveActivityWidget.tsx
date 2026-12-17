import React, { useState } from 'react';
import { View, Pressable, Modal, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Wrench, ArrowRight, AlertTriangle, X, Calendar, Bell } from 'lucide-react-native';
import { PressableScale } from '@/lib/theme/motion';
import { cn } from '@/lib/utils';
import { Complaint } from '../types';
import { ComplaintDetailSheet } from './ComplaintDetailSheet';

export interface MaintenanceNotice {
  id: string;
  title: string;
  message: string;
  date: string;
  variant?: 'warning' | 'danger' | 'info';
}

export interface ComplaintLiveActivityWidgetProps {
  complaints?: Complaint[];
  maintenanceNotices?: MaintenanceNotice[];
  searchQuery?: string;
}

export function ComplaintLiveActivityWidget({ complaints = [], maintenanceNotices = [], searchQuery = '' }: ComplaintLiveActivityWidgetProps) {
  const router = useRouter();
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<MaintenanceNotice | null>(null);

  const q = searchQuery.toLowerCase().trim();

  // Filter complaints by searchQuery if present
  const filteredComplaints = complaints.filter((item) => {
    if (!q) return true;
    return (
      (item.title && item.title.toLowerCase().includes(q)) ||
      (item.category && item.category.toLowerCase().includes(q)) ||
      (item.complaintNumber && item.complaintNumber.toLowerCase().includes(q)) ||
      (item.status && item.status.toLowerCase().includes(q))
    );
  });

  // Filter maintenance notices by searchQuery if present
  const filteredNotices = maintenanceNotices.filter((notice) => {
    if (!q) return true;
    return (
      (notice.title && notice.title.toLowerCase().includes(q)) ||
      (notice.message && notice.message.toLowerCase().includes(q))
    );
  });

  // Take the 3 most relevant recent tickets
  const recentComplaints = filteredComplaints.slice(0, 3);

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'Closed':
      case 'Completed':
        return 'success';
      case 'Work Completed':
      case 'Waiting For Resident Confirmation':
        return 'warning';
      case 'In Progress':
      case 'Assigned':
      case 'Accepted':
        return 'info';
      case 'Escalated':
      case 'Rejected':
      case 'Cancelled':
        return 'danger';
      default:
        return 'neutral';
    }
  };

  const noticeTone = (variant?: MaintenanceNotice['variant']) =>
    variant === 'danger'
      ? { surface: 'border-danger/20 bg-danger-soft', icon: 'text-danger' }
      : variant === 'warning'
      ? { surface: 'border-warning/20 bg-warning-soft', icon: 'text-warning' }
      : { surface: 'border-info/20 bg-info-soft', icon: 'text-info' };

  return (
    <View className="mb-6">
      {/* Header Row */}
      <View className="mb-3 flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          <View className="h-2 w-2 rounded-full bg-success" />
          <Text numberOfLines={1} className="flex-1 text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            Live Ticket & Activity Feed
          </Text>
        </View>
        <Pressable
          onPress={() => router.navigate('/(resident)/complaints/my-tickets' as any)}
          hitSlop={12}
          accessibilityRole="button"
          className="flex-row items-center gap-1 active:opacity-70 min-h-[2.75rem]"
        >
          <Text className="text-xs font-bold text-primary-ink">View All</Text>
          <Icon as={ArrowRight} size={14} className="text-primary-ink" />
        </Pressable>
      </View>

      {/* Maintenance Notices Banner Cards */}
      {filteredNotices.length > 0 ? (
        <View className="mb-3 gap-3">
          {filteredNotices.slice(0, 3).map((notice) => {
            const tone = noticeTone(notice.variant);
            return (
              <PressableScale
                key={notice.id}
                onPress={() => setSelectedNotice(notice)}
                accessibilityRole="button"
                className={cn('flex-row items-start gap-3 rounded-2xl border p-4', tone.surface)}
              >
                <View className="mt-0.5 h-9 w-9 items-center justify-center rounded-xl bg-card">
                  <Icon as={AlertTriangle} size={18} className={tone.icon} />
                </View>
                <View className="min-w-0 flex-1">
                  <View className="mb-1 flex-row items-start justify-between gap-2">
                    <Text className="flex-1 text-sm font-semibold leading-snug text-foreground">
                      {notice.title}
                    </Text>
                    <Text className="mt-0.5 shrink-0 text-2xs font-medium text-muted-foreground">
                      {notice.date}
                    </Text>
                  </View>
                  <Text className="text-xs font-medium leading-snug text-muted-foreground">
                    {notice.message}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </View>
      ) : null}

      {/* Active Complaints Feed List */}
      {recentComplaints.length > 0 ? (
        <View className="gap-3">
          {recentComplaints.map((item) => {
            const variant = getStatusBadgeVariant(item.status);
            const dateStr = item.createdAt
              ? new Date(item.createdAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Recent';

            return (
              <PressableScale
                key={item._id}
                onPress={() => setSelectedComplaint(item)}
                accessibilityRole="button"
                className="flex-row items-center justify-between gap-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs"
              >
                <View className="min-w-0 flex-1 flex-row items-center gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-primary/10">
                    <Icon as={Wrench} size={20} className="text-primary" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <View className="mb-1 flex-row flex-wrap items-center gap-2">
                      <Text className="text-sm font-semibold text-foreground">
                        #{item.complaintNumber || item._id.slice(-6)}
                      </Text>
                      <StatusBadge label={item.status} variant={variant as any} size="sm" />
                    </View>
                    <Text numberOfLines={2} className="text-xs font-medium text-muted-foreground">
                      {item.title} • {item.category || 'General'}
                    </Text>
                    <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">
                      {dateStr}
                    </Text>
                  </View>
                </View>
                <Icon as={ArrowRight} size={16} className="text-muted-foreground" />
              </PressableScale>
            );
          })}
        </View>
      ) : (
        <View className="items-center rounded-2xl bg-muted p-4">
          <Text className="text-center text-xs font-medium text-muted-foreground">
            No recent activity or active tickets reported.
          </Text>
        </View>
      )}

      {/* Complaint Detail Sheet Modal */}
      {selectedComplaint ? (
        <ComplaintDetailSheet
          visible={!!selectedComplaint}
          complaint={selectedComplaint}
          onClose={() => setSelectedComplaint(null)}
        />
      ) : null}

      {/* Notice Detail Sheet Modal */}
      {selectedNotice ? (
        <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
          visible={!!selectedNotice}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedNotice(null)}
        >
          <View className="flex-1 items-center justify-center bg-black/60 p-4">
            <View className="w-full max-w-[480px] gap-4 rounded-3xl bg-popover p-5 shadow-2xl">
              <View className="flex-row items-center justify-between gap-2">
                <View className="min-w-0 flex-1 flex-row items-center gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-warning-soft">
                    <Icon as={Bell} size={20} className="text-warning" />
                  </View>
                  <Text className="flex-1 text-lg font-bold tracking-tight text-foreground">
                    Maintenance & Activity Notice
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setSelectedNotice(null)}
                  className="h-11 w-11 items-center justify-center rounded-full bg-muted"
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Close notice"
                >
                  <Icon as={X} size={18} className="text-foreground" />
                </TouchableOpacity>
              </View>

              <View className="h-px bg-border" />

              <ScrollView className="max-h-[350px]" showsVerticalScrollIndicator={false}>
                <View className="gap-3 py-1">
                  <Text className="text-base font-semibold leading-snug text-foreground">
                    {selectedNotice.title}
                  </Text>

                  <View className="flex-row flex-wrap items-center gap-2">
                    <StatusBadge
                      label={
                        selectedNotice.variant === 'danger'
                          ? 'Critical Alert'
                          : selectedNotice.variant === 'warning'
                          ? 'Scheduled Maintenance'
                          : 'Community Advisory'
                      }
                      variant={
                        selectedNotice.variant === 'danger'
                          ? 'danger'
                          : selectedNotice.variant === 'warning'
                          ? 'warning'
                          : 'info'
                      }
                    />
                    <View className="flex-row items-center gap-1">
                      <Icon as={Calendar} size={12} className="text-muted-foreground" />
                      <Text className="text-xs font-medium text-muted-foreground">
                        {selectedNotice.date}
                      </Text>
                    </View>
                  </View>

                  <View className="rounded-xl bg-muted p-4">
                    <Text className="text-sm font-medium leading-snug text-foreground">
                      {selectedNotice.message}
                    </Text>
                  </View>
                </View>
              </ScrollView>

              <Button variant="default" onPress={() => setSelectedNotice(null)}>
                Close Notice
              </Button>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

export default ComplaintLiveActivityWidget;
