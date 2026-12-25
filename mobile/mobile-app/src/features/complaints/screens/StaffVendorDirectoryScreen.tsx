import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, ScrollView, RefreshControl, Pressable, Alert, Linking } from 'react-native';
import Animated from 'react-native-reanimated';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { InviteStaffVendorSheet } from '../components/InviteStaffVendorSheet';
import { Users, Phone, MessageSquare, Edit3, Trash2, UserPlus, Shield, Wrench } from 'lucide-react-native';
import { technicianService, TechnicianData } from '../services/technicianService';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { EnterView, PressableScale, enter, useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
const DEFAULT_DIRECTORY: TechnicianData[] = [
  {
    _id: 'tech_1',
    name: 'Ravi Kumar',
    phone: '+91 98765 43210',
    email: 'ravi.plumber@community.com',
    department: 'Plumbing',
    specialization: 'Plumber',
    type: 'In-House Staff',
    status: 'Active',
    activeJobsCount: 0,
  },
  {
    _id: 'tech_2',
    name: 'Suresh Verma',
    phone: '+91 98765 43211',
    email: 'suresh.electric@community.com',
    department: 'Electrical',
    specialization: 'Electrician',
    type: 'In-House Staff',
    status: 'Active',
    activeJobsCount: 1,
  },
  {
    _id: 'tech_3',
    name: 'Apex Electrical Solutions',
    phone: '+91 98765 43299',
    email: 'contact@apexelectrical.com',
    department: 'Electrical',
    specialization: 'High Voltage & HVAC',
    type: 'External Vendor',
    status: 'Active',
    activeJobsCount: 0,
  },
  {
    _id: 'tech_4',
    name: 'Amit Carpenter',
    phone: '+91 98765 43212',
    department: 'Carpentry',
    specialization: 'Carpenter',
    type: 'In-House Staff',
    status: 'Pending',
    activeJobsCount: 0,
  },
];

export function StaffVendorDirectoryScreen() {
  const { colors } = useTheme();
  const [technicians, setTechnicians] = useState<TechnicianData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('All Departments');
  const [selectedTypeTab, setSelectedTypeTab] = useState<'ALL' | 'IN_HOUSE' | 'VENDOR'>('ALL');

  const [editingTechnician, setEditingTechnician] = useState<TechnicianData | null>(null);
  const [showInviteSheet, setShowInviteSheet] = useState(false);
  const [deletingTechnician, setDeletingTechnician] = useState<TechnicianData | null>(null);

  const loadData = useCallback(() => {
    setIsLoading(true);
    setError(null);
    technicianService
      .getAll()
      .then((res: any) => {
        const list = res?.data || res || [];
        if (Array.isArray(list)) {
          setTechnicians(list);
        }
      })
      .catch((err: any) => {
        console.log('[StaffDirectory] Technician fetch failed:', err);
        setTechnicians([]);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Compute Count Metrics for Filter Pills
  const counts = useMemo(() => {
    const total = technicians.length;
    const inHouse = technicians.filter((t) => t.type === 'In-House Staff').length;
    const vendors = technicians.filter((t) => t.type === 'External Vendor').length;
    return { total, inHouse, vendors };
  }, [technicians]);

  // Filtered Technicians
  const filteredTechnicians = useMemo(() => {
    return technicians.filter((item) => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.name?.toLowerCase().includes(q);
        const matchesPhone = item.phone?.toLowerCase().includes(q);
        const matchesDept = item.department?.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesDept) return false;
      }

      // 2. Department Filter
      if (selectedDepartment !== 'All Departments' && item.department !== selectedDepartment) {
        return false;
      }

      // 3. Category Type Filter
      if (selectedTypeTab === 'IN_HOUSE' && item.type !== 'In-House Staff') return false;
      if (selectedTypeTab === 'VENDOR' && item.type !== 'External Vendor') return false;

      return true;
    });
  }, [technicians, searchQuery, selectedDepartment, selectedTypeTab]);

  const handleCall = (phone?: string) => {
    if (!phone) return;
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    Linking.openURL(`tel:${cleanPhone}`);
  };

  const handleWhatsApp = (phone?: string) => {
    if (!phone) return;
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    Linking.openURL(`https://wa.me/${cleanPhone}`);
  };

  const handleSaveTechnician = async (data: TechnicianData) => {
    if (data._id) {
      // Edit
      await technicianService.update(data._id, data);
    } else {
      // Create
      await technicianService.create(data);
    }
    loadData();
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTechnician?._id) return;
    try {
      await technicianService.delete(deletingTechnician._id);
      setDeletingTechnician(null);
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to delete technician.');
    }
  };

  const departmentTabs = [
    'All Departments',
    'Electrical',
    'Plumbing',
    'Housekeeping',
    'Security',
    'Carpentry',
    'Elevators',
    'AC & HVAC',
    'Others',
  ];

  return (
    <ScreenShell
      title="Staff & Vendors Directory"
      subtitle="Manage technicians and active staff accounts"
      iconName="Users"
      loading={isLoading && technicians.length === 0}
      headerRight={
        <HeaderActionButton
          icon={UserPlus}
          label="Add Staff"
          onPress={() => {
            setEditingTechnician(null);
            setShowInviteSheet(true);
          }}
          accessibilityLabel="Add Staff"
        />
      }
    >
      <View className="flex-1 bg-background">
        {error ? (
          <View className="px-4 pt-3">
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
          </View>
        ) : null}

        <ScrollView {...screenScrollProps}
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 132 }}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={loadData} tintColor={colors.primary} />}
          keyboardShouldPersistTaps="handled"
        >
          {/* TOP SEARCH BAR & CANONICAL TYPE FILTER PILLS */}
          <EnterView index={0} className="px-4 tablet:px-6 pt-3 pb-1">
            <SearchFilterBar
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search name, phone, trade..."
              sortOptions={[
                { label: `All Staff (${counts.total})`, value: 'ALL' },
                { label: `In-House (${counts.inHouse})`, value: 'IN_HOUSE' },
                { label: `Vendors (${counts.vendors})`, value: 'VENDOR' },
              ]}
              currentSort={selectedTypeTab}
              onSortChange={(val) => setSelectedTypeTab(val as any)}
              variant="default"
              className="px-0 py-0 border-0"
            />
          </EnterView>

          {/* HORIZONTAL DEPARTMENT FILTER CHIPS */}
          <View className="py-2">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="gap-2 px-4 tablet:px-6 py-1"
            >
              {departmentTabs.map((dept, index) => {
                const isActive = selectedDepartment === dept;
                return (
                  <Animated.View key={dept} entering={enter.pop(Math.min(index, 8))}>
                    <Pressable
                      onPress={() => setSelectedDepartment(dept)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      hitSlop={4}
                      className={cn(
                        'min-h-9 items-center justify-center rounded-full px-4 active:opacity-80',
                        isActive ? 'bg-chip' : 'border border-border bg-card'
                      )}
                    >
                      <Text
                        className={cn(
                          'text-xs',
                          isActive ? 'font-bold text-chip-foreground' : 'font-semibold text-muted-foreground'
                        )}
                      >
                        {dept}
                      </Text>
                    </Pressable>
                  </Animated.View>
                );
              })}
            </ScrollView>
          </View>

          {/* STAFF & VENDORS LIST FEED */}
          <EnterView index={2} className="px-4 tablet:px-6 pt-1">
            {filteredTechnicians.length === 0 ? (
              <View className="mt-3 rounded-3xl bg-card border border-border p-4 shadow-sm">
                <EmptyState
                  icon={Users}
                  title="No Staff Found"
                  description="No technicians or vendors match your search criteria."
                />
              </View>
            ) : (
              <AdaptiveGrid columns={{ phone: 1, tablet: 2, tabletLandscape: 3 }}>
              {filteredTechnicians.map((tech) => {
                const isVendor = tech.type === 'External Vendor';
                const isBusy = (tech.activeJobsCount || 0) > 0;

                return (
                  <View key={tech._id} className="gap-3 rounded-2xl bg-card border border-border p-4 shadow-xs">
                    {/* Header Row: Avatar, Name, Specialization & Badges */}
                    <View className="flex-row items-center gap-3">
                      <View
                        className={cn(
                          'h-11 w-11 shrink-0 items-center justify-center rounded-full',
                          isVendor ? 'bg-primary/10' : 'bg-info-soft'
                        )}
                      >
                        <Icon as={isVendor ? Shield : Wrench} size={20} className={isVendor ? 'text-primary' : 'text-info'} />
                      </View>

                      <View className="min-w-0 flex-1">
                        <Text className="text-sm font-bold text-foreground" numberOfLines={2}>{tech.name}</Text>
                        <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={2}>
                          {tech.specialization || tech.department} • {tech.type}
                        </Text>
                      </View>

                      <View className="shrink-0 items-end gap-1">
                        <StatusBadge
                          label={tech.status}
                          variant={tech.status === 'Active' ? 'success' : tech.status === 'Pending' ? 'warning' : 'neutral'}
                          size="sm"
                        />
                        <StatusBadge
                          label={isBusy ? `Busy (${tech.activeJobsCount})` : 'Available'}
                          variant={isBusy ? 'warning' : 'info'}
                          size="sm"
                          dot
                        />
                      </View>
                    </View>

                    {/* Contact Details */}
                    <View className="flex-row items-center justify-between gap-2 border-t border-border pt-3">
                      <View className="min-w-0 flex-1">
                        <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>{tech.phone}</Text>
                        {tech.email ? (
                          <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={1}>{tech.email}</Text>
                        ) : null}
                      </View>

                      {/* QUICK ACTION BUTTONS (CALL, WHATSAPP, EDIT, DELETE) */}
                      <View className="shrink-0 flex-row items-center gap-2">
                        <PressableScale
                          scaleTo={0.9}
                          onPress={() => handleCall(tech.phone)}
                          accessibilityRole="button"
                          accessibilityLabel={`Call ${tech.name}`}
                          hitSlop={4}
                          className="h-10 w-10 items-center justify-center rounded-full bg-success-soft"
                        >
                          <Icon as={Phone} size={18} className="text-success" />
                        </PressableScale>

                        <PressableScale
                          scaleTo={0.9}
                          onPress={() => handleWhatsApp(tech.phone)}
                          accessibilityRole="button"
                          accessibilityLabel={`WhatsApp ${tech.name}`}
                          hitSlop={4}
                          className="h-10 w-10 items-center justify-center rounded-full bg-success-soft"
                        >
                          <Icon as={MessageSquare} size={18} className="text-success" />
                        </PressableScale>

                        <PressableScale
                          scaleTo={0.9}
                          onPress={() => {
                            setEditingTechnician(tech);
                            setShowInviteSheet(true);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${tech.name}`}
                          hitSlop={4}
                          className="h-10 w-10 items-center justify-center rounded-full bg-muted"
                        >
                          <Icon as={Edit3} size={18} className="text-foreground" />
                        </PressableScale>

                        <PressableScale
                          scaleTo={0.9}
                          onPress={() => setDeletingTechnician(tech)}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${tech.name}`}
                          hitSlop={4}
                          className="h-10 w-10 items-center justify-center rounded-full bg-danger-soft"
                        >
                          <Icon as={Trash2} size={18} className="text-danger" />
                        </PressableScale>
                      </View>
                    </View>
                  </View>
                );
              })}
              </AdaptiveGrid>
            )}
          </EnterView>
        </ScrollView>

        {/* INVITE / EDIT SHEET */}
        <InviteStaffVendorSheet
          visible={showInviteSheet}
          technician={editingTechnician}
          onClose={() => {
            setShowInviteSheet(false);
            setEditingTechnician(null);
          }}
          onSave={handleSaveTechnician}
        />

        {/* DELETE CONFIRMATION MODAL */}
        <ConfirmationModal
          visible={!!deletingTechnician}
          title={`Remove ${deletingTechnician?.name}?`}
          message="Are you sure you want to remove this staff member or external vendor from the directory?"
          confirmLabel="Yes, Remove"
          cancelLabel="Cancel"
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeletingTechnician(null)}
        />
      </View>
    </ScreenShell>
  );
}

export default StaffVendorDirectoryScreen;
