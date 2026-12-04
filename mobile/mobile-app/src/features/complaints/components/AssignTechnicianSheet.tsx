import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DatePicker } from '@/components/common/DatePicker';
import { UserCheck, ShieldAlert, Check, Send } from 'lucide-react-native';
import { PressableScale } from '@/lib/theme/motion';
import { cn } from '@/lib/utils';
import apiClient from '../../../services/apiClient';
import { Complaint, AssignTechnicianPayload } from '../types';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';
import { validatePhone } from '@/src/utils/validation';
import { isCommunityAssignable } from '@/src/features/staff/staffCategories';

interface StaffMember {
  _id: string;
  name: string;
  phone?: string;
  department?: string;
  specialization?: string;
  specialty?: string;
  type?: string;
  staffCategory?: string;
  communityOnly?: boolean;
  rating?: number | string;
  status?: string;
  activeJobsCount?: number;
}

export interface AssignTechnicianSheetProps {
  visible: boolean;
  complaint?: Complaint | null;
  ticket?: any;
  technicians?: StaffMember[];
  loading?: boolean;
  onClose: () => void;
  onAssign: (id: string, payload: any, techName?: string, notes?: string) => Promise<any>;
}

const DEFAULT_STAFF_LIST: StaffMember[] = [];

export const AssignTechnicianSheet: React.FC<AssignTechnicianSheetProps> = ({
  visible,
  complaint,
  ticket,
  technicians: initialTechnicians,
  loading = false,
  onClose,
  onAssign,
}) => {
  const targetItem = complaint || ticket;
  const [assignmentType, setAssignmentType] = useState<'direct' | 'broadcast' | 'vendor'>('direct');
  
  // Staff Selection State
  const [staffList, setStaffList] = useState<StaffMember[]>(initialTechnicians || DEFAULT_STAFF_LIST);
  const [isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [broadcastStaffIds, setBroadcastStaffIds] = useState<string[]>([]);

  // External Vendor Pass State
  const [vendorName, setVendorName] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [vendorCompany, setVendorCompany] = useState('');
  const [vendorSpecialization, setVendorSpecialization] = useState('');
  const [visitTiming, setVisitTiming] = useState('Immediately');
  const [customVisitDate, setCustomVisitDate] = useState<Date | null>(null);

  // Common Fields
  const [instructions, setInstructions] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      // Unit Staff (Internal Staff) only work on units residents allocate them to, never on complaints.
      if (initialTechnicians && initialTechnicians.length > 0) {
        setStaffList(initialTechnicians.filter(isCommunityAssignable));
        return;
      }
      setIsLoadingStaff(true);
      apiClient
        .get('/technicians', { params: { assignableFor: 'COMMUNITY' } })
        .then((res: any) => {
          const list = res?.data || res || [];
          if (Array.isArray(list)) {
            setStaffList(list.filter(isCommunityAssignable));
          }
        })
        .catch((err) => {
          console.log('[AssignSheet] Technician fetch failed:', err);
          setStaffList([]);
        })
        .finally(() => {
          setIsLoadingStaff(false);
        });
    }
  }, [visible, initialTechnicians]);

  if (!targetItem) return null;

  const toggleBroadcastStaff = (id: string) => {
    setBroadcastStaffIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleAssignSubmit = async () => {
    try {
      setError(null);
      setIsSubmitting(true);
      let payload: AssignTechnicianPayload = {
        assignmentType,
        instructions: instructions.trim() || undefined,
      };
      let techName = '';

      if (assignmentType === 'direct') {
        if (!selectedStaffId) {
          setError('Please select a staff member to assign.');
          return;
        }
        const selected = staffList.find((s) => s._id === selectedStaffId);
        techName = selected ? selected.name : '';
        payload.technicianId = selectedStaffId;
        payload.assignedTechnicianId = selectedStaffId;
        payload.technicianName = techName;
        payload.vendor = 'In-House';
      } else if (assignmentType === 'broadcast') {
        if (broadcastStaffIds.length === 0) {
          setError('Please select at least one staff member for broadcast dispatch.');
          return;
        }
        payload.technicianIds = broadcastStaffIds;
        payload.vendor = 'In-House';
      } else if (assignmentType === 'vendor') {
        if (!vendorName.trim()) {
          setError('Please enter the External Vendor Name.');
          return;
        }
        if (!vendorPhone.trim() || !validatePhone(vendorPhone).isValid) {
          setError('Please enter a valid Vendor Phone Number.');
          return;
        }
        techName = vendorName.trim();
        payload.technicianName = techName;
        payload.vendor = vendorCompany.trim() || 'External Vendor';
        
        const extraVendorNotes = `\n[External Vendor Pass Details]\nPhone: ${vendorPhone}\nCompany: ${vendorCompany || 'N/A'}\nSpecialization: ${vendorSpecialization || 'N/A'}\nVisit Schedule: ${visitTiming}${customVisitDate ? ` (${customVisitDate.toLocaleDateString()})` : ''}`;
        payload.instructions = (instructions || '') + extraVendorNotes;
        payload.preferredVisitDate = customVisitDate ? customVisitDate.toISOString() : undefined;
        payload.preferredVisitTime = visitTiming;
      }

      await onAssign(targetItem._id, payload, techName, instructions.trim());
      setSelectedStaffId('');
      setBroadcastStaffIds([]);
      setInstructions('');
      onClose();
    } catch (err: any) {
      console.error('Failed to assign technician:', err);
      setError(err?.message || 'Failed to dispatch technician');
    } finally {
      setIsSubmitting(false);
    }
  };

  const ticketNumber = targetItem.complaintNumber || targetItem.ticketNumber || '';

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={`Assign Ticket ${ticketNumber ? `#${ticketNumber}` : ''}`}
      footer={
        <View className="flex-row gap-2">
          <Button
            variant="outline"
            className="flex-1"
            onPress={onClose}
            disabled={isSubmitting || loading}
          >
            Cancel
          </Button>
          <Button
            variant="default"
            className="flex-1"
            leftIcon={Send}
            onPress={handleAssignSubmit}
            disabled={isSubmitting || loading}
            loading={isSubmitting}
            accessibilityLabel="Confirm and Dispatch Technician"
          >
            {isSubmitting ? 'Dispatching...' : 'Dispatch'}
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

        {/* TICKET SUMMARY BANNER */}
        <View className="flex-row items-center justify-between gap-3 rounded-xl bg-muted p-3">
          <View className="min-w-0 flex-1">
            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">Target Issue</Text>
            <Text className="mt-0.5 text-sm font-semibold text-foreground" numberOfLines={1}>
              {targetItem.title || 'Maintenance Request'}
            </Text>
          </View>
          <StatusBadge label={targetItem.category || 'General'} variant="info" />
        </View>

        {/* 1-TAP SEGMENTED STRATEGY CHIPS */}
        <View className="gap-2">
          <Text className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">Assignment Strategy</Text>
          <View className="flex-row gap-2">
            {[
              { id: 'direct', label: 'Direct Staff' },
              { id: 'broadcast', label: 'Broadcast Pool' },
              { id: 'vendor', label: 'External Vendor' },
            ].map((strat) => {
              const isCurrent = assignmentType === strat.id;
              return (
                <PressableScale
                  key={strat.id}
                  onPress={() => setAssignmentType(strat.id as any)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isCurrent }}
                  className={cn(
                    'min-h-touch flex-1 items-center justify-center rounded-xl border px-2 py-2',
                    isCurrent ? 'border-foreground bg-foreground' : 'border-border bg-card'
                  )}
                >
                  <Text
                    numberOfLines={2}
                    className={cn('text-center text-xs font-semibold', isCurrent ? 'text-background' : 'text-foreground')}
                  >
                    {strat.label}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </View>

        {/* 1. DIRECT INTERNAL STAFF SELECTION LIST */}
        {assignmentType === 'direct' && (
          <View className="gap-2">
            <Text className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
              Select Staff Member ({targetItem.category || 'Maintenance'})
            </Text>
            {staffList.length === 0 ? (
              <View className="items-center rounded-xl border border-warning/20 bg-warning-soft p-4">
                <Icon as={ShieldAlert} size={24} className="mb-2 text-warning" />
                <Text className="text-center text-sm font-bold text-foreground">No In-House Staff Found</Text>
                <Text className="mt-1 text-center text-xs font-medium text-muted-foreground">
                  You don't have any registered technicians. Please use the "External Vendor" tab or add staff first.
                </Text>
              </View>
            ) : (
              staffList.map((staff) => {
                const isSelected = selectedStaffId === staff._id;
                const isBusy = (staff.activeJobsCount || 0) > 0;

                return (
                  <PressableScale
                    key={staff._id}
                    onPress={() => setSelectedStaffId(staff._id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    className={cn(
                      'flex-row items-center justify-between rounded-xl border p-3',
                      isSelected ? 'border-primary bg-primary/10' : 'border-border bg-card'
                    )}
                  >
                    <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
                      <View
                        className={cn(
                          'h-10 w-10 items-center justify-center rounded-full',
                          isSelected ? 'bg-primary' : 'bg-muted'
                        )}
                      >
                        <Icon as={UserCheck} size={18} className={isSelected ? 'text-primary-foreground' : 'text-muted-foreground'} />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text numberOfLines={1} className="text-sm font-semibold text-foreground">{staff.name}</Text>
                        <Text numberOfLines={2} className="mt-0.5 text-2xs font-medium text-muted-foreground">
                          {staff.specialization || staff.specialty || staff.department || 'Maintenance Staff'} • {staff.phone || 'No phone'}
                        </Text>
                      </View>
                    </View>

                    <View className="shrink-0 items-end">
                      <StatusBadge
                        label={isBusy ? `Busy (${staff.activeJobsCount})` : 'Available'}
                        variant={isBusy ? 'warning' : 'success'}
                        size="sm"
                      />
                    </View>
                  </PressableScale>
                );
              })
            )}
          </View>
        )}

        {/* 2. BROADCAST MULTI-STAFF SELECTION LIST */}
        {assignmentType === 'broadcast' && (
          <View className="gap-2">
            <Text className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
              Select Staff Pool to Broadcast
            </Text>
            {staffList.map((staff) => {
              const isChecked = broadcastStaffIds.includes(staff._id);

              return (
                <PressableScale
                  key={staff._id}
                  onPress={() => toggleBroadcastStaff(staff._id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isChecked }}
                  className={cn(
                    'min-h-touch flex-row items-center justify-between rounded-xl border p-3',
                    isChecked ? 'border-primary bg-primary/10' : 'border-border bg-card'
                  )}
                >
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <View
                      className={cn(
                        'h-5 w-5 items-center justify-center rounded-md border',
                        isChecked ? 'border-primary bg-primary' : 'border-input bg-card'
                      )}
                    >
                      {isChecked && <Icon as={Check} size={12} className="text-primary-foreground" />}
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1} className="text-sm font-semibold text-foreground">{staff.name}</Text>
                      <Text numberOfLines={1} className="mt-0.5 text-2xs font-medium text-muted-foreground">{staff.department || 'Staff Pool'}</Text>
                    </View>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        )}

        {/* 3. EXTERNAL VENDOR PASS DETAILS */}
        {assignmentType === 'vendor' && (
          <View className="gap-3">
            <Text className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
              External Vendor Gate Pass Details
            </Text>

            <TextInput
              label="Vendor Technician Name *"
              placeholder="e.g. Ramesh Kumar (QuickFix Co.)"
              value={vendorName}
              onChangeText={setVendorName}
            />

            <PhoneInput
              label="Vendor Contact Phone *"
              value={vendorPhone}
              onChangeText={setVendorPhone}
              testID="vendor-phone"
              rightElement={
                <ContactPickerButton
                  onPick={(c) => {
                    if (c.name) setVendorName(c.name);
                    if (c.phone) setVendorPhone(c.phone);
                  }}
                />
              }
            />

            <TextInput
              label="Agency / Company Name"
              placeholder="e.g. QuickFix Plumbing & Sanitation Ltd"
              value={vendorCompany}
              onChangeText={setVendorCompany}
            />

            <DropdownSelect
              label="Expected Visit Timing"
              value={visitTiming}
              options={[
                { label: 'Immediately (Urgent Dispatch)', value: 'Immediately' },
                { label: 'Today (Standard Shift)', value: 'Today' },
                { label: 'Tomorrow', value: 'Tomorrow' },
                { label: 'Custom Schedule', value: 'Custom Schedule' },
              ]}
              onValueChange={(val) => setVisitTiming(val)}
            />

            {visitTiming === 'Custom Schedule' && (
              <DatePicker
                label="Custom Visit Date"
                value={customVisitDate}
                onChange={(d) => setCustomVisitDate(d)}
              />
            )}
          </View>
        )}

        {/* OPTIONAL SCOPE INSTRUCTIONS */}
        <TextInput
          label="Special Instructions / Scope of Work"
          placeholder="Enter instructions for the assigned technician..."
          value={instructions}
          onChangeText={setInstructions}
        />
      </View>
    </BottomSheet>
  );
};

export default AssignTechnicianSheet;
