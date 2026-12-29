import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { TextInput } from '@/components/forms/TextInput';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { AlertTriangle } from 'lucide-react-native';
import { StaffMember, CreateStaffPayload, UpdateStaffPayload, StaffDepartment, StaffStatus, StaffPhotoFile, staffService } from '../services/staffService';
import { DEPARTMENTS, STAFF_STATUSES } from '../hooks/useStaffManagement';
import { fetchRoles, RoleData } from '../../roleBuilder/services/roleService';
import { StaffPhotoPicker } from './StaffPhotoPicker';
import { useFormErrorFocus } from '@/src/hooks/useFormErrorFocus';
import { formatAadhaarInput, isValidAadhaar, normalizeAadhaar } from '@/src/utils/aadhaar';

interface StaffFormModalProps {
  visible: boolean;
  member: StaffMember | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: CreateStaffPayload | UpdateStaffPayload) => Promise<any>;
  onSaved?: () => void;
}

export const StaffFormModal: React.FC<StaffFormModalProps> = ({
  visible,
  member,
  isSubmitting,
  onClose,
  onSubmit,
  onSaved,
}) => {
  const isEditing = Boolean(member?._id);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState<StaffDepartment>('Electrical');
  const [customDepartment, setCustomDepartment] = useState('');
  const [roleId, setRoleId] = useState('');
  const [photo, setPhoto] = useState<StaffPhotoFile | null>(null);
  const [aadhaarPhoto, setAadhaarPhoto] = useState<StaffPhotoFile | null>(null);
  const [roleOptions, setRoleOptions] = useState<{ label: string; value: string }[]>([]);
  const [status, setStatus] = useState<StaffStatus>('Active');
  const [designation, setDesignation] = useState('');
  const [staffCode, setStaffCode] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');

  // Form error state
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const { setFieldRef, setInputRef, focusFirstError } = useFormErrorFocus();

  useEffect(() => {
    if (visible) {
      if (member) {
        setName(member.name || '');
        setPhone(member.phone || '');
        setEmail(member.email || '');
        setDepartment(member.department || 'Electrical');
        setCustomDepartment(member.department === 'Others' ? (member.departmentOther || member.designation || '') : '');
        setPhoto(null);
        setRoleId(typeof member.roleId === 'object' ? member.roleId?._id || '' : member.roleId || '');
        setStatus(member.status || 'Active');
        setDesignation(member.designation || '');
        setStaffCode(member.staffCode || '');
        setAadhaarNumber(formatAadhaarInput(member.aadhaarNumber || member.authorId || ''));
      } else {
        setName('');
        setPhone('');
        setEmail('');
        setDepartment('Electrical');
        setCustomDepartment('');
        setPhoto(null);
        setRoleId('');
        setStatus('Active');
        setDesignation('');
        setStaffCode('');
        setAadhaarNumber('');
      }
      setErrors({});
      setServerError(null);
    }
  }, [visible, member]);

  useEffect(() => {
    if (!visible) return;
    let mounted = true;
    fetchRoles({ page: 1, limit: 100 })
      .then((response: any) => {
        const roles = (response?.data?.data || response?.data || response || []) as RoleData[];
        const staffRoles = roles.filter((role) =>
          ['COMMUNITY_STAFF', 'UNIT_STAFF', 'STAFF'].includes(role.roleScope || '')
        );
        if (mounted) setRoleOptions(staffRoles.map((role) => ({ label: role.name, value: role._id || role.id || '' })).filter((role) => role.value));
      })
      .catch(() => { if (mounted) setRoleOptions([]); });
    return () => { mounted = false; };
  }, [visible]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) {
      newErrors.name = 'Staff name is required';
    }
    if (phone.trim() && !/^\+[1-9]\d{6,14}$/.test(phone.replace(/[\s()-]/g, ''))) {
      newErrors.phone = 'Include a valid country code, e.g. +919876543210';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = 'Please enter a valid email format';
    }
    if (department === 'Others' && !customDepartment.trim()) {
      newErrors.customDepartment = 'Please specify the department name';
    }
    if (!isEditing && !aadhaarNumber.trim()) {
      newErrors.aadhaarNumber = 'Aadhaar number is required';
    } else if (aadhaarNumber.trim() && !isValidAadhaar(aadhaarNumber)) {
      newErrors.aadhaarNumber = 'Aadhaar number must contain exactly 12 digits';
    }
    if (!roleId && !isEditing) newErrors.roleId = 'Please select a staff role';

    setErrors(newErrors);
    const hasErrors = Object.keys(newErrors).length > 0;
    if (hasErrors) {
      focusFirstError(newErrors, [
        'name',
        'phone',
        'email',
        'aadhaarNumber',
        'department',
        'customDepartment',
        'roleId',
      ]);
    }
    return !hasErrors;
  };

  const handleSave = async () => {
    if (isSubmitting) return;
    if (!validate()) return;

    try {
      setServerError(null);
      const cleanPhone = phone.replace(/[\s()-]/g, '');
      const payload = {
        name: name.trim(),
        phone: cleanPhone || undefined,
        email: email.trim() || undefined,
        department,
        departmentOther: department === 'Others' ? customDepartment.trim() : '',
        roleId: roleId || undefined,
        status,
        designation: designation.trim() || undefined,
        staffCode: staffCode.trim() || undefined,
        aadhaarNumber: aadhaarNumber.trim() ? normalizeAadhaar(aadhaarNumber) : undefined,
      };

      const saved = await onSubmit(payload);
      const targetId = saved?._id || member?._id;
      if (photo && targetId) await staffService.uploadStaffPhoto(targetId, photo);
      if (aadhaarPhoto && targetId) await staffService.uploadStaffAadhaarPhoto(targetId, aadhaarPhoto);
      onSaved?.();
      onClose();
    } catch (err: any) {
      setServerError(err?.message || 'Failed to save staff member');
    }
  };

  const deptOptions = DEPARTMENTS.map((d) => ({ label: d, value: d }));
  const statusOptions = STAFF_STATUSES.map((s) => ({ label: s, value: s }));

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={isEditing ? `Edit ${member?.name}` : 'Add Staff Member'}
    >
      <View className="px-4 py-2" style={{ paddingBottom: 40 }}>
        <ResponsiveContainer size="form" noGutter>
        {serverError ? (
          <View
            accessibilityRole="alert"
            className="mb-4 flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
          >
            <Icon as={AlertTriangle} size={16} className="text-danger" />
            <Text className="flex-1 text-xs font-medium text-foreground">{serverError}</Text>
          </View>
        ) : null}

        <View className="gap-4">
          <StaffPhotoPicker
            photo={photo}
            existingUrl={member?.photoUrl}
            onChange={setPhoto}
            disabled={isSubmitting}
          />
          <View ref={setFieldRef('name')} collapsable={false}>
            <TextInput
              ref={setInputRef('name')}
              label="Full Name"
              placeholder="e.g. Ahmed Al-Mansoor"
              value={name}
              onChangeText={(text) => {
                setName(text);
                if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
              }}
              error={errors.name}
              required
              editable={!isSubmitting}
            />
          </View>

          <View ref={setFieldRef('phone')} collapsable={false}>
            <PhoneInput
              label="Phone Number (Optional)"
              defaultCountry="IN"
              placeholder="Enter phone number"
              value={phone}
              onChangeText={(text) => {
                setPhone(text);
                if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
              }}
              error={errors.phone}
              showCount={false}
              editable={!isSubmitting}
            />
          </View>

          <View ref={setFieldRef('email')} collapsable={false}>
            <TextInput
              ref={setInputRef('email')}
              label="Email Address (Optional)"
              placeholder="e.g. staff@community.com"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              error={errors.email}
              editable={!isSubmitting}
            />
          </View>

          <View ref={setFieldRef('aadhaarNumber')} collapsable={false}>
            <TextInput
              ref={setInputRef('aadhaarNumber')}
              label="Aadhaar Number"
              placeholder="1234 5678 9012"
              value={aadhaarNumber}
              onChangeText={(text) => {
                setAadhaarNumber(formatAadhaarInput(text));
                if (errors.aadhaarNumber) setErrors((prev) => ({ ...prev, aadhaarNumber: '' }));
              }}
              keyboardType="number-pad"
              maxLength={14}
              error={errors.aadhaarNumber}
              required={!isEditing}
              editable={!isSubmitting}
              inputClassName="font-mono text-sm"
            />
          </View>
          <StaffPhotoPicker
            label="Aadhaar Card Photo (Optional)"
            photo={aadhaarPhoto}
            existingUrl={member?.aadhaarPhotoUrl}
            onChange={(file) => {
              const removesSaved = !file && !aadhaarPhoto && member?._id && member?.hasAadhaarPhoto;
              setAadhaarPhoto(file);
              if (!removesSaved) return;
              staffService
                .removeStaffAadhaarPhoto(member._id)
                .then(() => onSaved?.())
                .catch(() => setErrors((prev) => ({ ...prev, aadhaarNumber: 'Could not remove the Aadhaar photo. Please try again.' })));
            }}
            disabled={isSubmitting}
          />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TextInput
                label="Designation (Optional)"
                placeholder="e.g. Lead Electrician"
                value={designation}
                onChangeText={setDesignation}
                editable={!isSubmitting}
              />
            </View>
            <View className="flex-1">
              <TextInput
                label="Staff Code (Optional)"
                placeholder="e.g. STF-01"
                value={staffCode}
                onChangeText={setStaffCode}
                editable={!isSubmitting}
              />
            </View>
          </View>

          <View ref={setFieldRef('department')} collapsable={false}>
            <DropdownSelect
              label="Department"
              required
              options={deptOptions}
              value={department}
              onValueChange={(val) => {
                setDepartment(val as StaffDepartment);
                if (val !== 'Others') {
                  setCustomDepartment('');
                  if (errors.customDepartment) {
                    setErrors((prev) => ({ ...prev, customDepartment: '' }));
                  }
                }
              }}
            />
          </View>

          {department === 'Others' ? (
            <View ref={setFieldRef('customDepartment')} collapsable={false}>
              <TextInput
                ref={setInputRef('customDepartment')}
                label="Specify Department Name"
                placeholder="e.g. Landscape / Pool Maintenance / HVAC"
                value={customDepartment}
                onChangeText={(text) => {
                  setCustomDepartment(text);
                  if (errors.customDepartment) setErrors((prev) => ({ ...prev, customDepartment: '' }));
                }}
                error={errors.customDepartment}
                required
                editable={!isSubmitting}
              />
            </View>
          ) : null}

          <View ref={setFieldRef('roleId')} collapsable={false}>
            <DropdownSelect
              label="Role"
              required
              options={roleOptions}
              value={roleId}
              placeholder="Choose a role from Role Builder"
              error={errors.roleId}
              onValueChange={(value) => {
                setRoleId(value);
                if (errors.roleId) setErrors((prev) => ({ ...prev, roleId: '' }));
              }}
            />
          </View>
          {isEditing ? (
            <DropdownSelect
              label="Account Status"
              required
              options={statusOptions}
              value={status}
              onValueChange={(val) => setStatus(val as StaffStatus)}
            />
          ) : null}

          <View className="mt-4 flex-row gap-3">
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
              onPress={handleSave}
              disabled={isSubmitting}
              accessibilityLabel={isEditing ? 'Save Staff Changes' : 'Create Staff Member'}
            >
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Staff'}
            </Button>
          </View>
        </View>
        </ResponsiveContainer>
      </View>
    </BottomSheet>
  );
};

export default StaffFormModal;
