import React, { useState, useEffect } from 'react';
import { View, Modal, Pressable, ScrollView, Alert } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, User as UserIcon, Mail } from 'lucide-react-native';
import { UserData } from '../services/userService';
import { TextInput } from '@/components/forms/TextInput';
import { Button } from '@/components/common/Button';
import { useTranslation } from '@/src/utils/i18n';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useTheme, useResponsive } from '@/lib/theme';

interface EditUserModalProps {
  visible: boolean;
  user: UserData | null;
  onClose: () => void;
  onSave: (userId: string, data: { name: string; phone: string }) => Promise<void>;
}

export function EditUserModal({ visible, user, onClose, onSave }: EditUserModalProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { sheetMaxWidth } = useResponsive();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    if (!name.trim()) {
      Alert.alert('Error', 'Name is required.');
      return;
    }
    
    setIsSaving(true);
    try {
      const userId = user.id || user._id || '';
      await onSave(userId, { name, phone });
      onClose();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update user profile.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!user) return null;

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent statusBarTranslucent={true} animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingContainer
        style={{ flex: 1 }}
      >
        <View className="flex-1 justify-end" style={{ backgroundColor: colors.overlay }}>
          <View
            className="max-h-[90%] w-full self-center rounded-t-3xl bg-popover shadow-2xl"
            style={{ maxWidth: sheetMaxWidth }}
          >
            {/* Header */}
            <View className="flex-row items-center justify-between gap-3 border-b border-border/60 px-5 py-4">
              <View className="min-w-0 flex-1 flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <Icon as={UserIcon} size={18} className="text-primary" />
                </View>
                <Text
                  accessibilityRole="header"
                  className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground"
                  numberOfLines={1}
                >
                  Edit Profile
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={8}
                className="h-9 w-9 items-center justify-center rounded-full bg-muted active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="Close modal"
              >
                <Icon as={X} size={18} className="text-muted-foreground" />
              </Pressable>
            </View>

            {/* Form Body */}
            <ScrollView className="px-5 pt-5" contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">

              {/* Readonly Email */}
              <View className="mb-5">
                <Text className="mb-2 text-micro font-bold uppercase tracking-widest text-muted-foreground">{t('email_label', 'Email Address')}</Text>
                <View className="min-h-[3.25rem] flex-row items-center gap-3 rounded-xl bg-muted px-4">
                  <Icon as={Mail} size={16} className="text-muted-foreground" />
                  <Text className="min-w-0 flex-1 text-sm font-medium text-muted-foreground" numberOfLines={1}>{user.email}</Text>
                </View>
                <Text className="mt-2 text-2xs font-medium text-muted-foreground">Email cannot be changed.</Text>
              </View>

              {/* Name Input */}
              <View className="mb-5">
                <Text className="mb-2 text-xs font-semibold text-foreground">{t('name_label', 'Full Name')} <Text className="text-xs font-semibold text-danger">*</Text></Text>
                <TextInput
                  accessibilityLabel={t('name_label', 'Full Name')}
                  value={name}
                  onChangeText={setName}
                  placeholder={t('enter_name', 'Enter full name')}
                  autoCapitalize="words"
                />
              </View>

              {/* Phone Input */}
              <View className="mb-2">
                <Text className="mb-2 text-xs font-semibold text-foreground">{t('phone_label', 'Phone Number')}</Text>
                <TextInput
                  accessibilityLabel={t('phone_label', 'Phone Number')}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder={t('enter_phone', 'Enter phone number')}
                  keyboardType="phone-pad"
                />
              </View>
            </ScrollView>

            {/* Footer */}
            <View
              className="border-t border-border/60 px-5 pt-4"
              style={{ paddingBottom: Math.max(insets.bottom, 16) }}
            >
              <Button
                variant="default"
                size="lg"
                onPress={handleSave}
                isLoading={isSaving}
                className="w-full"
              >
                {t('save_changes', 'Save Changes')}
              </Button>
            </View>
          </View>
        </View>
      </KeyboardAvoidingContainer>
    </Modal>
  );
}
