import { Icon } from '@/components/ui/icon';
import React, { useState, useEffect } from 'react';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import { View, Modal, Pressable, Image, Alert, ScrollView, Platform, ActionSheetIOS } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Camera, X, User as UserIcon, Check, Heart, ImageIcon, FileUp, Trash2 } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { updateProfileThunk, User } from '@/src/features/auth/store/authSlice';
import { SheetGrabHandle } from '@/components/ui/SheetGrabHandle';
import { ThemeToggleSwitch } from '@/components/settings/ThemeToggleSwitch';
import { useSettings } from '@/src/features/settings/hooks/useSettings';
import { getImageUrl } from '@/src/utils/imageUrl';
import { useTheme } from '@/lib/theme/useTheme';
import { contentWidth } from '@/lib/theme/tokens';

export interface EditProfileModalProps {
  visible: boolean;
  onClose: () => void;
  user: User | null;
  userPulse?: any;
  userInterests?: string[];
  masterInterests?: any[];
  onCreatePulse?: () => void;
  onSaveInterests?: (interests: string[]) => void;
  t?: (key: string, fallback?: string) => string;
}

export const EditProfileModal = ({
  visible,
  onClose,
  user,
  userPulse,
  userInterests = [],
  masterInterests = [],
  onCreatePulse,
  onSaveInterests,
  t,
}: EditProfileModalProps) => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { themeMode, setThemeMode } = useSettings();
  const translate = t || ((_, fb) => fb || '');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [showPhotoOptions, setShowPhotoOptions] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (visible && user) {
      const uAny = user as any;
      const initialName = user.name || user.username || uAny.fullName || (user.email ? user.email.split('@')[0] : '');
      const initialEmail = user.email || uAny.emailAddress || '';
      const initialPhone = user.phone || uAny.phoneNumber || uAny.mobile || '';
      const initialAvatar = user.avatar || uAny.avatarUrl || null;

      setUsername(initialName);
      setEmail(initialEmail);
      setPhone(initialPhone);
      setAvatarUri(initialAvatar);
    }
    if (visible && userInterests) {
      setSelectedInterests(userInterests);
    }
  }, [user, userInterests, visible]);

  // Launch Camera to take photo
  const handleTakePhoto = async () => {
    setShowPhotoOptions(false);
    try {
      const permResult = await ImagePicker.requestCameraPermissionsAsync();
      if (!permResult.granted) {
        Alert.alert('Camera Access Needed', 'Camera access is needed to take a profile photo.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setAvatarUri(result.assets[0].uri);
      }
    } catch (err) {
      console.warn('Error capturing photo:', err);
    }
  };

  // Choose from Gallery
  const handleChooseFromGallery = async () => {
    setShowPhotoOptions(false);
    try {
      const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permResult.granted) {
        Alert.alert('Permission Required', 'Photo library access is needed to select a profile photo.');
        return;
      }
      if (!(await confirmPickerDisclosure('photo'))) return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setAvatarUri(result.assets[0].uri);
      }
    } catch (err) {
      console.warn('Error picking image:', err);
    }
  };

  // Choose from Device files
  const handlePickDocument = async () => {
    setShowPhotoOptions(false);
    try {
      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/jpeg,image/png,image/webp';
        input.onchange = (e: any) => {
          const file = e.target.files?.[0];
          if (file) {
            const objectUrl = URL.createObjectURL(file);
            setAvatarUri(objectUrl);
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
        setAvatarUri(result.assets[0].uri);
      }
    } catch (err) {
      console.warn('Error picking document file:', err);
    }
  };

  // Remove photo and restore default
  const handleRemovePhoto = () => {
    setShowPhotoOptions(false);
    setAvatarUri(null);
  };

  // Show photo source picker
  const handleChangePhoto = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', 'Take Photo', 'Choose from Gallery', 'Upload from device', 'Remove photo'],
          destructiveButtonIndex: 4,
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) handleTakePhoto();
          else if (buttonIndex === 2) handleChooseFromGallery();
          else if (buttonIndex === 3) handlePickDocument();
          else if (buttonIndex === 4) handleRemovePhoto();
        }
      );
    } else {
      setShowPhotoOptions(true);
    }
  };

  const toggleInterest = (id: string) => {
    if (selectedInterests.includes(id)) {
      setSelectedInterests(selectedInterests.filter((item) => item !== id));
    } else {
      if (selectedInterests.length >= 5) {
        Alert.alert('Limit Reached', 'You can select up to 5 community interests.');
        return;
      }
      setSelectedInterests([...selectedInterests, id]);
    }
  };

  const handleSave = async () => {
    if (!username.trim()) {
      Alert.alert('Validation Error', 'Please enter your name.');
      return;
    }
    setIsSaving(true);
    try {
      const res = await dispatch(
        updateProfileThunk({
          username: username.trim(),
          name: username.trim(),
          email: email.trim(),
          phone: phone.trim(),
          avatar: avatarUri || undefined,
          removeAvatar: avatarUri === null,
        }) as any
      );
      if (res.meta?.requestStatus === 'fulfilled') {
        if (onSaveInterests) {
          onSaveInterests(selectedInterests);
        }
        Alert.alert(
          translate('success', 'Success'),
          translate('profile_updated', 'Profile updated successfully!')
        );
        onClose();
      } else {
        const msg = res.payload || 'Failed to update profile';
        Alert.alert(translate('error', 'Error'), String(msg));
      }
    } catch (err: any) {
      Alert.alert(translate('error', 'Error'), err?.message || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  if (!visible) return null;

  // Sheets stay full width on phones and are capped and centred on tablets.
  const sheetFrame = { maxWidth: contentWidth.sheet, width: '100%', alignSelf: 'center' } as const;

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent statusBarTranslucent={true} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingContainer
        style={{ flex: 1, backgroundColor: colors.overlay }}
        className="flex-1 justify-end"
      >
        <Pressable accessibilityRole="button" accessibilityLabel={'Close'} className="absolute inset-0" onPress={onClose} />

        <View className="overflow-hidden rounded-t-3xl bg-popover shadow-2xl" style={[sheetFrame, { maxHeight: '88%' }]}>
          {/* Grab Handle */}
          <SheetGrabHandle onClose={onClose} />

          {/* Header */}
          <View className="flex-row items-center justify-between gap-3 border-b border-border px-4 pb-3">
            <Text accessibilityRole="header" numberOfLines={1} className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
              {translate('edit_profile', 'Edit Profile')}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Close"
              className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted active:opacity-70"
            >
              <Icon as={X} size={18} className="text-foreground" />
            </Pressable>
          </View>

          {/* Scrollable Form */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Avatar with Camera/Gallery option */}
            <View className="items-center py-6">
              <Pressable
                onPress={handleChangePhoto}
                className="relative active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel={translate('change_photo', 'Change Photo')}
              >
                <View className="h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-secondary">
                  {avatarUri ? (
                    <Image accessible={false} source={{ uri: getImageUrl(avatarUri) }} className="h-full w-full" />
                  ) : (
                    <Icon as={UserIcon} size={40} className="text-muted-foreground" />
                  )}
                </View>
                <View className="absolute -bottom-0.5 -right-0.5 h-8 w-8 items-center justify-center rounded-full border-2 border-popover bg-primary">
                  <Icon as={Camera} size={14} className="text-primary-foreground" />
                </View>
              </Pressable>
              <Pressable onPress={handleChangePhoto} hitSlop={10} accessibilityRole="button" className="mt-2 active:opacity-70 min-h-[2.75rem] justify-center">
                <Text className="text-xs font-bold text-primary-ink">
                  {translate('change_photo', 'Change Photo')}
                </Text>
              </Pressable>
            </View>

            {/* Personal Info Fields: grouped card */}
            <View className="gap-6 px-4">
              <View className="gap-2">
                <Text className="px-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">
                  Personal Information
                </Text>

                <View className="overflow-hidden rounded-3xl bg-card border border-border shadow-sm">
                  {/* Full Name */}
                  <View className="px-4 pb-1 pt-3">
                    <Text className="text-2xs font-semibold text-muted-foreground">
                      {translate('full_name', 'Full Name')}
                    </Text>
                    <Input
                      value={username}
                      onChangeText={setUsername}
                      placeholder="e.g. Naveen Vijayakumar"
                      className="h-11 border-0 bg-transparent px-0 text-sm text-foreground"
                    />
                  </View>
                  <View className="mx-4 h-px bg-border" />

                  {/* Email */}
                  <View className="px-4 pb-1 pt-3">
                    <Text className="text-2xs font-semibold text-muted-foreground">
                      {translate('email_address', 'Email Address')}
                    </Text>
                    <Input
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      placeholder="e.g. nahom@gmail.com"
                      className="h-11 border-0 bg-transparent px-0 text-sm text-foreground"
                    />
                  </View>
                  <View className="mx-4 h-px bg-border" />

                  {/* Phone */}
                  <View className="px-4 pb-1 pt-3">
                    <Text className="text-2xs font-semibold text-muted-foreground">
                      {translate('phone_number', 'Phone Number')}
                    </Text>
                    <Input
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                      placeholder="e.g. +91 9876543210"
                      className="h-11 border-0 bg-transparent px-0 text-sm text-foreground"
                    />
                  </View>
                </View>
              </View>

              {/* Appearance: Theme Mode */}
              <View className="gap-2">
                <Text className="px-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">
                  {translate('appearance_language', 'Appearance')}
                </Text>
                <View className="overflow-hidden rounded-3xl bg-card border border-border shadow-sm">
                  <ThemeToggleSwitch
                    themeMode={themeMode}
                    onSelectMode={setThemeMode}
                    t={t}
                  />
                </View>
              </View>

              {/* Interest Chips */}
              {masterInterests.length > 0 ? (
                <View className="gap-2">
                  <View className="flex-row items-center gap-2 px-1">
                    <Icon as={Heart} size={14} className="text-primary" />
                    <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                      Interests ({selectedInterests.length}/5)
                    </Text>
                  </View>

                  <View className="flex-row flex-wrap gap-2">
                    {masterInterests.map((item) => {
                      const isSelected = selectedInterests.includes(item.id);
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => toggleInterest(item.id)}
                          hitSlop={{ top: 4, bottom: 4 }}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: isSelected }}
                          className={`min-h-[2.25rem] flex-row items-center gap-2 rounded-full border px-4 ${
                            isSelected
                              ? 'border-primary bg-primary'
                              : 'border-border bg-card active:bg-muted'
                          }`}
                        >
                          <Text className="text-xs">{item.emoji}</Text>
                          <Text
                            className={`text-xs font-semibold ${
                              isSelected ? 'font-bold text-primary-foreground' : 'text-muted-foreground'
                            }`}
                          >
                            {item.name}
                          </Text>
                          {isSelected && <Icon as={Check} size={12} className="text-primary-foreground" />}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* Save Button */}
              <Button
                onPress={handleSave}
                loading={isSaving}
                leftIcon={Check}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {isSaving ? translate('saving', 'Saving...') : translate('save_changes', 'Save Changes')}
              </Button>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingContainer>

      {/* Photo Source Picker Overlay */}
      {showPhotoOptions && (
        <View className="absolute inset-0 z-50 justify-end" style={{ backgroundColor: colors.overlay }}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Close'} className="absolute inset-0" onPress={() => setShowPhotoOptions(false)} />
          <View className="overflow-hidden rounded-t-3xl bg-popover shadow-2xl" style={sheetFrame}>
            <SheetGrabHandle onClose={() => setShowPhotoOptions(false)} />
            <Text accessibilityRole="header" className="py-2 text-center text-lg font-bold tracking-tight text-foreground">
              Change Profile Photo
            </Text>
            <View className="gap-3 px-4 pb-4 pt-2">
              <View className="overflow-hidden rounded-3xl bg-muted">
                <Pressable
                  onPress={handleTakePhoto}
                  accessibilityRole="button"
                  className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-border/60"
                >
                  <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card">
                    <Icon as={Camera} size={20} className="text-primary" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-semibold text-foreground">Take Photo</Text>
                    <Text className="mt-0.5 text-xs font-medium text-muted-foreground">Capture with camera</Text>
                  </View>
                </Pressable>
                <View className="mx-4 h-px bg-border" />
                <Pressable
                  onPress={handleChooseFromGallery}
                  accessibilityRole="button"
                  className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-border/60"
                >
                  <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card">
                    <Icon as={ImageIcon} size={20} className="text-primary" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-semibold text-foreground">Choose from Gallery</Text>
                    <Text className="mt-0.5 text-xs font-medium text-muted-foreground">Select from saved photos</Text>
                  </View>
                </Pressable>
                <View className="mx-4 h-px bg-border" />
                <Pressable
                  onPress={handlePickDocument}
                  accessibilityRole="button"
                  className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-border/60"
                >
                  <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card">
                    <Icon as={FileUp} size={20} className="text-primary" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-semibold text-foreground">Upload from device</Text>
                    <Text className="mt-0.5 text-xs font-medium text-muted-foreground">Browse image files on device</Text>
                  </View>
                </Pressable>
                <View className="mx-4 h-px bg-border" />
                <Pressable
                  onPress={handleRemovePhoto}
                  accessibilityRole="button"
                  className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-border/60"
                >
                  <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-soft">
                    <Icon as={Trash2} size={20} className="text-danger" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-semibold text-danger">Remove photo</Text>
                    <Text className="mt-0.5 text-xs font-medium text-muted-foreground">Remove custom photo and use default</Text>
                  </View>
                </Pressable>
              </View>

              <Pressable
                onPress={() => setShowPhotoOptions(false)}
                accessibilityRole="button"
                className="min-h-touch items-center justify-center rounded-full bg-secondary active:opacity-85"
              >
                <Text className="text-sm font-bold text-secondary-foreground">Cancel</Text>
              </Pressable>
            </View>
            <View style={{ height: Math.max(insets.bottom, 8) }} />
          </View>
        </View>
      )}
    </Modal>
  );
};

export default EditProfileModal;
