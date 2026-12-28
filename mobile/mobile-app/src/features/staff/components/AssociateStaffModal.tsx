import React, { useState, useEffect, useMemo } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Chip } from '@/components/common/Chip';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import {
  AuthorizedUnit,
  EligibleStaff,
  StaffUnitAssociation,
  CreateStaffAssociationPayload,
  staffService,
  resolveStaffPhotoUrl,
} from '../services/staffService';
import { AlertTriangle, Building2 } from 'lucide-react-native';
import { StaffAvatar } from './StaffAvatar';
import { UnitMultiSelectSheet } from './UnitMultiSelectSheet';

const MAX_VISIBLE_UNIT_CHIPS = 4;

interface AssociateStaffModalProps {
  visible: boolean;
  myUnits: AuthorizedUnit[];
  eligibleStaff: EligibleStaff[];
  existingAssociations?: StaffUnitAssociation[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: CreateStaffAssociationPayload) => Promise<any>;
}

export const AssociateStaffModal: React.FC<AssociateStaffModalProps> = ({
  visible,
  myUnits,
  eligibleStaff,
  existingAssociations = [],
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);
  const [unitPickerOpen, setUnitPickerOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [roleOrTrade, setRoleOrTrade] = useState<string>('');
  const [startTime, setStartTime] = useState<string>('08:00');
  const [endTime, setEndTime] = useState<string>('12:00');
  const [selectedDays, setSelectedDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [notes, setNotes] = useState<string>('');
  const [isCheckingConflict, setIsCheckingConflict] = useState(false);
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setSelectedUnitIds(myUnits.length === 1 ? [myUnits[0]._id] : myUnits.length > 0 ? [myUnits[0]._id] : []);
      setSelectedStaffId('');
      setRoleOrTrade('');
      setStartTime('08:00');
      setEndTime('12:00');
      setSelectedDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
      setNotes('');
      setConflictWarning(null);
      setErrors({});
      setServerError(null);
    }
  }, [visible, myUnits]);

  // Map unitId -> existing Active/Pending status for the selected staff member
  const linkedStatusByUnitId = useMemo(() => {
    const map = new Map<string, 'Active' | 'Pending'>();
    if (!selectedStaffId) return map;
    for (const assoc of existingAssociations) {
      const techId =
        typeof assoc.technicianId === 'object' && assoc.technicianId
          ? assoc.technicianId._id
          : (assoc.technicianId as any);
      if (String(techId) !== String(selectedStaffId)) continue;
      if (assoc.status !== 'Active' && assoc.status !== 'Pending') continue;
      const vId =
        typeof assoc.villaId === 'object' && assoc.villaId
          ? assoc.villaId._id
          : (assoc.villaId as any);
      if (vId) map.set(String(vId), assoc.status);
    }
    return map;
  }, [existingAssociations, selectedStaffId]);

  const selectableUnits = useMemo(
    () => myUnits.filter((u) => !linkedStatusByUnitId.has(String(u._id))),
    [myUnits, linkedStatusByUnitId]
  );

  const triggerConflictCheck = async (
    staffId: string,
    sTime: string,
    eTime: string,
    days: string[],
    excludeIds: string[]
  ) => {
    if (!staffId || !sTime || !eTime) return;
    try {
      setIsCheckingConflict(true);
      const res = await staffService.checkConflict({
        technicianId: staffId,
        accessSchedule: {
          days,
          timeWindow: { start: sTime, end: eTime },
        },
        excludeVillaIds: excludeIds.length > 0 ? excludeIds : undefined,
      });
      if (res && res.hasConflict) {
        setConflictWarning(
          res.conflictMessage || 'This staff member is already assigned to another unit during these hours.'
        );
      } else {
        setConflictWarning(null);
      }
    } catch {
      // Non-blocking failure
    } finally {
      setIsCheckingConflict(false);
    }
  };

  // When staff is selected, prefill role, drop already-linked units, and check conflicts
  const handleStaffChange = async (staffId: string) => {
    setSelectedStaffId(staffId);
    setConflictWarning(null);
    const chosen = eligibleStaff.find((s) => s._id === staffId);
    if (chosen && !roleOrTrade) {
      setRoleOrTrade(chosen.designation || chosen.department || '');
    }
    if (errors.staffId) {
      setErrors((prev) => ({ ...prev, staffId: '' }));
    }

    // Automatically drop any previously checked units that are already linked to this staff member
    const blockedIds = new Set<string>();
    for (const assoc of existingAssociations) {
      const techId =
        typeof assoc.technicianId === 'object' && assoc.technicianId
          ? assoc.technicianId._id
          : (assoc.technicianId as any);
      if (String(techId) !== String(staffId)) continue;
      if (assoc.status !== 'Active' && assoc.status !== 'Pending') continue;
      const vId =
        typeof assoc.villaId === 'object' && assoc.villaId
          ? assoc.villaId._id
          : (assoc.villaId as any);
      if (vId) blockedIds.add(String(vId));
    }
    const nextUnitIds = selectedUnitIds.filter((id) => !blockedIds.has(String(id)));
    setSelectedUnitIds(nextUnitIds);

    if (staffId && startTime && endTime) {
      triggerConflictCheck(staffId, startTime, endTime, selectedDays, nextUnitIds);
    }
  };

  const selectedUnits = useMemo(
    () => myUnits.filter((u) => selectedUnitIds.includes(u._id)),
    [myUnits, selectedUnitIds]
  );

  const applySelectedUnits = (updated: string[]) => {
    setSelectedUnitIds(updated);
    if (errors.unitId && updated.length > 0) {
      setErrors((prev) => ({ ...prev, unitId: '' }));
    }
    if (selectedStaffId && startTime && endTime) {
      triggerConflictCheck(selectedStaffId, startTime, endTime, selectedDays, updated);
    }
  };

  const removeSelectedUnit = (unitId: string) => {
    applySelectedUnits(selectedUnitIds.filter((id) => id !== unitId));
  };

  const toggleDay = (day: string) => {
    const updated = selectedDays.includes(day)
      ? selectedDays.filter((d) => d !== day)
      : [...selectedDays, day];
    setSelectedDays(updated);
    if (selectedStaffId && startTime && endTime) {
      triggerConflictCheck(selectedStaffId, startTime, endTime, updated, selectedUnitIds);
    }
  };

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (selectedUnitIds.length === 0) {
      errs.unitId = 'Please select at least one authorized unit';
    }
    if (!selectedStaffId) {
      errs.staffId = 'Please select an eligible staff member';
    }
    if (!startTime.trim()) {
      errs.startTime = 'Start time is required (HH:MM)';
    }
    if (!endTime.trim()) {
      errs.endTime = 'End time is required (HH:MM)';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    if (conflictWarning) {
      setServerError('Please select a non-overlapping time window to avoid scheduling conflicts.');
      return;
    }
    setServerError(null);

    const payload: CreateStaffAssociationPayload = {
      villaIds: selectedUnitIds,
      technicianId: selectedStaffId,
      roleOrTrade: roleOrTrade.trim() || undefined,
      notes: notes.trim() || undefined,
      accessSchedule: {
        days: selectedDays,
        timeWindow: { start: startTime, end: endTime },
      },
    };

    const result = await onSubmit(payload);
    if (!result?.success) {
      setServerError(result?.error || 'Failed to associate staff with selected units');
    }
  };

  const staffOptions = eligibleStaff.map((s) => ({
    label: s.name,
    description: `${s.designation || s.department} · ${s.staffCategory === 'UNIT' ? 'Unit Staff' : 'Community Staff'}`,
    imageUrl: resolveStaffPhotoUrl(s.photoUrl),
    value: s._id,
  }));

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Associate Staff to Units"
    >
      <View className="p-4 pb-8">
        <ResponsiveContainer size="form" noGutter>
        {serverError && (
          <View
            accessibilityRole="alert"
            className="mb-4 flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
          >
            <Icon as={AlertTriangle} size={16} className="text-danger" />
            <Text className="flex-1 text-xs font-medium text-foreground">{serverError}</Text>
          </View>
        )}

        {/* Staff Member Selector */}
        <View className="mb-4">
          <DropdownSelect
            label="Community Staff Member"
            required
            placeholder="Select Staff from Registry"
            options={staffOptions}
            value={selectedStaffId}
            onValueChange={handleStaffChange}
            error={errors.staffId}
          />
          {selectedStaffId ? (() => {
            const selected = eligibleStaff.find((staff) => staff._id === selectedStaffId);
            return selected ? (
              <View className="mt-3 flex-row items-center gap-3 rounded-xl bg-muted px-3 py-3">
                <StaffAvatar name={selected.name} photoUrl={selected.photoUrl} size={44} />
                <View className="min-w-0 flex-1">
                  <Text className="text-sm font-semibold text-foreground" numberOfLines={2}>{selected.name}</Text>
                  <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={2}>
                    {selected.designation || selected.department}
                  </Text>
                </View>
              </View>
            ) : null;
          })() : null}
          {eligibleStaff.length === 0 && (
            <Text className="mt-2 text-xs font-medium text-muted-foreground">
              No active staff currently registered in this community.
            </Text>
          )}
        </View>

        {/* Compact Multi-Select Authorized Units Trigger + Capped Chips */}
        <View className="mb-4 gap-2">
          <Text className="text-xs font-semibold text-foreground">
            Authorized Units / Villas *
          </Text>

          {myUnits.length === 0 ? (
            <Text className="text-xs font-medium text-danger">
              No authorized residential units found for your account.
            </Text>
          ) : (
            <>
              <TouchableOpacity
                onPress={() => setUnitPickerOpen(true)}
                disabled={isSubmitting}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Choose authorized units"
                className={`min-h-[3.25rem] flex-row items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3 ${
                  errors.unitId ? 'border-danger' : 'border-input'
                }`}
              >
                <View className="flex-1 min-w-0 flex-row items-center gap-3">
                  <Icon as={Building2} size={18} className="shrink-0 text-primary" />
                  <View className="flex-1 min-w-0">
                    <Text
                      numberOfLines={1}
                      className={`text-sm font-semibold ${
                        selectedUnits.length > 0 ? 'text-foreground' : 'text-muted-foreground'
                      }`}
                    >
                      {selectedUnits.length === 0
                        ? 'Select one or more units'
                        : selectedUnits.length === 1
                        ? `${selectedUnits[0].unitNumber}${selectedUnits[0].blockOrBuilding ? ` (${selectedUnits[0].blockOrBuilding})` : ''}`
                        : `${selectedUnits.length} units selected`}
                    </Text>
                    <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                      {selectableUnits.length} available
                      {myUnits.length > selectableUnits.length
                        ? ` · ${myUnits.length - selectableUnits.length} already linked`
                        : ''}
                    </Text>
                  </View>
                </View>
                <Text className="shrink-0 text-xs font-bold text-primary-ink">
                  {selectedUnits.length > 0 ? 'Edit' : 'Choose'}
                </Text>
              </TouchableOpacity>

              {selectedUnits.length > 0 && (
                <View className="flex-row flex-wrap gap-2 pt-0.5">
                  {selectedUnits.slice(0, MAX_VISIBLE_UNIT_CHIPS).map((unit) => (
                    <Chip
                      key={unit._id}
                      label={`${unit.unitNumber}${unit.blockOrBuilding ? ` (${unit.blockOrBuilding})` : ''}`}
                      selected
                      onRemove={isSubmitting ? undefined : () => removeSelectedUnit(unit._id)}
                    />
                  ))}
                  {selectedUnits.length > MAX_VISIBLE_UNIT_CHIPS && (
                    <Chip
                      label={`+${selectedUnits.length - MAX_VISIBLE_UNIT_CHIPS} more`}
                      onPress={() => setUnitPickerOpen(true)}
                    />
                  )}
                </View>
              )}
            </>
          )}
          {errors.unitId ? (
            <Text className="text-xs font-medium text-danger">{errors.unitId}</Text>
          ) : null}
        </View>

        {/* Role / Trade in Household */}
        <View className="mb-4">
          <TextInput
            label="Household Role / Trade"
            placeholder="e.g. Private Driver, Cook, Maid"
            value={roleOrTrade}
            onChangeText={setRoleOrTrade}
            helperText="Custom role title within your household"
          />
        </View>

        {/* Daily Working Hours & Shift Window */}
        <View className="mb-4 rounded-2xl bg-card border border-border p-4 shadow-xs">
          <Text className="mb-1 text-base font-semibold tracking-tight text-foreground">
            Daily Working Hours (Start - End)
          </Text>
          <Text className="mb-3 text-xs font-medium leading-snug text-muted-foreground">
            Specify the allocated time window to prevent double-booking across other households.
          </Text>

          <View className="flex-row gap-3">
            <View className="flex-1">
              <TextInput
                label="Start Time"
                placeholder="08:00"
                value={startTime}
                onChangeText={(t) => {
                  setStartTime(t);
                  if (selectedStaffId && t && endTime) {
                    triggerConflictCheck(selectedStaffId, t, endTime, selectedDays, selectedUnitIds);
                  }
                }}
                error={errors.startTime}
                editable={!isSubmitting}
              />
            </View>
            <View className="flex-1">
              <TextInput
                label="End Time"
                placeholder="12:00"
                value={endTime}
                onChangeText={(t) => {
                  setEndTime(t);
                  if (selectedStaffId && startTime && t) {
                    triggerConflictCheck(selectedStaffId, startTime, t, selectedDays, selectedUnitIds);
                  }
                }}
                error={errors.endTime}
                editable={!isSubmitting}
              />
            </View>
          </View>

          {/* Working Days Selector */}
          <Text className="mb-2 mt-4 text-xs font-semibold text-foreground">
            Active Days
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
              const isSelected = selectedDays.includes(day);
              return (
                <Button
                  key={day}
                  variant={isSelected ? 'default' : 'outline'}
                  size="sm"
                  className="rounded-full px-3"
                  textClassName="text-xs"
                  onPress={() => toggleDay(day)}
                  disabled={isSubmitting}
                  accessibilityState={{ selected: isSelected }}
                >
                  {day}
                </Button>
              );
            })}
          </View>
        </View>

        {/* Schedule Conflict Alert Banner */}
        {conflictWarning ? (
          <View accessibilityRole="alert" className="mb-4 rounded-xl border border-warning/20 bg-warning-soft p-3">
            <Text className="text-xs font-bold text-warning">
              Schedule Conflict Detected
            </Text>
            <Text className="mt-1 text-xs font-medium text-foreground">
              {conflictWarning}
            </Text>
          </View>
        ) : null}

        {/* Notes */}
        <View className="mb-6">
          <TextInput
            label="Access Notes & Instructions (Optional)"
            placeholder="e.g. Morning access, keycard handed over"
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
          />
        </View>

        {/* Actions */}
        <View className="flex-row items-center gap-3 pt-2">
          <Button
            variant="outline"
            className="flex-1"
            onPress={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>

          <Button
            variant="default"
            className="flex-1"
            onPress={handleSubmit}
            disabled={
              isSubmitting ||
              isCheckingConflict ||
              myUnits.length === 0 ||
              eligibleStaff.length === 0 ||
              selectedUnitIds.length === 0
            }
          >
            {isSubmitting
              ? 'Associating...'
              : selectedUnitIds.length > 1
              ? `Associate (${selectedUnitIds.length} Units)`
              : 'Associate Staff'}
          </Button>
        </View>
        </ResponsiveContainer>
      </View>

      {/* Nested searchable multi-select unit sheet (keeps main modal compact even with 100+ units) */}
      <UnitMultiSelectSheet
        visible={unitPickerOpen}
        units={myUnits}
        selectedUnitIds={selectedUnitIds}
        linkedStatusByUnitId={linkedStatusByUnitId}
        onClose={() => setUnitPickerOpen(false)}
        onConfirm={applySelectedUnits}
      />
    </BottomSheet>
  );
};

export default AssociateStaffModal;
