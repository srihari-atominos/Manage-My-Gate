import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  ScrollView,
  Modal,
  TouchableOpacity,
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
import { AppLoader } from '@/components/ui/AppLoader';
import { Text } from '@/components/ui/text';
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
      setEmailStatus('invalid');
      setEmailMessage('Email address is required.');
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

    // Validate email
    const emailRes = validateEmail(email);
    if (!emailRes.isValid) {
      setEmailStatus(emailRes.status);
      setEmailMessage(emailRes.message);
      return;
    }

    // Validate phone (mandatory for every invitation)
    if (!phone.trim() || !validatePhone(phone).isValid) {
      setPhoneMessage('Please enter a valid phone number.');
      setPhoneStatus('invalid');
      return;
    }

    // Validate role
    if (!selectedRoleName) {
      setRoleError('Please select a user role.');
      return;
    }

    // "Others" needs the trade typed in, otherwise nobody can tell what this staff member does
    if (isStaff && department === 'Others' && !departmentOther.trim()) {
      setDepartmentOtherError(t('department_other_required', 'Please type the department / trade'));
      return;
    }

    // Validate villa (mandatory for tenant resident roles, optional for staff)
    if (isTenantRole && !isStaff && !selectedVillaId) {
      setVillaError(t('select_villa_error', 'Please choose a villa or unit'));
      return;
    }

    const phoneRes = validatePhone(phone);
    if (!phoneRes.isValid || phoneStatus === 'invalid' || isPhoneChecking) {
      setPhoneStatus('invalid');
      setPhoneMessage(phoneStatus === 'invalid' ? phoneMessage : phoneRes.message);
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
        email: email.trim(),
        phone: phone.trim(),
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
        email: email.trim(),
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
                  <View className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-5 items-center justify-center">
                    <View className="w-12 h-12 rounded-full bg-emerald-500/20 items-center justify-center mb-2">
                      <CheckCircle2 size={28} className="text-emerald-600 dark:text-emerald-400" />
                    </View>
                    <Text className="text-base font-bold text-foreground text-center">
                      {t('invitation_sent_success', 'Invitation Sent Successfully!')}
                    </Text>
                    <Text className="text-xs text-muted-foreground text-center mt-1">
                      {t('invitation_dispatched_to', 'An invitation was dispatched to')}{' '}
                      <Text className="font-semibold text-foreground">{successData.email}</Text> {t('for_role', 'for the role')}{' '}
                      <Text className="font-semibold text-foreground">{successData.roleName}</Text>.
                    </Text>

                    {photoUploadFailed ? (
                      <Text className="text-[11px] text-amber-600 dark:text-amber-400 text-center mt-2">
                        {t(
                          'staff_photo_upload_failed',
                          'The invitation was sent, but the photo could not be uploaded. You can add it later from the staff profile.'
                        )}
                      </Text>
                    ) : null}

                    {Boolean(successData.inviteLink) && (
                      <View className="w-full mt-3.5 pt-3 border-t border-emerald-500/20">
                        <Text className="text-[11px] font-bold text-muted-foreground mb-1.5 text-start">
                          {t('invitation_link', 'Invitation Link:')}
                        </Text>
                        <View className="flex-row items-center bg-background border border-border rounded-xl px-3 py-2">
                          <Text
                            numberOfLines={1}
                            ellipsizeMode="middle"
                            className="flex-1 text-xs text-foreground font-mono"
                          >
                            {successData.inviteLink}
                          </Text>
                          <TouchableOpacity
                            onPress={handleCopyLink}
                            className="ms-2 px-2.5 py-1 rounded-lg bg-primary/10 flex-row items-center gap-1"
                            accessibilityRole="button"
                            accessibilityLabel="Copy invitation link"
                          >
                            {copiedLink ? (
                              <>
                                <Check size={12} className="text-primary" />
                                <Text className="text-[10px] font-bold text-primary">{t('copied', 'Copied')}</Text>
                              </>
                            ) : (
                              <>
                                <Copy size={12} className="text-primary" />
                                <Text className="text-[10px] font-bold text-primary">{t('copy_link', 'Copy')}</Text>
                              </>
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>

                  {/* Actions after success */}
                  <View className="flex-row items-center gap-3 pt-2">
                    <Button
                      variant="outline"
                      className="flex-1 bg-white border-neutral-300"
                      textClassName="text-black font-bold"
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
                    <View className="p-3 bg-destructive/10 border border-destructive/20 rounded-xl flex-row items-center gap-2">
                      <AlertTriangle size={16} className="text-destructive shrink-0" />
                      <Text className="text-xs text-destructive font-semibold flex-1 text-start">
                        {submitError}
                      </Text>
                    </View>
                  ) : null}

                  {/* Full Name Field (Optional) */}
                  <View>
                    <TextInput
                      label={t('full_name', 'Full Name')}
                      placeholder={t('full_name_placeholder', 'Enter full name (optional)')}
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
                      required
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
                      required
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
                        <Text className="text-xs text-muted-foreground mt-1">{t('loading', 'Loading roles...')}</Text>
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
                      disabled={submitting}
                    />
                  )}

                  {/* Villa / Unit Dropdown (Rendered for Tenant roles and Staff) */}
                  {(isTenantRole || isStaff) && !isCommunityStaffRole && (
                    <View className="mb-4">
                      {loadingVillas ? (
                        <View className="py-3 items-center justify-center">
                          <AppLoader variant="inline" />
                          <Text className="text-xs text-muted-foreground mt-1">{t('loading_units', 'Loading units...')}</Text>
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
                            <Text className="text-[11px] text-muted-foreground mt-1 ms-1">
                              {t('staff_unit_hint', 'Pick a unit for household staff (maid, driver). Leave empty for community-wide staff.')}
                            </Text>
                          ) : null}
                        </View>
                      )}
                    </View>
                  )}

                  {/* Modal Footer */}
                  <View className="flex-row items-center justify-end gap-3 pt-3 border-t border-border mt-2">
                    <Button variant="outline" onPress={onClose} disabled={submitting}>
                      {t('cancel', 'Cancel')}
                    </Button>
                    <Button
                      variant="default"
                      onPress={handleSubmit}
                      loading={submitting}
                      disabled={submitting || isEmailChecking || isPhoneChecking || phoneStatus === 'invalid'}
                      className="bg-white border-neutral-300"
                      textClassName="text-black font-bold"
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
