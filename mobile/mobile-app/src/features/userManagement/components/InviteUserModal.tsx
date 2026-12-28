import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Clipboard,
} from 'react-native';
import { X, Mail, CheckCircle2, Copy, Check, Send, AlertTriangle, User } from 'lucide-react-native';
import { TextInput } from '@/components/forms/TextInput';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Button } from '@/components/common/Button';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import apiClient from '../../../services/apiClient';
import { InviteUserData } from '../services/userService';
import { useTranslation } from '@/src/utils/i18n';
import { StaffInviteDetailsSection } from '@/src/features/staff/components/StaffInviteDetailsSection';
import { staffService, type StaffPhotoFile } from '@/src/features/staff/services/staffService';
import { BottomSheet } from '@/components/ui/BottomSheet';
import {
  validateEmail,
  validatePhone,
  validateRequired,
  parseBackendError,
  ValidationStatus,
} from '@/src/utils/validation';
import { isValidAadhaar, normalizeAadhaar } from '@/src/utils/aadhaar';
import { AppLoader } from '@/components/ui/AppLoader';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useAuth } from '@/src/features/auth/hooks/useAuth';

interface InviteUserModalProps {
  visible: boolean;
  onClose: () => void;
  onSendInvite: (inviteData: InviteUserData) => Promise<any>;
}

export const InviteUserModal: React.FC<InviteUserModalProps> = ({
  visible,
  onClose,
  onSendInvite,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const userRoleStr = String(
    (user?.role as any)?.name ||
    (user?.role as any)?.roleName ||
    user?.role ||
    (Array.isArray(user?.roles) ? (user.roles[0] as any)?.name || user.roles[0] : '') ||
    ''
  ).toLowerCase().trim();

  const canInviteUsers = Boolean(
    user?.isPlatform ||
    user?.permissions?.includes('*') ||
    user?.permissions?.includes('users:create') ||
    user?.permissions?.includes('user:invite') ||
    ['admin', 'community admin', 'super admin', 'platform super admin'].includes(userRoleStr)
  );
  // Form values
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedRoleName, setSelectedRoleName] = useState('');
  const [selectedVillaId, setSelectedVillaId] = useState('');
  const [department, setDepartment] = useState('Others');
  const [departmentOther, setDepartmentOther] = useState('');
  const [departmentOtherError, setDepartmentOtherError] = useState<string | undefined>(undefined);
  const [designation, setDesignation] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [aadhaarError, setAadhaarError] = useState<string | undefined>(undefined);
  const [staffPhoto, setStaffPhoto] = useState<StaffPhotoFile | null>(null);
  const [photoUploadFailed, setPhotoUploadFailed] = useState(false);
  const [staffCode, setStaffCode] = useState('');

  const isStaffRole = (roleName: string) => {
    if (!roleName) return false;
    const lower = roleName.toLowerCase();
    return (
      lower.includes('staff') ||
      lower.includes('vendor') ||
      lower.includes('technician') ||
      lower.includes('maintenance') ||
      lower.includes('maid') ||
      lower.includes('driver') ||
      lower.includes('cook') ||
      lower.includes('gardener') ||
      lower.includes('electrician') ||
      lower.includes('plumber') ||
      lower.includes('carpenter') ||
      lower.includes('cleaner') ||
      lower.includes('housekeeping')
    );
  };

  // Dropdown data
  const [roles, setRoles] = useState<any[]>([]);
  const [villas, setVillas] = useState<any[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);
  const [loadingVillas, setLoadingVillas] = useState(false);

  // Email Validation & Checking State
  const [emailStatus, setEmailStatus] = useState<ValidationStatus>('idle');
  const [emailMessage, setEmailMessage] = useState<string | undefined>(undefined);
  const [isEmailChecking, setIsEmailChecking] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [phoneStatus, setPhoneStatus] = useState<ValidationStatus>('idle');
  const [phoneMessage, setPhoneMessage] = useState<string | undefined>(undefined);
  const [isPhoneChecking, setIsPhoneChecking] = useState(false);

  // Field errors
  const [roleError, setRoleError] = useState<string | undefined>(undefined);
  const [villaError, setVillaError] = useState<string | undefined>(undefined);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Submission & Post-submit success state
  const [submitting, setSubmitting] = useState(false);
  const [successData, setSuccessResults] = useState<{
    email: string;
    roleName: string;
    inviteLink?: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Debounce ref for async email availability check
  const emailCheckTimerRef = useRef<any>(null);
  const emailSeqRef = useRef<number>(0);
  const phoneCheckTimerRef = useRef<any>(null);
  const phoneSeqRef = useRef<number>(0);

  // Load roles & villas on open
  useEffect(() => {
    if (visible) {
      resetForm();
      if (!canInviteUsers) {
        setRoles([]);
        setVillas([]);
        setSubmitError('You do not have permission to invite users.');
        return;
      }
      setLoadingRoles(true);
      apiClient
        .get('/users/assignable-roles')
        .then((res: any) => {
          const fetched = res.data?.data || res.data || [];
          setRoles(Array.isArray(fetched) ? fetched : []);
        })
        .catch((err: any) => {
          setRoles([]);
          setSubmitError(err?.response?.status === 403 ? 'You do not have permission to invite users.' : 'Unable to load assignable roles. Please try again.');
        })
        .finally(() => setLoadingRoles(false));

      setLoadingVillas(true);
      apiClient
        .get('/villas?limit=1000')
        .then((res: any) => {
          const fetched = res.data?.data || res.data || [];
          setVillas(Array.isArray(fetched) ? fetched : []);
        })
        .catch((err) => console.error('Failed to fetch villas:', err))
        .finally(() => setLoadingVillas(false));
    }
  }, [visible, canInviteUsers]);

  const resetForm = () => {
    setName('');
    setEmail('');
    setPhone('');
    setSelectedRoleName('');
    setSelectedVillaId('');
    setDepartment('Others');
    setDepartmentOther('');
    setDepartmentOtherError(undefined);
    setDesignation('');
    setAadhaarNumber('');
    setAadhaarError(undefined);
    setStaffCode('');
    setEmailStatus('idle');
    setEmailMessage(undefined);
    setIsEmailChecking(false);
    setEmailTouched(false);
    setPhoneStatus('idle');
    setPhoneMessage(undefined);
    setIsPhoneChecking(false);
    setRoleError(undefined);
    setVillaError(undefined);
    setSubmitError(null);
    setSuccessResults(null);
    setCopiedLink(false);
    setStaffPhoto(null);
    setPhotoUploadFailed(false);
    if (emailCheckTimerRef.current) clearTimeout(emailCheckTimerRef.current);
    if (phoneCheckTimerRef.current) clearTimeout(phoneCheckTimerRef.current);
  };

  const selectedRoleObj = roles.find((r) => r.name === selectedRoleName);
  const isTenantRole = selectedRoleObj ? !!selectedRoleObj.isTenantRole : false;
  // Community Staff (Global Staff) work community-wide, so they are never tied to a unit at invite time.
  const isCommunityStaffRole = selectedRoleObj?.roleScope === 'COMMUNITY_STAFF';
  const isStaff =
    isStaffRole(selectedRoleName) || selectedRoleObj?.roleScope === 'STAFF' || isCommunityStaffRole;
  const isAdminRole =
    !isStaff && (selectedRoleObj?.roleScope === 'GLOBAL' || /admin/i.test(selectedRoleName || ''));
  const emailRequired = isAdminRole || (!isStaff && !phone.trim());
  const phoneRequired = !isStaff && !isAdminRole && !email.trim();

  // Real-time email validation and debounced backend verification
  const handleEmailChange = (text: string) => {
    const trimmed = text.trim();
    setEmail(trimmed);
    setSubmitError(null);

    if (emailCheckTimerRef.current) {
      clearTimeout(emailCheckTimerRef.current);
    }

    const currentSeq = ++emailSeqRef.current;

    if (!trimmed) {
      setEmailStatus('idle');
      setEmailMessage(undefined);
      setIsEmailChecking(false);
      return;
    }

    // Step 1: Format validation
    const formatRes = validateEmail(trimmed);

    if (!formatRes.isValid) {
      setEmailStatus(formatRes.status);
      setEmailMessage(formatRes.message);
      setIsEmailChecking(false);
      return;
    }

    // Step 2: Format is strictly valid; now perform debounced async verification
    setIsEmailChecking(true);
    setEmailStatus('validating');
    setEmailMessage('Checking email availability...');

    emailCheckTimerRef.current = setTimeout(async () => {
      try {
        // Query backend to check if user already exists in current organization
        const orgUsersRes: any = await apiClient
          .get(`/users?search=${encodeURIComponent(trimmed)}&limit=5`)
          .catch(() => null);

        if (currentSeq !== emailSeqRef.current) return;

        const usersList = orgUsersRes?.data?.data || orgUsersRes?.data || [];
        const existingInOrg = Array.isArray(usersList)
          ? usersList.find((u: any) => u.email?.toLowerCase() === trimmed.toLowerCase())
          : null;

        if (existingInOrg) {
          if (existingInOrg.status === 'Active') {
            setEmailStatus('invalid');
            setEmailMessage('This user is already an active member of this community.');
            setIsEmailChecking(false);
            return;
          }
          if (existingInOrg.status === 'Pending' || existingInOrg.status === 'Pending Verification') {
            setEmailStatus('valid');
            setEmailMessage('User has a pending invite. Submitting will refresh and resend.');
            setIsEmailChecking(false);
            return;
          }
          if (existingInOrg.status === 'Rejected') {
            setEmailStatus('valid');
            setEmailMessage('User previously declined. Submitting will send a fresh invitation.');
            setIsEmailChecking(false);
            return;
          }
        }

        // Check global account status
        const accountStatusRes: any = await apiClient
          .get(`/auth/check-account-status?email=${encodeURIComponent(trimmed)}`)
          .catch(() => null);

        if (currentSeq !== emailSeqRef.current) return;

        const accountData = accountStatusRes?.data?.data || accountStatusRes?.data;
        if (accountData?.exists) {
          setEmailStatus('valid');
          setEmailMessage('Existing user found. Sending invitation will add them to this community.');
        } else {
          setEmailStatus('valid');
          setEmailMessage('Email is available.');
        }
      } catch (err) {
        if (currentSeq !== emailSeqRef.current) return;
        setEmailStatus('valid');
        setEmailMessage('Email format is valid.');
      } finally {
        if (currentSeq === emailSeqRef.current) {
          setIsEmailChecking(false);
        }
      }
    }, 450);
  };

  const handlePhoneChange = (fullPhone: string) => {
    setPhone(fullPhone);
    setSubmitError(null);
    if (phoneCheckTimerRef.current) clearTimeout(phoneCheckTimerRef.current);
    const currentSeq = ++phoneSeqRef.current;
    const validation = validatePhone(fullPhone);
    if (!fullPhone || !validation.isValid) {
      setPhoneStatus(validation.status);
      setPhoneMessage(fullPhone ? validation.message : undefined);
      setIsPhoneChecking(false);
      return;
    }
    setPhoneStatus('validating');
    setPhoneMessage('Checking phone number availability...');
    setIsPhoneChecking(true);
    phoneCheckTimerRef.current = setTimeout(async () => {
      try {
        const response: any = await apiClient.get(`/auth/check-account-status?identifier=${encodeURIComponent(fullPhone)}`);
        if (currentSeq !== phoneSeqRef.current) return;
        const account = response.data?.data || response.data;
        if (account?.exists) {
          setPhoneStatus('invalid');
          setPhoneMessage('This phone number is already registered. Please use another phone number.');
        } else {
          setPhoneStatus('valid');
          setPhoneMessage('Phone number is available.');
        }
      } catch {
        if (currentSeq !== phoneSeqRef.current) return;
        setPhoneStatus('valid');
        setPhoneMessage('Phone number format is valid.');
      } finally {
        if (currentSeq === phoneSeqRef.current) setIsPhoneChecking(false);
      }
    }, 450);
  };
  const handleEmailBlur = () => {
    setEmailTouched(true);
    if (!email.trim()) {
      if (isAdminRole) {
        setEmailStatus('invalid');
        setEmailMessage('Email address is required for Community Admin.');
      } else {
        setEmailStatus('idle');
        setEmailMessage(undefined);
      }
    } else {
      const formatRes = validateEmail(email);
      if (!formatRes.isValid) {
        setEmailStatus(formatRes.status);
        setEmailMessage(formatRes.message);
      }
    }
  };

  const handleRoleChange = (val: string) => {
    setSelectedRoleName(val);
    setRoleError(undefined);
  };

  const handleVillaChange = (val: string) => {
    setSelectedVillaId(val);
    setVillaError(undefined);
  };

  const handleSubmit = async () => {
    setEmailTouched(true);
    setSubmitError(null);

    // Validate role first so contact rules reflect the selected role
    if (!selectedRoleName) {
      setRoleError('Please select a user role.');
      return;
    }

    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    // Validate email format if provided
    if (trimmedEmail) {
      const emailRes = validateEmail(trimmedEmail);
      if (!emailRes.isValid) {
        setEmailStatus(emailRes.status);
        setEmailMessage(emailRes.message);
        return;
      }
    }

    // Validate phone format if provided
    if (trimmedPhone) {
      const phoneRes = validatePhone(trimmedPhone);
      if (!phoneRes.isValid || phoneStatus === 'invalid' || isPhoneChecking) {
        setPhoneStatus('invalid');
        setPhoneMessage(phoneStatus === 'invalid' ? phoneMessage : phoneRes.message);
        return;
      }
    }

    // Role-aware contact requirements:
    // - Community Admin: Email required, Phone optional
    // - Resident / Guard: Email OR Phone (at least one required)
    // - Staff: Name + 12-digit Aadhaar required; Email & Phone optional
    if (isAdminRole) {
      if (!trimmedEmail) {
        setEmailStatus('invalid');
        setEmailMessage('Email address is required for Community Admin.');
        return;
      }
    } else if (!isStaff) {
      if (!trimmedEmail && !trimmedPhone) {
        const msg = t('email_or_phone_required', 'Please provide at least an email address or a phone number.');
        setSubmitError(msg);
        setEmailStatus('invalid');
        setEmailMessage('Email or phone is required.');
        return;
      }
    }

    // "Others" needs the trade typed in, otherwise nobody can tell what this staff member does
    if (isStaff && department === 'Others' && !departmentOther.trim()) {
      setDepartmentOtherError(t('department_other_required', 'Please type the department / trade'));
      return;
    }

    // Name and 12-digit Aadhaar Number are required for Staff invitations
    if (isStaff) {
      if (!name.trim()) {
        setSubmitError(t('name_required_for_staff', 'Full name is required for staff members.'));
        return;
      }
      if (!aadhaarNumber.trim()) {
        setAadhaarError(t('aadhaar_required', 'Aadhaar number is required'));
        return;
      }
      if (!isValidAadhaar(aadhaarNumber)) {
        setAadhaarError(t('aadhaar_invalid', 'Aadhaar number must contain exactly 12 digits'));
        return;
      }
    }

    // Validate villa (mandatory for tenant resident roles, optional for staff)
    if (isTenantRole && !isStaff && !selectedVillaId) {
      setVillaError(t('select_villa_error', 'Please choose a villa or unit'));
      return;
    }

    setSubmitting(true);

    try {
      let residentType = 'None';
      if (isStaff) {
        residentType = selectedVillaId && !isCommunityStaffRole ? 'Household Staff' : 'Community Staff';
      } else if (isTenantRole && selectedRoleName) {
        const lower = selectedRoleName.toLowerCase();
        if (lower.includes('owner')) residentType = 'Owner';
        else if (lower.includes('tenant')) residentType = 'Tenant';
        else if (lower.includes('family')) residentType = 'Family';
        else residentType = 'Guest';
      }

      const invitePayload: any = {
        name: name.trim() || undefined,
        email: trimmedEmail || undefined,
        phone: trimmedPhone || undefined,
        roleName: selectedRoleName || null,
        villaId: (!isCommunityStaffRole && selectedVillaId) || null,
        residentType,
      };

      if (isStaff) {
        invitePayload.staffData = {
          isStaff: true,
          department,
          // Typed trade, only meaningful (and only sent) for the "Others" department
          departmentOther: department === 'Others' ? departmentOther.trim() : '',
          designation: designation.trim() || selectedRoleName,
          staffCode: staffCode.trim() || undefined,
          aadhaarNumber: normalizeAadhaar(aadhaarNumber),
        };
      }

      const res = await onSendInvite(invitePayload);

      // The optional photo is attached after the invite created the staff profile. A photo problem must
      // never undo a successful invitation, so it only produces a gentle note on the success screen.
      let photoFailed = false;
      const newUserId = res?.id || res?.data?.id || res?.user?._id || res?.data?.user?._id;
      if (isStaff && staffPhoto) {
        try {
          if (!newUserId) throw new Error('missing user id');
          await staffService.uploadStaffPhotoForUser(String(newUserId), staffPhoto);
        } catch {
          photoFailed = true;
        }
      }
      setPhotoUploadFailed(photoFailed);

      // Show persistent success confirmation inside modal
      setSuccessResults({
        email: trimmedEmail || trimmedPhone || name.trim(),
        roleName: selectedRoleName,
        inviteLink: res?.inviteLink || res?.data?.inviteLink,
      });
    } catch (err: any) {
      const parsed = parseBackendError(err, 'Failed to send invitation. Please try again.');
      if (parsed.field === 'phone' || /phone/i.test(parsed.userMessage || '')) {
        setPhoneMessage(parsed.userMessage);
        setPhoneStatus('invalid');
      } else if (parsed.isDuplicate || parsed.field === 'email') {
        setEmailStatus('invalid');
        setEmailMessage(parsed.userMessage);
      } else {
        setSubmitError(parsed.userMessage);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLink = () => {
    if (successData?.inviteLink) {
      Clipboard.setString(successData.inviteLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  // Role Builder scope is authoritative. Legacy roles fall back only when no scope was stored.
  const getRoleScopeLabel = (r: any): string => {
    switch (r?.roleScope) {
      case 'GLOBAL': return t('global_scope_short', '(Global Scope)');
      case 'COMMUNITY_STAFF': return t('community_staff_scope_short', '(Community Staff · Global)');
      case 'STAFF': return t('unit_staff_scope_short', '(Unit Staff · Internal)');
      case 'UNIT': return t('unit_scope_short', '(Unit Scope · Residential)');
      default:
        if (isStaffRole(r?.name)) return t('unit_staff_scope_short', '(Unit Staff · Internal)');
        return r?.isTenantRole
          ? t('unit_scope_short', '(Unit Scope · Residential)')
          : t('global_scope_short', '(Global Scope)');
    }
  };

  const roleOptions = roles.map((r) => ({
    label: `${r.name} ${getRoleScopeLabel(r)}`,
    value: r.name,
  }));

  const villaOptions = [
    ...(isStaff ? [{ label: 'None: works community-wide', value: '' }] : []),
    ...villas.map((v) => ({
      label: `Unit ${v.unitNumber || v.villaNumber} ${
        v.blockOrBuilding ? `(${v.blockOrBuilding})` : ''
      }`,
      value: v._id || v.id,
    })),
  ];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('invite_user', 'Invite Community User')}
    >
              {/* SUCCESS VIEW */}
              {successData ? (
                <View className="gap-4 py-2">
                  <View className="items-center justify-center rounded-2xl border border-success/20 bg-success-soft p-5">
                    <View className="mb-3 h-14 w-14 items-center justify-center rounded-full bg-card">
                      <Icon as={CheckCircle2} size={28} className="text-success" />
                    </View>
                    <Text className="text-center text-lg font-bold tracking-tight text-foreground">
                      {t('invitation_sent_success', 'Invitation Sent Successfully!')}
                    </Text>
                    <Text className="mt-1 text-center text-xs font-medium text-muted-foreground">
                      {t('invitation_dispatched_to', 'An invitation was dispatched to')}{' '}
                      <Text className="text-xs font-semibold text-foreground">{successData.email}</Text> {t('for_role', 'for the role')}{' '}
                      <Text className="text-xs font-semibold text-foreground">{successData.roleName}</Text>.
                    </Text>

                    {photoUploadFailed ? (
                      <Text className="mt-2 text-center text-2xs font-medium text-warning">
                        {t(
                          'staff_photo_upload_failed',
                          'The invitation was sent, but the photo could not be uploaded. You can add it later from the staff profile.'
                        )}
                      </Text>
                    ) : null}

                    {Boolean(successData.inviteLink) && (
                      <View className="mt-4 w-full border-t border-success/20 pt-3">
                        <Text className="mb-2 text-start text-2xs font-semibold text-muted-foreground">
                          {t('invitation_link', 'Invitation Link:')}
                        </Text>
                        <View className="flex-row items-center gap-2 rounded-xl bg-card py-2 pe-2 ps-3">
                          <Text
                            numberOfLines={1}
                            ellipsizeMode="middle"
                            className="min-w-0 flex-1 font-mono text-xs text-foreground"
                          >
                            {successData.inviteLink}
                          </Text>
                          <Pressable
                            onPress={handleCopyLink}
                            hitSlop={6}
                            className="min-h-9 flex-row items-center gap-2 rounded-full bg-primary/10 px-4 active:opacity-80"
                            accessibilityRole="button"
                            accessibilityLabel="Copy invitation link"
                          >
                            {copiedLink ? (
                              <>
                                <Icon as={Check} size={14} className="text-primary-ink" />
                                <Text className="text-2xs font-bold text-primary-ink">{t('copied', 'Copied')}</Text>
                              </>
                            ) : (
                              <>
                                <Icon as={Copy} size={14} className="text-primary-ink" />
                                <Text className="text-2xs font-bold text-primary-ink">{t('copy_link', 'Copy')}</Text>
                              </>
                            )}
                          </Pressable>
                        </View>
                      </View>
                    )}
                  </View>

                  {/* Actions after success */}
                  <View className="flex-row items-center gap-3 pt-2">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onPress={resetForm}
                    >
                      {t('invite_another', 'Invite Another')}
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      onPress={onClose}
                    >
                      {t('done', 'Done')}
                    </Button>
                  </View>
                </View>
              ) : (
                /* INVITATION FORM VIEW */
                <View className="gap-4">
                  {/* General Submit Error Banner */}
                  {submitError ? (
                    <View
                      accessibilityRole="alert"
                      className="flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
                    >
                      <Icon as={AlertTriangle} size={16} className="shrink-0 text-danger" />
                      <Text className="flex-1 text-start text-xs font-semibold text-danger">
                        {submitError}
                      </Text>
                    </View>
                  ) : null}

                  {/* Full Name Field */}
                  <View>
                    <TextInput
                      label={t('full_name', 'Full Name')}
                      required={isStaff}
                      placeholder={
                        isStaff
                          ? t('full_name_staff_placeholder', 'Enter full name')
                          : t('full_name_placeholder', 'Enter full name (optional)')
                      }
                      value={name}
                      onChangeText={(val) => {
                        setName(val);
                        if (submitError) setSubmitError(null);
                      }}
                      autoCapitalize="words"
                      autoCorrect={false}
                      clearable
                      leftIcon={User}
                    />
                  </View>

                  {/* Email Field with Real-time & Async Validation */}
                  <View>
                    <TextInput
                      label={t('email_address', 'Email Address')}
                      required={emailRequired}
                      placeholder="resident@community.com"
                      value={email}
                      onChangeText={handleEmailChange}
                      onBlur={handleEmailBlur}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      status={emailStatus}
                      isValidating={isEmailChecking}
                      isValid={emailStatus === 'valid' && !isEmailChecking}
                      clearable
                      leftIcon={Mail}
                      error={emailStatus === 'invalid' ? emailMessage : undefined}
                      helperText={
                        emailStatus === 'incomplete'
                          ? emailMessage
                          : emailStatus === 'valid'
                          ? emailMessage
                          : undefined
                      }
                      successMessage={emailStatus === 'valid' ? emailMessage : undefined}
                    />
                  </View>

                  <View>
                    <PhoneInput
                      label={t('phone_number', 'Phone Number')}
                      required={phoneRequired}
                      value={phone}
                      onChangeText={handlePhoneChange}
                      placeholder={t('phone_number_placeholder', 'Enter your phone number')}
                      showCount={false}
                      error={phoneStatus === 'invalid' ? phoneMessage : undefined}
                      helperText={phoneStatus === 'valid' || phoneStatus === 'validating' ? phoneMessage : undefined}
                    />
                  </View>

                  {/* Role Select */}
                  <View>
                    {loadingRoles ? (
                      <View className="py-3 items-center justify-center">
                        <AppLoader variant="inline" />
                        <Text className="mt-1 text-xs font-medium text-muted-foreground">{t('loading', 'Loading roles...')}</Text>
                      </View>
                    ) : (
                      <DropdownSelect
                        label={t('select_role', 'Select Role')}
                        required
                        options={roleOptions}
                        value={selectedRoleName}
                        onValueChange={handleRoleChange}
                        placeholder={t('select_user_role_placeholder', '-- Select User Role --')}
                        error={roleError}
                      />
                    )}
                  </View>

                  {/* Staff details: photo, trade and title */}
                  {isStaff && (
                    <StaffInviteDetailsSection
                      photo={staffPhoto}
                      onPhotoChange={setStaffPhoto}
                      department={department}
                      onDepartmentChange={(val) => {
                        setDepartment(val);
                        setDepartmentOtherError(undefined);
                      }}
                      departmentOther={departmentOther}
                      onDepartmentOtherChange={(val) => {
                        setDepartmentOther(val);
                        setDepartmentOtherError(undefined);
                      }}
                      departmentOtherError={departmentOtherError}
                      designation={designation}
                      onDesignationChange={setDesignation}
                      aadhaarNumber={aadhaarNumber}
                      onAadhaarChange={(val) => {
                        setAadhaarNumber(val);
                        if (aadhaarError) setAadhaarError(undefined);
                      }}
                      aadhaarError={aadhaarError}
                      disabled={submitting}
                    />
                  )}

                  {/* Villa / Unit Dropdown (Rendered for Tenant roles and Staff) */}
                  {(isTenantRole || isStaff) && !isCommunityStaffRole && (
                    <View>
                      {loadingVillas ? (
                        <View className="py-3 items-center justify-center">
                          <AppLoader variant="inline" />
                          <Text className="mt-1 text-xs font-medium text-muted-foreground">{t('loading_units', 'Loading units...')}</Text>
                        </View>
                      ) : (
                        <View>
                          <DropdownSelect
                            label={isStaff ? t('assigned_unit_optional', 'Assigned unit (optional)') : t('select_unit', 'Select Villa / Unit')}
                            required={!isStaff}
                            options={villaOptions}
                            value={selectedVillaId}
                            onValueChange={handleVillaChange}
                            placeholder={isStaff ? t('select_unit_or_none', 'None: works community-wide') : t('select_unit_placeholder', '-- Choose a Villa --')}
                            error={!isStaff ? villaError : undefined}
                          />
                          {isStaff ? (
                            <Text className="mt-2 text-2xs font-medium text-muted-foreground">
                              {t('staff_unit_hint', 'Pick a unit for household staff (maid, driver). Leave empty for community-wide staff.')}
                            </Text>
                          ) : null}
                        </View>
                      )}
                    </View>
                  )}

                  {/* Modal Footer */}
                  <View className="flex-row items-center justify-end gap-3 border-t border-border/60 pt-4">
                    <Button variant="outline" onPress={onClose} disabled={submitting}>
                      {t('cancel', 'Cancel')}
                    </Button>
                    <Button
                      variant="default"
                      onPress={handleSubmit}
                      loading={submitting}
                      disabled={
                        submitting ||
                        isEmailChecking ||
                        isPhoneChecking ||
                        (Boolean(phone.trim()) && phoneStatus === 'invalid')
                      }
                    >
                      {t('send_invitation', 'Send Invitation')}
                    </Button>
                  </View>
                </View>
              )}
    </BottomSheet>
  );
};

export default InviteUserModal;
