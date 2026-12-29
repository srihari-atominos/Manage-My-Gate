import React from 'react';
import { View, Modal, ScrollView, Image } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from '@/src/utils/safeRouter';
import { Home, Settings, Mail, Building2, Users, Sparkles, ShieldCheck } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { DialogSurface, OptionRow, OverlayHeader, Panel, SectionOverline } from './SwitcherPrimitives';
import { EnterView, PressableScale } from '../../lib/theme/motion';
import { useAuth } from '../../src/features/auth/hooks/useAuth';
import { useSettings } from '@/src/features/settings/hooks/useSettings';
import { ThemeToggleSwitch } from '@/components/settings/ThemeToggleSwitch';
import { getImageUrl } from '@/src/utils/imageUrl';
import { useTranslation } from '@/src/utils/i18n';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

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
  const canOpenDirectory = isFeatureAllowedForUser({ id: 'community_directory', permission: 'directory:read' }, userAny);
  const canOpenNotes = isFeatureAllowedForUser({ id: 'community_notes', permission: 'directory:notes' }, userAny);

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
      <DialogSurface>
        <OverlayHeader title={t('account', 'Account')} onClose={onClose} closeLabel={t('close', 'Close')} />

        <ScrollView className="max-h-[520px]" showsVerticalScrollIndicator={false}>
          <View className="gap-5">
            {/* 1. User Profile Header Card */}
            <PressableScale
              onPress={() => {
                onClose();
                router.navigate('/(resident)/profile' as any);
              }}
              accessibilityRole="button"
              accessibilityLabel="Edit Profile"
            >
              <Panel className="items-center gap-2 p-4">
              {resolvedAvatarUrl ? (
                <Image accessible={false} source={{ uri: resolvedAvatarUrl }} className="size-16 rounded-full border-2 border-card" />
              ) : (
                <View className="size-16 items-center justify-center rounded-full bg-primary">
                  <Text skipTranslate className="text-2xl font-bold text-primary-foreground">{avatarLetter}</Text>
                </View>
              )}

              <Text numberOfLines={2} className="mt-1 text-center text-lg font-bold tracking-tight text-foreground">
                {user?.name || (user?.email ? user.email.split('@')[0] : 'User')}
              </Text>

              <View className="max-w-full flex-row items-center gap-2">
                <Icon as={Mail} size={14} className="shrink-0 text-muted-foreground" />
                <Text numberOfLines={2} className="shrink text-center text-xs font-medium text-muted-foreground">
                  {user?.email || ''}
                </Text>
              </View>

              <View className="mt-2 flex-row flex-wrap justify-center gap-2">
                {isResidentRole && dynamicUnit && dynamicUnit !== 'No Unit Assigned' ? (
                  <View className="rounded-full bg-primary/10 px-3 py-1">
                    <Text className="text-2xs font-bold text-primary-ink">{dynamicUnit}</Text>
                  </View>
                ) : null}
                <View className="rounded-full bg-success-soft px-3 py-1">
                  <Text className="text-2xs font-bold text-success">{dynamicRole}</Text>
                </View>
              </View>
              </Panel>
            </PressableScale>

            {/* Theme Mode Toggle (Light - Auto - Dark) */}
            <EnterView index={1} className="gap-2">
              <SectionOverline>{t('theme_mode', 'Theme Mode')}</SectionOverline>
              <ThemeToggleSwitch themeMode={themeMode} onSelectMode={setThemeMode} t={t} />
            </EnterView>

            {/* 2. Context Switchers Section (Only rendered if user has switchable contexts) */}
            {hasAnyContextSwitcher && (
              <EnterView index={2} className="gap-2">
                <SectionOverline>{t('context_switchers', 'Context Switchers')}</SectionOverline>
                <Panel>

                {/* Switch Community (Only if user has multiple orgs) */}
                {onOpenOrgModal && hasMultipleOrgs && (
                  <OptionRow
                    chevron
                    icon={Building2}
                    title={t('switch_community', 'Switch Community')}
                    subtitle={dynamicCommunity}
                    onPress={() => {
                      onClose();
                      setTimeout(() => {
                        if (onOpenOrgModal) onOpenOrgModal();
                      }, 250);
                    }}
                  />
                )}

                {/* Switch Role (Only if user has multiple roles in active org) */}
                {onOpenRoleModal && hasMultipleRoles && (
                  <OptionRow
                    chevron
                    icon={ShieldCheck}
                    title={t('switch_role', 'Switch Role Context')}
                    subtitle={dynamicRole}
                    onPress={() => {
                      onClose();
                      setTimeout(() => {
                        if (onOpenRoleModal) onOpenRoleModal();
                      }, 250);
                    }}
                  />
                )}

                {/* Switch Villa Unit (Only for Resident roles with multiple assigned units) */}
                {onOpenVillaModal && hasMultipleUnits && (
                  <OptionRow
                    chevron
                    icon={Home}
                    title={t('switch_unit', 'Switch Villa Unit')}
                    subtitle={dynamicUnit}
                    onPress={() => {
                      onClose();
                      setTimeout(() => {
                        if (onOpenVillaModal) onOpenVillaModal();
                      }, 250);
                    }}
                  />
                )}
                </Panel>
              </EnterView>
            )}

            {/* 3. Community & Directory Section */}
            {canOpenDirectory || canOpenNotes ? (
            <EnterView index={3} className="gap-2">
              <SectionOverline>{t('community_directory', 'Community & Directory')}</SectionOverline>
              <Panel>

              {canOpenDirectory ? (
              <OptionRow
                chevron
                icon={Users}
                title={t('community_directory', 'Community Directory')}
                subtitle="Find residents, security & staff"
                divider={canOpenNotes}
                onPress={() => {
                  onClose();
                  router.push('/(resident)/directory' as any);
                }}
              />
              ) : null}

              {canOpenNotes ? (
              <OptionRow
                chevron
                icon={Sparkles}
                title="All Community Notes"
                subtitle="View 24h status notes & publish"
                divider={false}
                onPress={() => {
                  onClose();
                  router.push('/(resident)/notes' as any);
                }}
              />
              ) : null}
              </Panel>
            </EnterView>
            ) : null}

            {/* 4. Preferences Section */}
            <EnterView index={4} className="gap-2">
              <SectionOverline>{t('preferences', 'Preferences')}</SectionOverline>

              <Panel>
                <OptionRow
                  chevron
                  icon={Settings}
                  title={t('app_settings', 'App Settings')}
                  onPress={handleOpenSettings}
                  accessibilityLabel="App Settings"
                  divider={false}
                />
              </Panel>
            </EnterView>
          </View>
        </ScrollView>
      </DialogSurface>
    </Modal>
  );
};

export default ProfileModal;
