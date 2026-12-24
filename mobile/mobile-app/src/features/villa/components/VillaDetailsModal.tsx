import React, { useState, useEffect } from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { View, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/common/Button';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Icon } from '@/components/ui/icon';
import { UserCheck, Mail, UserPlus, Check } from 'lucide-react-native';
import { Villa } from '../store/villaSlice';
import useVilla from '../hooks/useVilla';
import { fetchResidentDues, downloadNoDuesCertificate, ResidentDues } from '../services/villaService';
import { fetchUsers, inviteUser, UserData } from '@/src/features/userManagement/services/userService';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';
import { validatePhone } from '@/src/utils/validation';
import { AppLoader } from '@/components/ui/AppLoader';
import { useTheme } from '@/lib/theme';
import { useSelector } from 'react-redux';
import { RootState } from '@/src/store/store';
import { hasPermission } from '@/src/utils/rbac';

interface VillaDetailsModalProps {
  visible: boolean;
  onClose: () => void;
  villa: Villa | null;
  onEdit?: (villa: Villa) => void;
  onDelete?: (villa: Villa) => void;
}

export const VillaDetailsModal: React.FC<VillaDetailsModalProps> = ({
  visible,
  onClose,
  villa,
  onEdit,
  onDelete,
}) => {
  const { colors } = useTheme();
  const { assignResident, setPrimary, updateResidency, unassignResident, actionLoading } = useVilla();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const canManageUnits =
    hasPermission(currentUser, 'villas:update') || hasPermission(currentUser, 'villas:create');

  const [residentToDelete, setResidentToDelete] = useState<{ id: string; nameOrEmail: string } | null>(null);
  // Dues of the resident about to be removed (null while unknown)
  const [dues, setDues] = useState<ResidentDues | null>(null);
  const [duesLoading, setDuesLoading] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [certificateBusy, setCertificateBusy] = useState(false);

  const villaId = villa?._id;
  const removingId = residentToDelete?.id;

  useEffect(() => {
    setDues(null);
    setOverrideReason('');
    setRemoveError(null);
    if (!villaId || !removingId) return;
    let cancelled = false;
    setDuesLoading(true);
    fetchResidentDues(villaId, removingId)
      .then((result) => !cancelled && setDues(result))
      .catch(() => !cancelled && setRemoveError('Could not check pending dues.'))
      .finally(() => !cancelled && setDuesLoading(false));
    return () => {
      cancelled = true;
    };
  }, [villaId, removingId]);

  const handleCertificate = async () => {
    if (!villaId || !removingId) return;
    setCertificateBusy(true);
    setRemoveError(null);
    try {
      await downloadNoDuesCertificate(villaId, removingId);
    } catch (err: any) {
      setRemoveError(err?.message || 'Could not create the certificate.');
    } finally {
      setCertificateBusy(false);
    }
  };

  // Tab State: 1 = Assign Existing, 2 = Invite via Email
  const [activeTab, setActiveTab] = useState<1 | 2>(1);

  // Workspace Users List
  const [workspaceUsers, setWorkspaceUsers] = useState<UserData[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  // Form State: Assign Existing (Tab 1)
  const [selectedUserId, setSelectedUserId] = useState('');
  const [assignResidencyType, setAssignResidencyType] = useState('Tenant');
  const [isPrimaryCheck, setIsPrimaryCheck] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);

  // Form State: Invite via Email (Tab 2)
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteResidencyType, setInviteResidencyType] = useState('Tenant');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  // Inline Residency Type Editor State
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editResidencyTypeVal, setEditResidencyTypeVal] = useState('Tenant');

  // Confirmation Modals State
  const [deleteResidentLoading, setDeleteResidentLoading] = useState(false);
  const [showDeleteUnitConfirm, setShowDeleteUnitConfirm] = useState(false);

  useEffect(() => {
    if (visible) {
      if (canManageUnits) {
        loadWorkspaceUsers();
      }
      setAssignError(null);
      setAssignSuccess(null);
      setInviteError(null);
      setInviteSuccess(null);
      setEditingUserId(null);
    }
  }, [visible, canManageUnits]);

  const loadWorkspaceUsers = async () => {
    setUsersLoading(true);
    try {
      const res = await fetchUsers({ limit: 100 });
      const docs = res?.users || res?.docs || res?.data || (Array.isArray(res) ? res : []);
      setWorkspaceUsers(Array.isArray(docs) ? docs : []);
    } catch (e) {
      console.log('[VillaDetailsModal] Failed to fetch workspace users:', e);
    } finally {
      setUsersLoading(false);
    }
  };

  if (!visible || !villa) return null;

  // Handle Assign Existing
  const handleAssignExisting = async () => {
    if (!selectedUserId) {
      setAssignError('Please select a user from the dropdown.');
      return;
    }
    setAssignError(null);
    setAssignSuccess(null);
    try {
      await assignResident(villa._id, selectedUserId, assignResidencyType, isPrimaryCheck);
      setAssignSuccess('Resident assigned successfully!');
      setSelectedUserId('');
      setIsPrimaryCheck(false);
    } catch (err: any) {
      const errMsg = typeof err === 'string' ? err : (err?.message || 'Failed to assign resident');
      setAssignError(errMsg);
    }
  };

  // Handle Invite via Email
  const handleInviteResident = async () => {
    if (!inviteEmail.trim()) {
      setInviteError('Please enter a valid email address.');
      return;
    }
    if (!invitePhone.trim() || !validatePhone(invitePhone).isValid) {
      setInviteError('Please enter a valid phone number.');
      return;
    }
    setInviteError(null);
    setInviteSuccess(null);

    // Map dropdown residency type values to exact database role names
    const roleMapping: Record<string, string> = {
      'Tenant': 'Resident Tenant',
      'Resident Owner': 'Resident Owner',
      'Family': 'Family Member'
    };
    const resolvedRoleName = roleMapping[inviteResidencyType] || inviteResidencyType;

    try {
      await inviteUser({
        email: inviteEmail.trim(),
        phone: invitePhone.trim(),
        villaId: villa._id,
        residentType: inviteResidencyType,
        roleName: resolvedRoleName,
      });
      setInviteSuccess(`Invitation sent successfully to ${inviteEmail}!`);
      setInviteEmail('');
      setInvitePhone('');
    } catch (err: any) {
      const errMsg = typeof err === 'string' ? err : (err?.message || 'Failed to send resident invitation');
      setInviteError(errMsg);
    }
  };

  // Handle Inline Residency Type Update
  const handleSaveResidencyType = async (userId: string) => {
    try {
      await updateResidency(villa._id, userId, editResidencyTypeVal);
      setEditingUserId(null);
    } catch (err: any) {
      const errMsg = typeof err === 'string' ? err : (err?.message || 'Failed to update residency type');
      setAssignError(errMsg);
    }
  };

  // Handle Toggle Primary Resident
  const handleTogglePrimary = async (userId: string, currentIsPrimary?: boolean) => {
    try {
      await setPrimary(villa._id, currentIsPrimary ? null : userId);
    } catch (err: any) {
      const errMsg = typeof err === 'string' ? err : (err?.message || 'Failed to update primary resident');
      setAssignError(errMsg);
    }
  };

  // Handle Remove Resident
  const handleUnassign = async (userId: string) => {
    try {
      await unassignResident(villa._id, userId);
    } catch (err: any) {
      const errMsg = typeof err === 'string' ? err : (err?.message || 'Failed to remove resident');
      setAssignError(errMsg);
    }
  };

  const areaSqFt = villa.floorAreaSqFt || villa.squareFeetArea;
  const rawBlock = villa.blockOrBuilding?.trim();
  const blockDisplay = rawBlock
    ? rawBlock.toLowerCase().startsWith('block') || rawBlock.toLowerCase().startsWith('tower')
      ? rawBlock
      : `Block ${rawBlock}`
    : 'Main Block';

  // Filter available users not already assigned
  const availableUsers = workspaceUsers.filter((u) => {
    const uid = u._id || u.id;
    return !villa.residents?.some((r: any) => {
      const rid = typeof r.userId === 'object' ? r.userId?._id : r.userId;
      return String(rid) === String(uid);
    });
  });

  const userDropdownOptions = availableUsers.map((u) => ({
    label: `${u.name || u.email} (${u.email})`,
    value: u._id || u.id,
  }));

  return (
    <BottomSheet visible={visible} onClose={onClose} title={`Unit ${villa.unitNumber} Management`}>
      <View className="py-1">
        <View className="gap-4">
          {/* Top Metadata Box */}
          <View className="gap-3 rounded-2xl bg-muted p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-muted-foreground">Status</Text>
              <StatusBadge
                label={villa.status || 'Vacant'}
                variant={
                  villa.status === 'Occupied'
                    ? 'success'
                    : villa.status === 'Under Maintenance'
                    ? 'warning'
                    : 'neutral'
                }
              />
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-muted-foreground">Block / Building</Text>
              <Text className="text-sm font-semibold text-foreground">{blockDisplay}</Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-muted-foreground">Floor Level</Text>
              <Text className="text-sm font-semibold text-foreground">
                {villa.floor !== undefined && villa.floor !== null && String(villa.floor).trim() !== ''
                  ? `Floor ${villa.floor}`
                  : 'Ground Floor'}
              </Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-muted-foreground">Floor Area</Text>
              <Text className="text-sm font-semibold text-foreground">
                {areaSqFt ? `${areaSqFt} sq.ft` : 'N/A'}
              </Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-muted-foreground">Unit Type</Text>
              <Text className="text-sm font-semibold text-foreground">{villa.type || 'Apartment'}</Text>
            </View>
            {villa.primaryResident && (
              <View className="mt-1 flex-row items-center justify-between gap-3 border-t border-border pt-3">
                <Text className="text-xs font-medium text-muted-foreground">Primary Owner</Text>
                <Text className="shrink text-sm font-semibold text-primary-ink" numberOfLines={1}>
                  {villa.primaryResident.name || villa.primaryResident.email || 'Assigned'}
                </Text>
              </View>
            )}
          </View>

          {/* Action Buttons */}
          <View className="flex-row items-center gap-2">
            {onEdit && (
              <ActionButton
                label="Edit Unit"
                intent="primary"
                size="md"
                fill
                onPress={() => {
                  onClose();
                  onEdit(villa);
                }}
              />
            )}
            {onDelete && (
              <ActionButton label="Delete Unit" intent="danger" size="md" fill onPress={() => setShowDeleteUnitConfirm(true)} />
            )}
          </View>

          {/* Resident Directory & Assignment Section */}
          <View className="gap-3 border-t border-border pt-4">
            <Text className="text-lg font-bold tracking-tight text-foreground">
              Assigned Residents ({villa.residents?.length || 0})
            </Text>

            {/* Resident Cards List */}
            {(!villa.residents || villa.residents.length === 0) ? (
              <View className="items-center justify-center rounded-xl bg-muted py-5">
                <Text variant="muted" className="text-xs">No occupants assigned to this unit.</Text>
              </View>
            ) : (
              villa.residents.map((res: any, idx: number) => {
                const rawUserId = typeof res.userId === 'object' && res.userId !== null ? (res.userId._id || res.userId.id) : res.userId;
                const userObj = typeof res.userId === 'object' && res.userId !== null 
                  ? res.userId 
                  : workspaceUsers.find((u) => String(u._id || u.id) === String(rawUserId));

                const resId = rawUserId || `res-${idx}`;
                const resEmail = userObj?.email || (typeof res.userId === 'string' && res.userId.includes('@') ? res.userId : null);
                const isEditing = editingUserId === resId;

                const isPrimary =
                  villa.primaryResidentId &&
                  (String(villa.primaryResidentId) === String(resId) ||
                    String(villa.primaryResidentId?._id) === String(resId));

                return (
                  <View
                    key={resId}
                    className="gap-2 rounded-xl border border-border/60 bg-card p-3"
                  >
                    <View className="flex-row items-center justify-between">
                      <View className="me-2 min-w-0 flex-1 gap-1">
                        <View className="flex-row items-center gap-2 flex-wrap">
                          <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
                            {userObj?.name
                              ? `${userObj.name}${resEmail ? ` (${resEmail})` : ''}`
                              : resEmail || `Resident #${idx + 1}`}
                          </Text>
                          {isPrimary && (
                            <View className="rounded-full bg-primary/10 px-2 py-0.5">
                              <Text className="text-2xs font-bold text-primary-ink">Primary</Text>
                            </View>
                          )}
                        </View>
                        <Text className="text-xs font-medium text-muted-foreground">
                          Type: <Text className="text-foreground">{res.residencyType || 'Tenant'}</Text>
                        </Text>
                      </View>

                      {canManageUnits && (
                        <ActionButton
                          label="Remove"
                          intent="danger"
                          accessibilityLabel="Remove resident"
                          onPress={() =>
                            setResidentToDelete({
                              id: resId,
                              nameOrEmail: resEmail || `Resident #${idx + 1}`,
                            })
                          }
                        />
                      )}
                    </View>

                    {/* Inline Resident Actions (Edit Type / Set Primary), unit managers only */}
                    {canManageUnits && (isEditing ? (
                      <View className="flex-row items-center gap-2 pt-2 border-t border-border">
                        <View className="flex-1">
                          <DropdownSelect
                            options={[
                              { label: 'Tenant', value: 'Tenant' },
                              { label: 'Resident Owner', value: 'Resident Owner' },
                              { label: 'Family Member', value: 'Family' },
                            ]}
                            value={editResidencyTypeVal}
                            onValueChange={setEditResidencyTypeVal}
                          />
                        </View>
                        <ActionButton label="Save" intent="primary" onPress={() => handleSaveResidencyType(resId)} />
                        <ActionButton label="Cancel" intent="neutral" onPress={() => setEditingUserId(null)} />
                      </View>
                    ) : (
                      <View className="flex-row items-center gap-2 pt-2 border-t border-border">
                        <ActionButton
                          label="Edit Type"
                          intent="primary"
                          onPress={() => {
                            setEditingUserId(resId);
                            setEditResidencyTypeVal(res.residencyType || 'Tenant');
                          }}
                        />
                        <ActionButton
                          label={isPrimary ? 'Unset Primary' : 'Set Primary'}
                          intent={isPrimary ? 'neutral' : 'success'}
                          onPress={() => handleTogglePrimary(resId, isPrimary)}
                        />
                      </View>
                    ))}
                  </View>
                );
              })
            )}

            {/* Assignment & Invite Tabs Header (unit managers only) */}
            {canManageUnits && (
            <View className="pt-3 border-t border-border">
              <View className="flex-row items-center p-1 bg-muted rounded-xl mb-3">
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ selected: activeTab === 1 }}
                  onPress={() => setActiveTab(1)}
                  className={`min-h-[2.75rem] flex-1 py-2 items-center rounded-lg flex-row justify-center gap-2 ${
                    activeTab === 1 ? 'bg-card shadow-xs' : ''
                  }`}
                >
                  <Icon as={UserCheck} size={14} className={activeTab === 1 ? 'text-primary' : 'text-muted-foreground'} />
                  <Text className={`text-xs font-bold ${activeTab === 1 ? 'text-foreground' : 'text-muted-foreground'}`}>
                    Assign Existing
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ selected: activeTab === 2 }}
                  onPress={() => setActiveTab(2)}
                  className={`min-h-[2.75rem] flex-1 py-2 items-center rounded-lg flex-row justify-center gap-2 ${
                    activeTab === 2 ? 'bg-card shadow-xs' : ''
                  }`}
                >
                  <Icon as={Mail} size={14} className={activeTab === 2 ? 'text-primary' : 'text-muted-foreground'} />
                  <Text className={`text-xs font-bold ${activeTab === 2 ? 'text-foreground' : 'text-muted-foreground'}`}>
                    Invite Resident
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Tab 1: Assign Existing Workspace User */}
              {activeTab === 1 && (
                <View className="gap-3">
                  {assignError && (
                    <Text accessibilityRole="alert" className="text-xs font-semibold text-danger">{assignError}</Text>
                  )}
                  {assignSuccess && (
                    <Text className="text-xs font-semibold text-success">{assignSuccess}</Text>
                  )}

                  {usersLoading ? (
                    <View className="py-4 items-center justify-center">
                      <AppLoader variant="inline" />
                      <Text variant="muted" className="text-xs mt-1">Loading community members...</Text>
                    </View>
                  ) : (
                    <DropdownSelect
                      label="Select User *"
                      options={
                        userDropdownOptions.length > 0
                          ? userDropdownOptions
                          : [{ label: 'No unassigned members found', value: '' }]
                      }
                      value={selectedUserId}
                      onValueChange={setSelectedUserId}
                    />
                  )}

                  <DropdownSelect
                    label="Residency Type *"
                    options={[
                      { label: 'Tenant', value: 'Tenant' },
                      { label: 'Resident Owner', value: 'Resident Owner' },
                      { label: 'Family Member', value: 'Family' },
                    ]}
                    value={assignResidencyType}
                    onValueChange={setAssignResidencyType}
                  />

                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => setIsPrimaryCheck(!isPrimaryCheck)}
                    className="min-h-touch flex-row items-center gap-2 py-1 active:opacity-75"
                  >
                    <View className={`size-5 rounded border items-center justify-center ${isPrimaryCheck ? 'bg-primary border-primary' : 'border-input bg-card'}`}>
                      {isPrimaryCheck && <Icon as={Check} size={12} className="text-primary-foreground" />}
                    </View>
                    <Text className="text-xs font-semibold text-foreground">Designate as Primary Resident</Text>
                  </TouchableOpacity>

                  <Button
                    variant="default"
                    size="sm"
                    onPress={handleAssignExisting}
                    disabled={actionLoading || !selectedUserId}
                  >
                    {actionLoading ? <ActivityIndicator color={colors.onPrimary} /> : 'Assign Resident to Unit'}
                  </Button>
                </View>
              )}

              {/* Tab 2: Invite Resident via Email */}
              {activeTab === 2 && (
                <View className="gap-3">
                  {inviteError && (
                    <Text accessibilityRole="alert" className="text-xs font-semibold text-danger">{inviteError}</Text>
                  )}
                  {inviteSuccess && (
                    <Text className="text-xs font-semibold text-success">{inviteSuccess}</Text>
                  )}

                  <TextInput
                    label="Email Address *"
                    placeholder="resident@example.com"
                    keyboardType="email-address"
                    value={inviteEmail}
                    onChangeText={setInviteEmail}
                  />

                  <PhoneInput
                    label="Phone Number *"
                    value={invitePhone}
                    onChangeText={setInvitePhone}
                    testID="villa-invite-phone"
                    rightElement={
                      <ContactPickerButton
                        onPick={(c) => {
                          if (c.phone) setInvitePhone(c.phone);
                          if (c.email) setInviteEmail(c.email);
                        }}
                      />
                    }
                  />

                  <DropdownSelect
                    label="Residency Type *"
                    options={[
                      { label: 'Tenant', value: 'Tenant' },
                      { label: 'Resident Owner', value: 'Resident Owner' },
                      { label: 'Family Member', value: 'Family' },
                    ]}
                    value={inviteResidencyType}
                    onValueChange={setInviteResidencyType}
                  />

                  <Button
                    size="sm"
                    onPress={handleInviteResident}
                    disabled={actionLoading || !inviteEmail.trim()}
                  >
                    {actionLoading ? <ActivityIndicator color={colors.onPrimary} /> : <Text className="text-xs font-bold text-primary-foreground">Send Onboarding Invite</Text>}
                  </Button>
                </View>
              )}
            </View>
            )}
          </View>
        </View>
      </View>

      {/* Delete Resident Confirmation Modal */}
      <ConfirmationModal
        visible={!!residentToDelete}
        title="Remove Resident"
        message={`Are you sure you want to remove ${residentToDelete?.nameOrEmail || 'this resident'} from Unit ${villa.unitNumber}? Confirm to proceed.`}
        confirmLabel={dues?.hasDues ? 'Remove anyway' : 'Confirm'}
        cancelLabel="Cancel"
        variant="danger"
        loading={deleteResidentLoading || duesLoading}
        onCancel={() => {
          if (deleteResidentLoading) return;
          setResidentToDelete(null);
        }}
        onConfirm={async () => {
          if (!residentToDelete) return;
          const reason = overrideReason.trim();
          if (dues?.hasDues && !reason) {
            setRemoveError('Enter a reason to remove a resident with pending dues.');
            return;
          }
          setDeleteResidentLoading(true);
          try {
            await unassignResident(
              villa._id,
              residentToDelete.id,
              dues?.hasDues ? { acknowledgeDues: true, reason } : undefined
            );
            setResidentToDelete(null);
          } catch (err: any) {
            const errMsg = typeof err === 'string' ? err : (err?.message || 'Failed to remove resident');
            setAssignError(errMsg);
            setResidentToDelete(null);
          } finally {
            setDeleteResidentLoading(false);
          }
        }}
      >
        {dues?.hasDues ? (
          <View className="mt-4 gap-2">
            <Text className="text-center text-base font-bold text-danger">
              Pending dues: ₹{dues.totalOutstanding.toLocaleString('en-IN')}
            </Text>
            {dues.invoices.map((inv) => (
              <Text key={inv.invoiceId} className="text-center text-xs text-muted-foreground">
                {inv.invoiceNumber}: ₹{inv.outstandingAmount.toLocaleString('en-IN')}
              </Text>
            ))}
            <TextInput
              label="Reason for removing with dues"
              required
              value={overrideReason}
              onChangeText={setOverrideReason}
              maxLength={500}
            />
          </View>
        ) : dues ? (
          <View className="mt-4 gap-2">
            <Text className="text-center text-sm font-bold text-success">No pending dues</Text>
            <Button variant="outline" disabled={certificateBusy} onPress={handleCertificate}>
              <Text className="text-xs font-bold text-foreground">Download no-dues certificate</Text>
            </Button>
          </View>
        ) : null}
        {removeError ? <Text className="mt-2 text-center text-xs text-danger">{removeError}</Text> : null}
      </ConfirmationModal>

      {/* Delete Unit Confirmation Modal */}
      <ConfirmationModal
        visible={showDeleteUnitConfirm}
        title="Delete Unit"
        message={`Are you sure you want to delete Unit ${villa.unitNumber}? This will permanently remove the unit and all associated resident records.`}
        confirmLabel="Confirm Delete"
        cancelLabel="Cancel"
        variant="danger"
        onCancel={() => setShowDeleteUnitConfirm(false)}
        onConfirm={() => {
          setShowDeleteUnitConfirm(false);
          onClose();
          onDelete && onDelete(villa);
        }}
      />
    </BottomSheet>
  );
};

export default VillaDetailsModal;
