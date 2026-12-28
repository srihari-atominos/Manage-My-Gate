import { goBackToPrevious } from '@/src/utils/navTrail';
import React, { useState, useEffect } from 'react';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import * as Location from 'expo-location';
import { View, ScrollView, Modal, Pressable, Alert, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from '@/src/utils/safeRouter';
import { useDispatch } from 'react-redux';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { ListCard } from '@/components/ui/ListCard';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView, useTheme, brand } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { SubmitStatusButton } from '@/components/ui/SubmitStatusButton';
import { TextInput } from '@/components/forms/TextInput';
import { ToggleSwitch } from '@/components/forms/ToggleSwitch';
import { SuccessToast } from '@/components/feedback/SuccessToast';
import { SheetGrabHandle } from '@/components/ui/SheetGrabHandle';
import { ProfileHeaderCard, ContactChangeWizardModal, LocationPickerModal } from '@/src/features/profile/components';
import { RoleSwitchModal, OrgSwitchModal, AssignmentSwitchModal, VillaSwitchModal } from '@/components/navigation';
import { MyUnitDetailsModal } from '@/src/features/villa/components/MyUnitDetailsModal';
import { useProfile } from '@/src/features/profile/hooks/useProfile';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import authService from '@/src/features/auth/services/authService';
import { updateProfileThunk } from '@/src/features/auth/store/authSlice';
import { useTranslation } from '@/src/utils/i18n';
import {
  Save,
  Camera,
  Image as ImageIcon,
  FileUp,
  Trash2,
  Settings,
  Building2,
  ShieldCheck,
  MapPin,
  Home,
  ChevronRight,
  BriefcaseBusiness,
  UserRound,
  LocateFixed,
  Sparkles,
  Check,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { validateEmail, validatePhone, parseBackendError } from '@/src/utils/validation';
import {
  INTEREST_CATEGORIES,
  WORK_SUGGESTIONS,
  BIO_SUGGESTIONS,
  HOMETOWN_QUICK_SUGGESTIONS,
} from '@/src/features/profile/data/profileSuggestions';
import { reverseGeocodeCoords } from '@/src/features/profile/data/locationData';
import { AppLoader } from '@/components/ui/AppLoader';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

/** Suggestion chips: ink when selected, hairline card otherwise (design system chip recipe). */
const CHIP_BASE = 'min-h-9 flex-row items-center justify-center rounded-full px-4 active:opacity-80';
const CHIP_IDLE = 'bg-muted';
const CHIP_SELECTED = 'bg-primary';
const CHIP_HIT_SLOP = { top: 4, bottom: 4 };

interface SelectedAvatarFile {
  uri: string;
  name?: string;
  type?: string;
  file?: any;
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useDispatch();
  const { t, tRole } = useTranslation();
  const { colors } = useTheme();
  const {
    user,
    dynamicUnit,
    dynamicCommunity,
    dynamicRole,
    dynamicAssignment,
    isResidentRole,
    isSecurity,
    isFacility,
    hasMultipleOrgs,
    hasMultipleRoles,
    hasMultipleUnits,
    hasMultipleAssignments,
    villaModalOpen,
    setVillaModalOpen,
    roleModalOpen,
    setRoleModalOpen,
    orgModalOpen,
    setOrgModalOpen,
    assignmentModalOpen,
    setAssignmentModalOpen,
  } = useProfile();
  const { scrollHandlerProps } = useBottomNavScroll();
  const [myUnitDetailsOpen, setMyUnitDetailsOpen] = useState(false);

  // Profile editable fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [work, setWork] = useState('');
  const [hometown, setHometown] = useState('');
  const [interestsText, setInterestsText] = useState('');
  const [allowCalls, setAllowCalls] = useState(false);
  const [showPhoneInDirectory, setShowPhoneInDirectory] = useState(true);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<SelectedAvatarFile | null>(null);
  const [showPhotoOptions, setShowPhotoOptions] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileSaveDone, setProfileSaveDone] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string; phone?: string }>({});
  const [touched, setTouched] = useState<{ name?: boolean; email?: boolean; phone?: boolean }>({});

  // Email verification OTP modal state
  const [wizardVisible, setWizardVisible] = useState(false);
  const [wizardType, setWizardType] = useState<'email' | 'phone'>('email');
  const [pendingNewEmail, setPendingNewEmail] = useState('');
  const [emailOtpLoading, setEmailOtpLoading] = useState(false);
  const [emailOtpResending, setEmailOtpResending] = useState(false);
  const [emailOtpError, setEmailOtpError] = useState<string | null>(null);
  const [devOtpCode, setDevOtpCode] = useState<string | null>(null);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [activeInterestCategory, setActiveInterestCategory] = useState<string>('sports');

  // Parse current interests array
  const currentInterests = React.useMemo(() => {
    return interestsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [interestsText]);

  // Active items for selected interest category
  const activeCategoryItems = React.useMemo(() => {
    const cat = INTEREST_CATEGORIES.find((c) => c.id === activeInterestCategory);
    return cat ? cat.items : (INTEREST_CATEGORIES[0]?.items || []);
  }, [activeInterestCategory]);

  const [customInterestInput, setCustomInterestInput] = useState('');
  const [isDetectingGps, setIsDetectingGps] = useState(false);

  // Toggle an interest from suggestion chips
  const handleToggleInterest = (interestName: string) => {
    const exists = currentInterests.some(
      (item) => item.toLowerCase() === interestName.toLowerCase()
    );
    if (exists) {
      const updated = currentInterests.filter(
        (item) => item.toLowerCase() !== interestName.toLowerCase()
      );
      setInterestsText(updated.join(', '));
    } else {
      if (currentInterests.length >= 20) {
        Alert.alert(t('max_interests', 'Maximum Interests'), t('max_interests_desc', 'You can select up to 20 interests.'));
        return;
      }
      const updated = [...currentInterests, interestName];
      setInterestsText(updated.join(', '));
    }
  };

  // Add custom interest from text input
  const handleAddCustomInterest = () => {
    const trimmed = customInterestInput.trim();
    if (!trimmed) return;
    if (currentInterests.length >= 20) {
      Alert.alert(t('max_interests', 'Maximum Interests'), t('max_interests_desc', 'You can select up to 20 interests.'));
      return;
    }
    const exists = currentInterests.some((i) => i.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      const updated = [...currentInterests, trimmed];
      setInterestsText(updated.join(', '));
    }
    setCustomInterestInput('');
  };

  // Remove a specific interest tag
  const handleRemoveInterest = (interestName: string) => {
    const updated = currentInterests.filter(
      (item) => item.toLowerCase() !== interestName.toLowerCase()
    );
    setInterestsText(updated.join(', '));
  };

  const handleSelectWorkSuggestion = (suggestion: string) => {
    setWork(suggestion);
  };

  const handleSelectBioSuggestion = (suggestion: string) => {
    setBio(suggestion);
  };

  const handleSelectHometown = (loc: string) => {
    setHometown(loc);
  };

  // Quick 1-tap GPS Geolocation direct from profile
  const handleQuickGpsDetect = async () => {
    setIsDetectingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setIsDetectingGps(false);
        setShowLocationModal(true);
        return;
      }

      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = location.coords;

      const formatted = await reverseGeocodeCoords(latitude, longitude);
      if (formatted) {
        setHometown(formatted);
      } else {
        setShowLocationModal(true);
      }
    } catch (err) {
      console.warn('[Profile] GPS error:', err);
      setShowLocationModal(true);
    } finally {
      setIsDetectingGps(false);
    }
  };

  useEffect(() => {
    if (user) {
      const uAny = user as any;
      setName(user.name || user.username || uAny.fullName || (user.email ? user.email.split('@')[0] : ''));
      setEmail(user.email || uAny.emailAddress || '');
      setPhone(user.phone || uAny.phoneNumber || uAny.mobile || '');
      setBio(uAny.bio || '');
      setWork(uAny.work || '');
      setHometown(uAny.hometown || '');
      setInterestsText(Array.isArray(uAny.interests) ? uAny.interests.join(', ') : '');
      setAllowCalls(uAny.allowIntercomCalls !== false);
      setShowPhoneInDirectory(uAny.showPhoneInDirectory !== false);
      if (user.avatar || uAny.avatarUrl) {
        setAvatarUri(user.avatar || uAny.avatarUrl);
      } else {
        setAvatarUri(null);
      }
    }
  }, [user]);

  // Immediate auto-upload and persistence when photo is chosen
  const uploadAvatarDirectly = async (fileObj: SelectedAvatarFile) => {
    setAvatarUploading(true);
    try {
      const formData = new FormData();
      if (name.trim()) formData.append('name', name.trim());
      if (phone.trim()) formData.append('phone', phone.trim());

      if (Platform.OS === 'web') {
        if (fileObj.file) {
          formData.append('avatar', fileObj.file, fileObj.name || 'avatar.jpg');
        } else {
          try {
            const response = await fetch(fileObj.uri);
            const blob = await response.blob();
            const file = new File([blob], fileObj.name || 'avatar.jpg', {
              type: fileObj.type || blob.type || 'image/jpeg',
            });
            formData.append('avatar', file);
          } catch (fetchErr) {
            console.warn('Fallback web blob append:', fetchErr);
            formData.append('avatar', fileObj.uri);
          }
        }
      } else {
        formData.append('avatar', {
          uri: fileObj.uri,
          name: fileObj.name || `avatar_${Date.now()}.jpg`,
          type: fileObj.type || 'image/jpeg',
        } as any);
      }

      const res = await dispatch(updateProfileThunk(formData) as any);
      if (res.meta.requestStatus === 'fulfilled') {
        setSelectedAvatarFile(null);
        const updatedAvatar = res.payload?.avatar;
        if (updatedAvatar) {
          setAvatarUri(updatedAvatar);
        }
        setProfileSuccess(t('profile_photo_saved', 'Profile photo updated successfully!'));
        setTimeout(() => setProfileSuccess(null), 3500);
      } else {
        const parsed = parseBackendError(res.payload, t('failed_to_save_photo', 'Failed to save profile photo.'));
        Alert.alert(t('error', 'Error'), parsed.userMessage);
      }
    } catch (err: any) {
      console.error('Error auto-uploading avatar:', err);
      const parsed = parseBackendError(err, t('failed_to_save_photo', 'Failed to save profile photo.'));
      Alert.alert(t('error', 'Error'), parsed.userMessage);
    } finally {
      setAvatarUploading(false);
    }
  };

  const handlePhotoSelected = async (fileObj: SelectedAvatarFile) => {
    setSelectedAvatarFile(fileObj);
    setAvatarUri(fileObj.uri);
    await uploadAvatarDirectly(fileObj);
  };

  // 1. Live Camera Access
  const handleTakePhoto = async () => {
    setShowPhotoOptions(false);
    try {
      if (Platform.OS === 'web') {
        const result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.85,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          const asset = result.assets[0];
          await handlePhotoSelected({
            uri: asset.uri,
            name: asset.fileName || `camera_${Date.now()}.jpg`,
            type: asset.mimeType || 'image/jpeg',
            file: (asset as any).file,
          });
        }
        return;
      }

      const permResult = await ImagePicker.requestCameraPermissionsAsync();
      if (!permResult.granted) {
        Alert.alert(
          t('permission_required', 'Permission Required'),
          t('camera_perm_desc', 'Camera access is needed to capture a profile photo.')
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        await handlePhotoSelected({
          uri: asset.uri,
          name: asset.fileName || `camera_${Date.now()}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        });
      }
    } catch (err) {
      console.warn('Error taking photo with camera:', err);
    }
  };

  // 2. Photo Gallery
  const handleChooseFromGallery = async () => {
    setShowPhotoOptions(false);
    try {
      const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permResult.granted) {
        Alert.alert(
          t('permission_required', 'Permission Required'),
          t('gallery_perm_desc', 'Photo library access is needed to select a profile photo.')
        );
        return;
      }
      if (!(await confirmPickerDisclosure('photo'))) return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        await handlePhotoSelected({
          uri: asset.uri,
          name: asset.fileName || `avatar_${Date.now()}.jpg`,
          type: asset.mimeType || 'image/jpeg',
          file: (asset as any).file,
        });
      }
    } catch (err) {
      console.warn('Error picking image from gallery:', err);
    }
  };

  // 3. Document / File Picker
  const handlePickDocument = async () => {
    setShowPhotoOptions(false);
    try {
      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/jpeg,image/png,image/webp';
        input.onchange = async (e: any) => {
          const file = e.target.files?.[0];
          if (file) {
            const objectUrl = URL.createObjectURL(file);
            await handlePhotoSelected({
              uri: objectUrl,
              name: file.name,
              type: file.type || 'image/jpeg',
              file: file,
            });
          }
        };
        input.click();
        return;
      }

      if (!(await confirmPickerDisclosure('document'))) return;
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        await handlePhotoSelected({
          uri: asset.uri,
          name: asset.name || `doc_${Date.now()}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        });
      }
    } catch (err) {
      console.warn('Error picking document file:', err);
    }
  };

  // 4. Remove Photo & Restore Default
  const handleRemovePhoto = async () => {
    setShowPhotoOptions(false);
    setAvatarUploading(true);
    try {
      const formData = new FormData();
      formData.append('removeAvatar', 'true');
      if (name.trim()) formData.append('name', name.trim());
      if (phone.trim()) formData.append('phone', phone.trim());

      const res = await dispatch(updateProfileThunk(formData) as any);
      if (res.meta.requestStatus === 'fulfilled') {
        setSelectedAvatarFile(null);
        setAvatarUri(null);
        setProfileSuccess(t('profile_photo_removed', 'Profile photo removed. Default avatar restored.'));
        setTimeout(() => setProfileSuccess(null), 3500);
      } else {
        const parsed = parseBackendError(res.payload, t('failed_to_remove_photo', 'Failed to remove profile photo.'));
        Alert.alert(t('error', 'Error'), parsed.userMessage);
      }
    } catch (err: any) {
      console.error('Error removing avatar:', err);
      const parsed = parseBackendError(err, t('failed_to_remove_photo', 'Failed to remove profile photo.'));
      Alert.alert(t('error', 'Error'), parsed.userMessage);
    } finally {
      setAvatarUploading(false);
    }
  };

  const executeProfileUpdate = async (emailToUpdate?: string, emailOtp?: string) => {
    setProfileSaving(true);
    setProfileSuccess(null);
    try {
      const interests = interestsText
        .split(',')
        .map((interest) => interest.trim())
        .filter(Boolean)
        .slice(0, 20);
      let payload: any;
      if (selectedAvatarFile) {
        const formData = new FormData();
        formData.append('name', name.trim());
        formData.append('phone', phone.trim());
        formData.append('bio', bio.trim());
        formData.append('work', work.trim());
        formData.append('hometown', hometown.trim());
        formData.append('allowIntercomCalls', String(allowCalls));
        formData.append('showPhoneInDirectory', String(showPhoneInDirectory));
        formData.append('interests', JSON.stringify(interests));
        if (emailToUpdate && emailOtp) {
          formData.append('email', emailToUpdate);
          formData.append('emailOtp', emailOtp);
        }

        if (Platform.OS === 'web') {
          if (selectedAvatarFile.file) {
            formData.append('avatar', selectedAvatarFile.file, selectedAvatarFile.name || 'avatar.jpg');
          } else if (selectedAvatarFile.uri.startsWith('blob:') || selectedAvatarFile.uri.startsWith('data:')) {
            const response = await fetch(selectedAvatarFile.uri);
            const blob = await response.blob();
            formData.append('avatar', blob, selectedAvatarFile.name || 'avatar.jpg');
          }
        } else {
          formData.append('avatar', {
            uri: selectedAvatarFile.uri,
            name: selectedAvatarFile.name || 'avatar.jpg',
            type: selectedAvatarFile.type || 'image/jpeg',
          } as any);
        }
        payload = formData;
      } else {
        payload = {
          name: name.trim(),
          phone: phone.trim(),
          bio: bio.trim(),
          work: work.trim(),
          hometown: hometown.trim(),
          allowIntercomCalls: allowCalls,
          showPhoneInDirectory,
          interests,
          ...(emailToUpdate && emailOtp ? { email: emailToUpdate, emailOtp } : {}),
        };
      }

      const res = await dispatch(updateProfileThunk(payload) as any);
      if (res.meta.requestStatus === 'fulfilled') {
        setProfileSuccess(
          emailToUpdate
            ? t('profile_and_email_updated', 'Profile & email updated successfully!')
            : t('profile_updated', 'Profile updated successfully!')
        );
        setSelectedAvatarFile(null);
        setProfileSaveDone(true);
        if (emailToUpdate) {
          
          setPendingNewEmail('');
          setEmailOtpError(null);
        }
        
        // Strictly move to main dashboard after a short delay to show success toast
        setTimeout(() => {
          setProfileSuccess(null);
          setProfileSaveDone(false);
          router.replace('/(resident)/dashboard' as any);
        }, 1100);
        
        return true;
      } else {
        const parsed = parseBackendError(res.payload, t('failed_to_update_profile', 'Failed to update profile'));
        const err = parsed.userMessage;
        if (emailToUpdate) {
          setEmailOtpError(err);
        } else {
          const lower = err.toLowerCase();
          if (lower.includes('email')) {
            setFieldErrors((prev) => ({ ...prev, email: err }));
          } else if (lower.includes('phone') || lower.includes('mobile')) {
            setFieldErrors((prev) => ({ ...prev, phone: err }));
          } else {
            Alert.alert(t('error', 'Error'), err);
          }
        }
        return false;
      }
    } catch (error: any) {
      const parsed = parseBackendError(error, t('failed_to_update_profile', 'Failed to update profile'));
      const msg = parsed.userMessage;
      if (emailToUpdate) {
        setEmailOtpError(msg);
      } else {
        const lower = msg.toLowerCase();
        if (lower.includes('email')) {
          setFieldErrors((prev) => ({ ...prev, email: msg }));
        } else if (lower.includes('phone') || lower.includes('mobile')) {
          setFieldErrors((prev) => ({ ...prev, phone: msg }));
        } else {
          Alert.alert(t('error', 'Error'), msg);
        }
      }
      return false;
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSaveProfile = async () => {
    setTouched({ name: true, email: true, phone: true });
    setFieldErrors({});

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFieldErrors((prev) => ({ ...prev, name: t('name_required', 'Please enter your name.') }));
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    const currentEmail = (user?.email || '').trim().toLowerCase();

    // Check email format if provided
    if (trimmedEmail) {
      const emailRes = validateEmail(trimmedEmail);
      if (emailRes.status === 'invalid' || emailRes.status === 'incomplete') {
        setFieldErrors((prev) => ({ ...prev, email: emailRes.message || t('invalid_email', 'Please enter a valid email address.') }));
        return;
      }
    }

    const trimmedPhone = phone.trim();
    if (trimmedPhone) {
      const phoneRes = validatePhone(trimmedPhone, 'IN');
      if (phoneRes.status === 'invalid') {
        setFieldErrors((prev) => ({ ...prev, phone: phoneRes.message }));
        return;
      }
    }

    // If user has changed their email address, request verification OTP
    if (false) {
      setProfileSaving(true);
      setEmailOtpError(null);
      try {
        const otpRes = await authService.requestEmailChangeOtp(trimmedEmail);
        const data = (otpRes as any)?.data || (otpRes as any)?.data?.data || otpRes;
        if (data?.devCode) {
          setDevOtpCode(data.devCode);
        } else {
          setDevOtpCode(null);
        }
        setPendingNewEmail(trimmedEmail);
        
      } catch (err: any) {
        const errorMsg = parseBackendError(err, t('failed_send_otp', 'Failed to send verification OTP')).userMessage;
        if (errorMsg.toLowerCase().includes('email')) {
          setFieldErrors((prev) => ({ ...prev, email: errorMsg }));
        } else {
          Alert.alert(t('error', 'Error'), errorMsg);
        }
      } finally {
        setProfileSaving(false);
      }
      return;
    }

    // Email unchanged, update other fields directly
    await executeProfileUpdate();
  };

  const handleVerifyEmailOtp = async (otp: string) => {
    setEmailOtpLoading(true);
    setEmailOtpError(null);
    try {
      await executeProfileUpdate(pendingNewEmail, otp);
    } finally {
      setEmailOtpLoading(false);
    }
  };

  const handleResendEmailOtp = async () => {
    setEmailOtpResending(true);
    setEmailOtpError(null);
    try {
      const otpRes = await authService.requestEmailChangeOtp(pendingNewEmail);
      const data = (otpRes as any)?.data || (otpRes as any)?.data?.data || otpRes;
      if (data?.devCode) {
        setDevOtpCode(data.devCode);
      }
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || err?.message || t('failed_send_otp', 'Failed to resend OTP');
      setEmailOtpError(errorMsg);
    } finally {
      setEmailOtpResending(false);
    }
  };

  const handleBack = () => {
    if (goBackToPrevious(router as any)) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(resident)/dashboard' as any);
    }
  };

  const displayName = name || user?.name || (user?.email ? user.email.split('@')[0] : t('logged_in_resident', 'Resident User'));

  return (
    <ScreenShell
      title={t('profile', 'Profile')}
      subtitle={t('edit_profile_subtitle', 'Update personal details & profile photo')}
      iconName="User"
      scrollable={false}
      showBackButton={true}
      onBackPress={handleBack}
    >
      <KeyboardAwareScrollView
        className="flex-1"
        contentContainerClassName="pt-2 pb-36"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        decelerationRate="normal"
        alwaysBounceVertical={true}
        overScrollMode="always"
        directionalLockEnabled={true}
        {...scrollHandlerProps}
      >
        <ResponsiveContainer size="reading" className="gap-3">
          {/* Profile Hero Header Card with Avatar & Live Camera / Photo Trigger */}
          <EnterView index={0}>
            <ProfileHeaderCard
              name={displayName}
              email={email || user?.email}
              phone={phone || user?.phone}
              unitName={isResidentRole ? dynamicUnit : undefined}
              roleName={dynamicRole}
              communityName={dynamicCommunity}
              avatarUrl={avatarUri}
              showCameraBadge={true}
              isAvatarLoading={avatarUploading}
              onAvatarPress={() => setShowPhotoOptions(true)}
              onUnitPress={isResidentRole ? () => setVillaModalOpen(true) : undefined}
            />
          </EnterView>

          {/* Quick Access: SOS Emergency */}
          <EnterView index={1}>
            <ListCard
              title={t('sos_screen_title', 'SOS Emergency')}
              subtitle={t('sos_profile_subtitle', 'Trigger alert & configure neighbor contacts')}
              leftIcon="ShieldAlert"
              status={{ label: t('sos_badge', 'SOS'), variant: 'danger' }}
              showChevron
              onPress={() => router.push('/(resident)/sos' as any)}
            />
          </EnterView>

          {/* Section: Community, Role & Villa Switching */}
          <EnterView index={1} className="overflow-hidden rounded-3xl bg-card border border-border">
            <Text accessibilityRole="header" className="px-4 pb-0.5 pt-3.5 text-base font-extrabold tracking-tight text-foreground">
              {t('workspace_context', 'Community, Role & Villa')}
            </Text>

            <View>
              {/* Current Organisation */}
              <View className="min-h-[3.25rem] flex-row items-center gap-3 px-4 py-2.5">
                <View className="h-9 w-9 items-center justify-center rounded-full bg-primary/10">
                  <Icon as={Building2} size={17} className="text-primary" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="text-2xs font-medium text-muted-foreground">
                    {t('current_organisation', 'Current Community')}
                  </Text>
                  <Text className="mt-0.5 text-sm font-bold text-foreground" numberOfLines={1}>
                    {dynamicCommunity}
                  </Text>
                </View>
              </View>

              <View className="mx-4 h-px bg-border" />

              {/* Current Role */}
              <View className="min-h-[3.25rem] flex-row items-center gap-3 px-4 py-2.5">
                <View className="h-9 w-9 items-center justify-center rounded-full bg-primary/10">
                  <Icon as={ShieldCheck} size={17} className="text-primary" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="text-2xs font-medium text-muted-foreground">
                    {t('current_role', 'Current Role')}
                  </Text>
                  <Text className="mt-0.5 text-sm font-bold text-foreground" numberOfLines={1}>
                    {tRole(dynamicRole, dynamicRole)}
                  </Text>
                </View>
              </View>

              {/* Current Property Unit (Resident or any user associated with a unit) */}
              {(isResidentRole || Boolean(dynamicUnit) || ((user as any)?.assignedUnits?.length ?? 0) > 0) ? (
                <>
                  <View className="mx-4 h-px bg-border" />
                  <Pressable
                    onPress={() => setMyUnitDetailsOpen(true)}
                    className="min-h-[3.25rem] flex-row items-center gap-3 px-4 py-2.5 active:bg-muted"
                    accessibilityRole="button"
                    accessibilityLabel={t('unit_details_and_members', 'Unit Details & Members')}
                  >
                    <View className="h-9 w-9 items-center justify-center rounded-full bg-primary/10">
                      <Icon as={Home} size={17} className="text-primary" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className="text-2xs font-medium text-muted-foreground">
                        {t('current_unit', 'Current Property Unit')}
                      </Text>
                      <Text className="mt-0.5 text-sm font-bold text-foreground" numberOfLines={1}>
                        {dynamicUnit
                          ? String(dynamicUnit).trim().toLowerCase().startsWith('unit')
                            ? dynamicUnit
                            : `${t('unit_label', 'Unit')} ${dynamicUnit}`
                          : t('no_unit_assigned', 'No Unit Assigned')}
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-2">
                      {hasMultipleUnits ? (
                        <Pressable
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            setVillaModalOpen(true);
                          }}
                          hitSlop={6}
                          accessibilityRole="button"
                          accessibilityLabel={t('switch_unit', 'Switch Villa Unit')}
                        >
                          <Text className="text-xs font-bold text-primary-ink">
                            {t('switch', 'Switch')}
                          </Text>
                        </Pressable>
                      ) : null}
                      <View className="flex-row items-center gap-0.5">
                        <Text className="text-xs font-bold text-primary-ink">
                          {t('view_unit', 'Details')}
                        </Text>
                        <Icon as={ChevronRight} size={16} className="text-primary-ink" />
                      </View>
                    </View>
                  </Pressable>
                </>
              ) : null}

              {/* Current Assignment (Security / Facility roles only) */}
              {(isSecurity || isFacility) && dynamicAssignment ? (
                <>
                  <View className="mx-4 h-px bg-border" />
                  <View className="min-h-[3.25rem] flex-row items-center gap-3 px-4 py-2.5">
                    <View className="h-9 w-9 items-center justify-center rounded-full bg-primary/10">
                      <Icon as={MapPin} size={17} className="text-primary" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className="text-2xs font-medium text-muted-foreground">
                        {t('current_assignment', 'Current Assignment')}
                      </Text>
                      <Text className="mt-0.5 text-sm font-bold text-foreground" numberOfLines={1}>
                        {dynamicAssignment}
                      </Text>
                    </View>
                  </View>
                </>
              ) : null}

              {/* Action Buttons (Rendered if multiple switchable options exist) */}
              {(hasMultipleOrgs || hasMultipleRoles || (isResidentRole && hasMultipleUnits) || hasMultipleAssignments) && (
                <View className="gap-2 border-t border-border p-3">
                  {hasMultipleOrgs && (
                    <Button
                      variant="secondary"
                      size="default"
                      className="w-full"
                      leftIcon={Building2}
                      onPress={() => setOrgModalOpen(true)}
                    >
                      {t('switch_organisation', 'Switch Community')}
                    </Button>
                  )}

                  {hasMultipleRoles && (
                    <Button
                      variant="secondary"
                      size="default"
                      className="w-full"
                      leftIcon={ShieldCheck}
                      onPress={() => setRoleModalOpen(true)}
                    >
                      {t('switch_role', 'Switch Role')}
                    </Button>
                  )}

                  {isResidentRole && hasMultipleUnits && (
                    <Button
                      variant="secondary"
                      size="default"
                      className="w-full"
                      leftIcon={Home}
                      onPress={() => setVillaModalOpen(true)}
                    >
                      {t('switch_unit', 'Switch Villa Unit')}
                    </Button>
                  )}

                  {hasMultipleAssignments && (
                    <Button
                      variant="secondary"
                      size="default"
                      className="w-full"
                      leftIcon={MapPin}
                      onPress={() => setAssignmentModalOpen(true)}
                    >
                      {t('switch_assignment', 'Switch Assignment / Scope')}
                    </Button>
                  )}
                </View>
              )}
            </View>
          </EnterView>

          {/* Section: Personal Details & Edit Form */}
          <EnterView index={2} className="gap-3 rounded-3xl bg-card border border-border p-4">
            <Text accessibilityRole="header" className="text-base font-extrabold tracking-tight text-foreground">
              {t('personal_details', 'Personal Details')}
            </Text>

            <View className="gap-3">
              <TextInput
                label={t('full_name', 'Full Name')}
                required
                placeholder={t('full_name_placeholder', 'e.g. Jane Doe')}
                value={name}
                onChangeText={(val) => {
                  setName(val);
                  if (touched.name && !val.trim()) {
                    setFieldErrors((prev) => ({ ...prev, name: t('name_required', 'Please enter your name.') }));
                  } else if (fieldErrors.name) {
                    setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                status={fieldErrors.name ? 'invalid' : touched.name && name.trim() ? 'valid' : 'idle'}
                error={fieldErrors.name}
                clearable
                onClear={() => {
                  setName('');
                  setTouched((prev) => ({ ...prev, name: true }));
                  setFieldErrors((prev) => ({ ...prev, name: t('name_required', 'Please enter your name.') }));
                }}
              />

              <TextInput
                label={t('email_address', 'Email Address')}
                value={email}
                editable={false}
                error={fieldErrors.email}
                rightIcon={<Text className="me-2 text-sm font-bold text-primary-ink">{t('change', 'Change')}</Text>}
                onRightIconPress={() => { setWizardType('email'); setWizardVisible(true); }}
              />

              <TextInput
                label={t('phone_number', 'Phone Number')}
                value={phone}
                editable={false}
                error={fieldErrors.phone}
                rightIcon={<Text className="me-2 text-sm font-bold text-primary-ink">{t('change', 'Change')}</Text>}
                onRightIconPress={() => { setWizardType('phone'); setWizardVisible(true); }}
              />

              {/* Directory Privacy Toggle */}
              <View className="gap-1.5 rounded-2xl bg-muted px-3.5 py-3">
                <View className="flex-row items-center gap-2">
                  <Icon as={ShieldCheck} size={16} className="shrink-0 text-primary" />
                  <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                    {t('directory_privacy', 'Directory Privacy')}
                  </Text>
                </View>
                <ToggleSwitch
                  label={t('hide_phone_in_directory', 'Hide phone in Community Directory')}
                  description={t(
                    'hide_phone_in_directory_desc',
                    'Keep your phone number private so other community residents cannot view or call it from the directory.'
                  )}
                  value={!showPhoneInDirectory}
                  onValueChange={(hide) => setShowPhoneInDirectory(!hide)}
                />
              </View>

              <View className="h-px bg-border" />

              {/* Bio with suggestions */}
              <View className="gap-3">
                <TextInput
                  label={t('bio', 'Bio')}
                  placeholder={t('bio_placeholder', 'Tell your neighbours about yourself')}
                  value={bio}
                  onChangeText={setBio}
                  multiline
                  maxLength={500}
                  leftIcon={UserRound}
                />
                <View className="gap-2">
                  <View className="flex-row items-center gap-2 px-0.5">
                    <Icon as={Sparkles} size={12} className="text-primary" />
                    <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                      {t('quick_bio_suggestions', 'Quick Bio Suggestions')}
                    </Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pe-4">
                    {BIO_SUGGESTIONS.map((suggestion, idx) => (
                      <Pressable
                        key={idx}
                        onPress={() => handleSelectBioSuggestion(suggestion)}
                        hitSlop={CHIP_HIT_SLOP}
                        accessibilityRole="button"
                        accessibilityState={{ selected: bio === suggestion }}
                        className={cn(CHIP_BASE, bio === suggestion ? CHIP_SELECTED : CHIP_IDLE, 'active:opacity-70')}
                      >
                        <Text className={cn('text-xs font-semibold', bio === suggestion ? 'text-primary-foreground' : 'text-muted-foreground')} numberOfLines={2}>
                          {suggestion}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              </View>

              {/* Work / Profession (Full Width) */}
              <View className="gap-3">
                <TextInput
                  containerClassName="w-full"
                  label={t('work', 'Work / Profession')}
                  placeholder={t('add_work', 'e.g. Software Engineer, Doctor, Architect')}
                  value={work}
                  onChangeText={setWork}
                  maxLength={120}
                  leftIcon={BriefcaseBusiness}
                />
                <View className="gap-2">
                  <View className="flex-row items-center gap-2 px-0.5">
                    <Icon as={Sparkles} size={12} className="text-primary" />
                    <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                      {t('popular_roles', 'Popular Roles')}
                    </Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pe-4">
                    {WORK_SUGGESTIONS.map((w) => (
                      <Pressable
                        key={w}
                        onPress={() => handleSelectWorkSuggestion(w)}
                        hitSlop={CHIP_HIT_SLOP}
                        accessibilityRole="button"
                        accessibilityState={{ selected: work === w }}
                        className={cn(CHIP_BASE, work === w ? CHIP_SELECTED : CHIP_IDLE, 'active:opacity-70')}
                      >
                        <Text className={cn('text-xs font-semibold', work === w ? 'text-primary-foreground' : 'text-muted-foreground')}>
                          {w}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              </View>

              {/* Hometown / Location (Full Width & Accessible) */}
              <View className="gap-3">
                <View className="flex-row items-center justify-between gap-2 px-0.5">
                  <View className="min-w-0 flex-1 flex-row items-center gap-2">
                    <Icon as={MapPin} size={14} className="text-primary" />
                    <Text className="shrink text-xs font-semibold text-foreground" numberOfLines={1}>
                      {t('hometown', 'Hometown / Location')}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setShowLocationModal(true)}
                    hitSlop={CHIP_HIT_SLOP}
                    accessibilityRole="button"
                    className="min-h-[2.75rem] flex-row items-center gap-1 rounded-lg bg-secondary px-3 active:opacity-80"
                  >
                    <Icon as={LocateFixed} size={12} className="text-primary-ink" />
                    <Text className="text-xs font-bold text-primary-ink">
                      {t('select_location', 'All Locations')} &gt;
                    </Text>
                  </Pressable>
                </View>

                <TextInput
                  accessibilityLabel={"Hometown"}
                  containerClassName="w-full"
                  placeholder={t('add_hometown', 'e.g. Bengaluru, Karnataka, India')}
                  value={hometown}
                  onChangeText={setHometown}
                  maxLength={120}
                  leftIcon={MapPin}
                  rightIcon={LocateFixed}
                  rightIconColor={colors.primary}
                  onRightIconPress={() => setShowLocationModal(true)}
                />

                {/* Location Shortcuts Row */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pe-4">
                  {/* 1. All Locations Picker trigger */}
                  <Pressable
                    onPress={() => setShowLocationModal(true)}
                    hitSlop={CHIP_HIT_SLOP}
                    accessibilityRole="button"
                    className={cn(CHIP_BASE, 'gap-2 border-transparent bg-secondary', 'active:opacity-70')}
                  >
                    <Icon as={MapPin} size={14} className="text-primary-ink" />
                    <Text className="text-xs font-bold text-primary-ink">
                      {t('choose_location', 'Select Country / State')}
                    </Text>
                  </Pressable>

                  {/* 2. Direct GPS auto-detect trigger */}
                  <Pressable
                    onPress={handleQuickGpsDetect}
                    disabled={isDetectingGps}
                    hitSlop={CHIP_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isDetectingGps, busy: isDetectingGps }}
                    className={cn(CHIP_BASE, 'gap-2 border-transparent bg-info-soft', 'active:opacity-70')}
                  >
                    {isDetectingGps ? (
                      <AppLoader variant="inline" />
                    ) : (
                      <Icon as={LocateFixed} size={14} className="text-info" />
                    )}
                    <Text className="text-xs font-bold text-info">
                      {isDetectingGps ? t('detecting', 'Detecting GPS...') : t('current_gps', 'Current GPS')}
                    </Text>
                  </Pressable>

                  {/* 3. Popular Cities */}
                  {HOMETOWN_QUICK_SUGGESTIONS.map((ht) => {
                    const cityName = ht.split(',')[0];
                    const isSelected = hometown === ht;
                    return (
                      <Pressable
                        key={ht}
                        onPress={() => handleSelectHometown(ht)}
                        hitSlop={CHIP_HIT_SLOP}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        className={cn(CHIP_BASE, isSelected ? CHIP_SELECTED : CHIP_IDLE, 'active:opacity-70')}
                      >
                        <Text className={cn('text-xs font-semibold', isSelected ? 'text-primary-foreground' : 'text-muted-foreground')}>
                          {cityName}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {profileSuccess && !profileSaveDone && <SuccessToast message={profileSuccess} />}

              <SubmitStatusButton
                status={profileSaveDone ? 'success' : profileSaving ? 'loading' : 'idle'}
                label={t('save_profile_changes', 'Save Profile Changes')}
                loadingLabel={t('saving_profile', 'Saving…')}
                successLabel={t('profile_saved', 'Profile Saved')}
                onPress={handleSaveProfile}
                disabled={profileSaving || profileSaveDone}
                color={brand.orange}
                textColor={brand.navy}
                icon={Save}
                className="mt-1"
              />
            </View>
          </EnterView>
        </ResponsiveContainer>
      </KeyboardAwareScrollView>

      {/* Photo Picker Options Bottom Sheet Modal */}
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
        visible={showPhotoOptions}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowPhotoOptions(false)}
      >
        <View className="flex-1 justify-end bg-navy/50">
          <Pressable accessibilityRole="button" accessibilityLabel={'Close'} className="absolute inset-0" onPress={() => setShowPhotoOptions(false)} />
          <View className="w-full max-w-[640px] self-center overflow-hidden rounded-t-3xl bg-popover">
            <SheetGrabHandle onClose={() => setShowPhotoOptions(false)} />
            <Text accessibilityRole="header" className="py-2 text-center text-lg font-bold tracking-tight text-foreground">
              {t('profile_photo_options', 'Update Profile Photo')}
            </Text>
            <View className="gap-3 px-4 pt-1" style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}>
              <View className="overflow-hidden rounded-2xl border border-border bg-card">
                {/* Option 1: Live Camera */}
                <Pressable
                  onPress={handleTakePhoto}
                  accessibilityRole="button"
                  className="min-h-[3.25rem] flex-row items-center gap-3 px-4 py-2.5 active:bg-muted"
                >
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
                    <Icon as={Camera} size={20} className="text-primary" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-semibold text-foreground">
                      {t('take_photo', 'Take photo')}
                    </Text>
                    <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                      {t('take_photo_desc', 'Capture an image with live camera')}
                    </Text>
                  </View>
                </Pressable>

                <View className="mx-4 h-px bg-border" />

                {/* Option 2: Gallery */}
                <Pressable
                  onPress={handleChooseFromGallery}
                  accessibilityRole="button"
                  className="min-h-[3.25rem] flex-row items-center gap-3 px-4 py-2.5 active:bg-muted"
                >
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-info-soft">
                    <Icon as={ImageIcon} size={20} className="text-info" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-semibold text-foreground">
                      {t('choose_from_gallery', 'Choose from Gallery')}
                    </Text>
                    <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                      {t('choose_from_gallery_desc', 'Select an existing image from your device')}
                    </Text>
                  </View>
                </Pressable>

                <View className="mx-4 h-px bg-border" />

                {/* Option 3: Upload from device */}
                <Pressable
                  onPress={handlePickDocument}
                  accessibilityRole="button"
                  className="min-h-[3.25rem] flex-row items-center gap-3 px-4 py-2.5 active:bg-muted"
                >
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-success-soft">
                    <Icon as={FileUp} size={20} className="text-success" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-semibold text-foreground">
                      {t('upload_from_device', 'Upload from device')}
                    </Text>
                    <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                      {t('upload_from_device_desc', 'Browse image files on device')}
                    </Text>
                  </View>
                </Pressable>

                <View className="mx-4 h-px bg-border" />

                {/* Option 4: Remove photo (Restore Default) */}
                <Pressable
                  onPress={handleRemovePhoto}
                  accessibilityRole="button"
                  className="min-h-[3.25rem] flex-row items-center gap-3 px-4 py-2.5 active:bg-danger-soft"
                >
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-danger-soft">
                    <Icon as={Trash2} size={20} className="text-danger" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-semibold text-danger">
                      {t('remove_photo', 'Remove photo')}
                    </Text>
                    <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                      {t('remove_photo_desc', 'Remove custom photo and use default avatar')}
                    </Text>
                  </View>
                </Pressable>
              </View>

              {/* Cancel */}
              <Pressable
                onPress={() => setShowPhotoOptions(false)}
                accessibilityRole="button"
                className="min-h-touch items-center justify-center rounded-xl active:bg-muted"
              >
                <Text className="text-sm font-semibold text-muted-foreground">
                  {t('cancel', 'Cancel')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Email Verification OTP Modal */}
      <ContactChangeWizardModal
        visible={wizardVisible}
        type={wizardType}
        onClose={() => setWizardVisible(false)}
        onSuccess={async (payload) => {
          setWizardVisible(false);
          const formData = new FormData() as any;
          if (payload.email) {
            formData.append('email', payload.email);
            formData.append('emailOtp', payload.emailOtp);
          } else {
            formData.append('phone', payload.phone);
            formData.append('phoneOtp', payload.phoneOtp);
          }
          formData.append('updateAuthToken', payload.updateAuthToken);
          
          const res = await dispatch(updateProfileThunk(formData) as any);
          if (res.meta.requestStatus === 'fulfilled') {
            setProfileSuccess(t('profile_updated', 'Profile updated successfully!'));
            setTimeout(() => setProfileSuccess(null), 2000);
          } else {
            Alert.alert('Error', (res.payload as any)?.message || 'Failed to update profile');
          }
        }}
      />

      {/* Role Switch Modal */}
      <RoleSwitchModal
        visible={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
      />

      {/* Organisation Switch Modal */}
      <OrgSwitchModal
        visible={orgModalOpen}
        onClose={() => setOrgModalOpen(false)}
        activeCommunity={dynamicCommunity}
        onSelectCommunity={() => {}}
      />

      {/* Villa Switch Modal */}
      <VillaSwitchModal
        visible={villaModalOpen}
        onClose={() => setVillaModalOpen(false)}
        activeVilla={dynamicUnit}
        onSelectVilla={() => {}}
      />

      {/* Self-Service Read-Only Unit Details & Members Modal */}
      <MyUnitDetailsModal
        visible={myUnitDetailsOpen}
        onClose={() => setMyUnitDetailsOpen(false)}
        activeUnitNumber={dynamicUnit}
      />

      {/* Assignment Switch Modal */}
      <AssignmentSwitchModal
        visible={assignmentModalOpen}
        onClose={() => setAssignmentModalOpen(false)}
      />

      {/* Location Picker Modal */}
      <LocationPickerModal
        visible={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        currentValue={hometown}
        onSelectLocation={handleSelectHometown}
      />
    </ScreenShell>
  );
}
