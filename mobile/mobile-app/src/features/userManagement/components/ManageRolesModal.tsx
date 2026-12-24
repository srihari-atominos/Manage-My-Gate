import React, { useState, useEffect } from 'react';
import { View, ScrollView, Modal, Pressable } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Key, Check } from 'lucide-react-native';
import { Button } from '@/components/common/Button';
import { UserData } from '../services/userService';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useTheme, useResponsive } from '@/lib/theme';

interface ManageRolesModalProps {
  visible: boolean;
  user: UserData | null;
  unit?: any | null;
  onClose: () => void;
  onSave: (userId: string, roles: string[]) => Promise<void>;
  availableRoles: string[];
}

export const ManageRolesModal: React.FC<ManageRolesModalProps> = ({
  visible,
  user,
  unit,
  onClose,
  onSave,
  availableRoles,
}) => {
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const { colors } = useTheme();
  const { sheetMaxWidth } = useResponsive();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible && user) {
      if (unit && unit.role) {
        setSelectedRoles(typeof unit.role === 'string' ? unit.role.split(',').map((r: string) => r.trim()) : [unit.role]);
      } else if (user.role) {
        setSelectedRoles(typeof user.role === 'string' ? user.role.split(',').map((r: string) => r.trim()) : [user.role]);
      } else {
        setSelectedRoles([]);
      }
    }
  }, [visible, user, unit]);

  if (!user) return null;

  const toggleRoleSelect = (roleName: string) => {
    if (selectedRoles.includes(roleName)) {
      setSelectedRoles(selectedRoles.filter((r) => r !== roleName));
    } else {
      setSelectedRoles([...selectedRoles, roleName]);
    }
  };

  const handleSave = async () => {
    const userId = user.id || user._id || '';
    if (!userId) return;
    setSubmitting(true);
    try {
      await onSave(userId, selectedRoles);
      onClose();
    } catch (err) {
      console.error('Failed to save roles:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent statusBarTranslucent={true} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingContainer
        style={{ flex: 1 }}
      >
        <View className="flex-1 justify-end" style={{ backgroundColor: colors.overlay }}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Close'} className="flex-1" onPress={onClose} />
          <View
            className="max-h-[85%] w-full self-center rounded-t-3xl bg-popover px-5 pt-4 shadow-2xl"
            style={{ maxWidth: sheetMaxWidth, paddingBottom: Math.max(insets.bottom, 16) }}
          >
            {/* Header */}
            <View className="mb-4 flex-row items-center justify-between gap-3 border-b border-border/60 pb-4">
              <View className="min-w-0 flex-1 flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <Icon as={Key} size={18} className="text-primary" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text
                    accessibilityRole="header"
                    className="text-start text-lg font-bold tracking-tight text-foreground"
                    numberOfLines={1}
                  >
                    Manage Access Roles
                  </Text>
                  <Text className="text-start text-xs font-medium text-muted-foreground" numberOfLines={1}>
                    User: {user?.name || ''} {unit ? `(Unit ${unit.villaNumber})` : ''}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={onClose}
                hitSlop={8}
                className="h-9 w-9 items-center justify-center rounded-full bg-muted active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Icon as={X} size={18} className="text-muted-foreground" />
              </Pressable>
            </View>

            {/* Multi-Role Selection List */}
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }} className="mb-4">
              <Text className="mb-3 text-start text-xs font-semibold text-muted-foreground">
                Select user access roles:
              </Text>

              {availableRoles.length === 0 ? (
                <Text className="py-4 text-start text-xs font-medium text-muted-foreground">
                  No roles defined in the system.
                </Text>
              ) : (
                availableRoles.map((roleName) => {
                  const isSelected = selectedRoles.includes(roleName);
                  return (
                    <Pressable
                      key={roleName}
                      onPress={() => toggleRoleSelect(roleName)}
                      className={cn(
                        'mb-2 min-h-[3.25rem] flex-row items-center justify-between gap-3 rounded-xl border px-4 py-3 active:opacity-80',
                        isSelected ? 'border-primary bg-primary/10' : 'border-border bg-card'
                      )}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isSelected }}
                    >
                      <Text className="min-w-0 flex-1 text-start text-sm font-semibold text-foreground">
                        {roleName}
                      </Text>

                      <View
                        className={cn(
                          'h-5 w-5 items-center justify-center rounded-md border',
                          isSelected ? 'border-primary bg-primary' : 'border-input bg-card'
                        )}
                      >
                        {isSelected ? <Check size={14} color={colors.onPrimary} strokeWidth={3} /> : null}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>

            {/* Footer Actions */}
            <View className="flex-row items-center justify-end gap-3 border-t border-border/60 pt-4">
              <Button variant="outline" onPress={onClose} disabled={submitting}>
                Cancel
              </Button>
              <Button variant="default" onPress={handleSave} loading={submitting}>
                Save Roles
              </Button>
            </View>
          </View>
        </View>
      </KeyboardAvoidingContainer>
    </Modal>
  );
};

export default ManageRolesModal;
