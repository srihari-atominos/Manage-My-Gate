import React from 'react';
import { View, Modal, TouchableOpacity, ScrollView, Image } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from 'expo-router';
import { Home, X, Settings, Mail, Building2, ChevronRight, Users, Sparkles, ShieldCheck } from 'lucide-react-native';
import { useAuth } from '../../src/features/auth/hooks/useAuth';
import { useSettings } from '@/src/features/settings/hooks/useSettings';
import { ThemeToggleSwitch } from '@/components/settings/ThemeToggleSwitch';
import { getImageUrl } from '@/src/utils/imageUrl';
import { useTranslation } from '@/src/utils/i18n';

interface ProfileModalProps {
  visible: boolean;
  onClose: () => void;
  unitName?: string;
  communityName?: string;
  onOpenOrgModal?: () => void;
  onOpenRoleModal?: () => void;
  onOpenVillaModal?: () => void;
  onOpenSettings?: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  visible,
  onClose,
  unitName,
  communityName,
  onOpenOrgModal,
  onOpenRoleModal,
  onOpenVillaModal,
  onOpenSettings,
}) => {
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useTranslation();
  const userAny = user as any;

  const dynamicUnit = userAny?.villaNumber || userAny?.activeVillaNumber || userAny?.unitNumber || unitName || 'No Unit Assigned';
  const dynamicCommunity = React.useMemo(() => {
    if (communityName) return communityName;

    const userOrg =
      userAny?.organizationName ||
      userAny?.activeOrganizationName ||
      userAny?.orgName ||
      userAny?.communityName ||
      userAny?.communityOrg ||
      userAny?.organization?.name;

    if (userOrg) return userOrg;

    const workspaces = userAny?.availableWorkspaces || [];
    if (Array.isArray(workspaces) && workspaces.length > 0 && workspaces[0]?.name) {
      return workspaces[0].name;
    }

    return 'Community Workspace';
  }, [communityName, userAny]);
  const dynamicRole = user?.role || (userAny?.roles && userAny?.roles.length > 0 ? userAny?.roles[0] : 'Member');

  const roleLower = ((user?.role || (Array.isArray(user?.roles) ? user?.roles[0] : '') || '') as string).toLowerCase();
  const isResidentRole = /resident|tenant|owner|family/i.test(roleLower);

  const workspaces = (userAny?.availableWorkspaces || []) as any[];
  const hasMultipleOrgs = Array.isArray(workspaces) && workspaces.length > 1;

  const activeOrgId = userAny?.activeOrgId || userAny?.orgId;
  const currentWs = Array.isArray(workspaces)
    ? workspaces.find((w: any) => {
        const wId = w.orgId || w._id || w.id;
        return activeOrgId && wId ? wId.toString() === activeOrgId.toString() : false;
      })
    : null;

  const userRoles = React.useMemo(() => {
    if (currentWs?.roles && Array.isArray(currentWs.roles) && currentWs.roles.length > 0) {
      return Array.from(new Set(currentWs.roles.filter((r: any): r is string => Boolean(r && typeof r === 'string'))));
    }
    if (userAny?.roles && Array.isArray(userAny.roles) && userAny.orgId === activeOrgId) {
      return Array.from(new Set(userAny.roles.filter((r: any): r is string => Boolean(r && typeof r === 'string'))));
    }
    return user?.role ? [user.role] : [];
  }, [currentWs, userAny, activeOrgId, user?.role]);
  const hasMultipleRoles = userRoles.length > 1;

  const accessibleUnits = isResidentRole && Array.isArray(userAny?.accessibleUnits) ? userAny.accessibleUnits : [];
  const hasMultipleUnits = isResidentRole && accessibleUnits.length > 1;

  const hasAnyContextSwitcher = (onOpenOrgModal && hasMultipleOrgs) || (onOpenRoleModal && hasMultipleRoles) || (onOpenVillaModal && hasMultipleUnits);

  const { themeMode, setThemeMode } = useSettings();
  const userAvatar = user?.avatar || userAny?.avatarUrl;
  const resolvedAvatarUrl = userAvatar ? getImageUrl(userAvatar) : null;

  const avatarLetter = React.useMemo(() => {
    if (user?.name) return user.name.charAt(0).toUpperCase();
    if (user?.email) return user.email.charAt(0).toUpperCase();
    return 'U';
  }, [user]);

  const handleOpenSettings = () => {
    onClose();
    setTimeout(() => {
      if (onOpenSettings) {
        onOpenSettings();
      } else {
        router.push('/(resident)/settings' as any);
      }
    }, 120);
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 bg-black/60 justify-center items-center p-4">
        <View className="bg-card border border-border rounded-3xl w-full max-w-sm p-5 shadow-xl gap-4">
          {/* Header Bar */}
          <View className="flex-row justify-between items-center pb-2.5 border-b border-border/80">
            <Text className="text-base font-bold text-foreground">{t('account', 'Account')}</Text>
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.7}
              className="h-11 w-11 items-center justify-center rounded-full bg-secondary active:bg-muted"
              accessibilityRole="button"
              accessibilityLabel={t('close', 'Close')}
            >
              <X size={16} className="text-muted-foreground" />
            </TouchableOpacity>
          </View>

          <ScrollView className="max-h-[520px]" showsVerticalScrollIndicator={false}>
            <View className="gap-4">
              {/* 1. User Profile Header Card */}
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  router.navigate('/(resident)/profile' as any);
                }}
                activeOpacity={0.8}
                className="items-center bg-primary/10 border border-primary/25 rounded-2xl p-4 gap-1.5 shadow-xs active:bg-primary/20"
                accessibilityRole="button"
                accessibilityLabel="Edit Profile"
              >
                {resolvedAvatarUrl ? (
                  <Image
                    source={{ uri: resolvedAvatarUrl }}
                    className="size-14 rounded-full border-2 border-primary/40 shadow-xs"
                  />
                ) : (
                  <View className="size-14 rounded-full bg-primary/20 items-center justify-center border-2 border-primary/40 shadow-xs">
                    <Text className="text-primary font-black text-xl">{avatarLetter}</Text>
                  </View>
                )}

                <Text className="text-base font-extrabold text-foreground text-center">
                  {user?.name || (user?.email ? user.email.split('@')[0] : 'User')}
                </Text>

                <View className="flex-row items-center gap-1">
                  <Mail size={12} className="text-muted-foreground" />
                  <Text className="text-xs text-muted-foreground text-center">{user?.email || ''}</Text>
                </View>

                <View className="flex-row gap-2 mt-1">
                  {isResidentRole && dynamicUnit && dynamicUnit !== 'No Unit Assigned' ? (
                    <View className="bg-primary/15 px-2.5 py-0.5 rounded-full border border-primary/30">
                      <Text className="text-primary text-[10px] font-bold">
                        {dynamicUnit}
                      </Text>
                    </View>
                  ) : null}
                  <View className="bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/25">
                    <Text className="text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                      {dynamicRole}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>

              {/* Theme Mode Toggle (Light - Auto - Dark) */}
              <View className="gap-1.5">
                <Text className="text-[11px] font-bold text-muted-foreground uppercase px-1">
                  {t('theme_mode', 'Theme Mode')}
                </Text>
                <ThemeToggleSwitch
                  themeMode={themeMode}
                  onSelectMode={setThemeMode}
                  t={t}
                />
              </View>

              {/* 2. Context Switchers Section (Only rendered if user has switchable contexts) */}
              {hasAnyContextSwitcher && (
                <View className="gap-2">
                  <Text className="text-[11px] font-bold text-muted-foreground uppercase px-1">
                    {t('context_switchers', 'Context Switchers')}
                  </Text>

                  {/* Switch Community (Only if user has multiple orgs) */}
                  {onOpenOrgModal && hasMultipleOrgs && (
                    <TouchableOpacity
                      onPress={() => {
                        onClose();
                        setTimeout(() => {
                          if (onOpenOrgModal) onOpenOrgModal();
                        }, 250);
                      }}
                      activeOpacity={0.7}
                      className="bg-card border border-border/80 rounded-xl p-3 flex-row items-center justify-between active:bg-secondary/50 shadow-xs"
                    >
                      <View className="flex-row items-center gap-3">
                        <View className="bg-indigo-500/10 border border-indigo-500/20 p-2 rounded-lg">
                          <Building2 size={16} color="#6366f1" />
                        </View>
                        <View>
                          <Text className="text-xs font-bold text-foreground">{t('switch_community', 'Switch Community')}</Text>
                          <Text className="text-[10px] text-muted-foreground">{dynamicCommunity}</Text>
                        </View>
                      </View>
                      <ChevronRight size={15} className="text-muted-foreground" />
                    </TouchableOpacity>
                  )}

                  {/* Switch Role (Only if user has multiple roles in active org) */}
                  {onOpenRoleModal && hasMultipleRoles && (
                    <TouchableOpacity
                      onPress={() => {
                        onClose();
                        setTimeout(() => {
                          if (onOpenRoleModal) onOpenRoleModal();
                        }, 250);
                      }}
                      activeOpacity={0.7}
                      className="bg-card border border-border/80 rounded-xl p-3 flex-row items-center justify-between active:bg-secondary/50 shadow-xs"
                    >
                      <View className="flex-row items-center gap-3">
                        <View className="bg-primary/10 border border-primary/20 p-2 rounded-lg">
                          <ShieldCheck size={16} color="#03A9F4" />
                        </View>
                        <View>
                          <Text className="text-xs font-bold text-foreground">{t('switch_role', 'Switch Role Context')}</Text>
                          <Text className="text-[10px] text-muted-foreground">{dynamicRole}</Text>
                        </View>
                      </View>
                      <ChevronRight size={15} className="text-muted-foreground" />
                    </TouchableOpacity>
                  )}

                  {/* Switch Villa Unit (Only for Resident roles with multiple assigned units) */}
                  {onOpenVillaModal && hasMultipleUnits && (
                    <TouchableOpacity
                      onPress={() => {
                        onClose();
                        setTimeout(() => {
                          if (onOpenVillaModal) onOpenVillaModal();
                        }, 250);
                      }}
                      activeOpacity={0.7}
                      className="bg-card border border-border/80 rounded-xl p-3 flex-row items-center justify-between active:bg-secondary/50 shadow-xs"
                    >
                      <View className="flex-row items-center gap-3">
                        <View className="bg-emerald-500/10 border border-emerald-500/20 p-2 rounded-lg">
                          <Home size={16} color="#10b981" />
                        </View>
                        <View>
                          <Text className="text-xs font-bold text-foreground">{t('switch_unit', 'Switch Villa Unit')}</Text>
                          <Text className="text-[10px] text-muted-foreground">{dynamicUnit}</Text>
                        </View>
                      </View>
                      <ChevronRight size={15} className="text-muted-foreground" />
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* 3. Community & Directory Section */}
              <View className="gap-2">
                <Text className="text-[11px] font-bold text-muted-foreground uppercase px-1">
                  {t('community_directory', 'Community & Directory')}
                </Text>

                {/* Community Directory */}
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    router.push('/(resident)/directory' as any);
                  }}
                  activeOpacity={0.7}
                  className="bg-card border border-border/80 rounded-xl p-3 flex-row items-center justify-between active:bg-secondary/50 shadow-xs"
                >
                  <View className="flex-row items-center gap-3">
                    <View className="bg-emerald-500/10 border border-emerald-500/20 p-2 rounded-lg">
                      <Users size={16} color="#10b981" />
                    </View>
                    <View>
                      <Text className="text-xs font-bold text-foreground">{t('community_directory', 'Community Directory')}</Text>
                      <Text className="text-[10px] text-muted-foreground">Find residents, security & staff</Text>
                    </View>
                  </View>
                  <ChevronRight size={15} className="text-muted-foreground" />
                </TouchableOpacity>

                {/* All Community Notes */}
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    router.push('/(resident)/notes' as any);
                  }}
                  activeOpacity={0.7}
                  className="bg-card border border-border/80 rounded-xl p-3 flex-row items-center justify-between active:bg-secondary/50 shadow-xs"
                >
                  <View className="flex-row items-center gap-3">
                    <View className="bg-pink-500/10 border border-pink-500/20 p-2 rounded-lg">
                      <Sparkles size={16} color="#ec4899" />
                    </View>
                    <View>
                      <Text className="text-xs font-bold text-foreground">All Community Notes</Text>
                      <Text className="text-[10px] text-muted-foreground">View 24h status notes & publish</Text>
                    </View>
                  </View>
                  <ChevronRight size={15} className="text-muted-foreground" />
                </TouchableOpacity>
              </View>

              {/* 4. Preferences Section */}
              <View className="gap-2">
                <Text className="text-[11px] font-bold text-muted-foreground uppercase px-1">
                  {t('preferences', 'Preferences')}
                </Text>

                <TouchableOpacity
                  onPress={handleOpenSettings}
                  activeOpacity={0.7}
                  className="bg-card border border-border/80 rounded-xl p-3 flex-row items-center justify-between active:bg-secondary/50 shadow-xs"
                  accessibilityRole="button"
                  accessibilityLabel="App Settings"
                >
                  <View className="flex-row items-center gap-3">
                    <Settings size={16} className="text-muted-foreground" />
                    <Text className="text-xs font-medium text-foreground">{t('app_settings', 'App Settings')}</Text>
                  </View>
                  <ChevronRight size={15} className="text-muted-foreground" />
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

export default ProfileModal;
