import { goBackToPrevious } from '@/src/utils/navTrail';
import React, { useState, useMemo } from 'react';
import { useTabletLayout } from '@/src/hooks/useTabletLayout';
import { View, Image, BackHandler, Alert } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  runOnJS,
} from 'react-native-reanimated';
import {
  Home,
  Settings,
  Mail,
  Building2,
  Users,
  Sparkles,
  LogOut,
  Edit3,
  UserX,
} from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { EnterView, PressableScale, useTheme } from '@/lib/theme';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import {
  ThemeToggleSwitch,
  SettingsCard,
  SettingsRow,
} from '@/components/settings';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { VillaSwitchModal } from '@/components/navigation/VillaSwitchModal';
import { OrgSwitchModal } from '@/components/navigation/OrgSwitchModal';
import { RoleSwitchModal } from '@/components/navigation/RoleSwitchModal';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useSettings } from '@/src/features/settings/hooks/useSettings';
import { useTranslation } from '@/src/utils/i18n';
import { getImageUrl } from '@/src/utils/imageUrl';

export default function AccountScreen() {
  const { fullWidthStyle } = useTabletLayout();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, logout, deleteAccount } = useAuth();
  const { t, tRole } = useTranslation();
  const { themeMode, setThemeMode } = useSettings();
  const { handleScroll } = useBottomNavScroll();

  const userAny = user as any;

  const roleLower = ((user?.role || (Array.isArray(userAny?.roles) ? userAny?.roles[0] : '') || '') as string).toLowerCase();
  const isResidentRole = /resident|tenant|owner|family/i.test(roleLower);

  // Active villa & community info strictly scoped to role
  const dynamicUnit = isResidentRole
    ? (userAny?.villaNumber || userAny?.activeVillaNumber || userAny?.unitNumber || '')
    : '';

  const dynamicCommunity = useMemo(() => {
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

    return t('community_workspace', 'Community Workspace');
  }, [userAny, t]);

  const workspaces = (userAny?.availableWorkspaces || []) as any[];
  const hasMultipleOrgs = Array.isArray(workspaces) && workspaces.length > 1;

  const accessibleUnits = isResidentRole && Array.isArray(userAny?.accessibleUnits) ? userAny.accessibleUnits : [];
  const hasMultipleUnits = isResidentRole && accessibleUnits.length > 1;

  const hasAnyContextSwitcher = hasMultipleOrgs || hasMultipleUnits;

  const dynamicRole =
    user?.role ||
    (userAny?.roles && userAny?.roles.length > 0 ? userAny?.roles[0] : 'Member');

  // Avatar resolution
  const userAvatar = user?.avatar || userAny?.avatarUrl;
  const resolvedAvatarUrl = userAvatar ? getImageUrl(userAvatar) : null;

  const avatarLetter = useMemo(() => {
    if (user?.name) return user.name.charAt(0).toUpperCase();
    if (user?.email) return user.email.charAt(0).toUpperCase();
    return 'U';
  }, [user]);

  // Modal states
  const [villaModalVisible, setVillaModalVisible] = useState(false);
  const [orgModalVisible, setOrgModalVisible] = useState(false);
  const [roleModalVisible, setRoleModalVisible] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Scroll animations for bottom navigation bar
  const scrollY = useSharedValue(0);
  const lastScrollTime = React.useRef(0);

  const throttledHandleScroll = React.useCallback(
    (y: number) => {
      const now = Date.now();
      if (now - lastScrollTime.current > 120) {
        lastScrollTime.current = now;
        handleScroll(y);
      }
    },
    [handleScroll]
  );

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      'worklet';
      scrollY.value = event.contentOffset.y;
      runOnJS(throttledHandleScroll)(event.contentOffset.y);
    },
  });

  // Handle hardware back
  React.useEffect(() => {
    const onHardwareBack = () => {
      if (villaModalVisible) {
        setVillaModalVisible(false);
        return true;
      }
      if (orgModalVisible) {
        setOrgModalVisible(false);
        return true;
      }
      if (roleModalVisible) {
        setRoleModalVisible(false);
        return true;
      }
      if (logoutModalOpen) {
        setLogoutModalOpen(false);
        return true;
      }
      if (goBackToPrevious(router as any)) return true;
      if (router.canGoBack()) {
        router.back();
        return true;
      }
      router.replace('/(resident)/dashboard' as any);
      return true;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => subscription.remove();
  }, [villaModalVisible, orgModalVisible, roleModalVisible, logoutModalOpen, router]);

  const handleBack = () => {
    if (goBackToPrevious(router as any)) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(resident)/dashboard' as any);
    }
  };

  const handleConfirmSignOut = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      router.replace('/(auth)/login' as any);
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setIsLoggingOut(false);
      setLogoutModalOpen(false);
    }
  };

  return (
    <ScreenShell
      title={t('account', 'Account')}
      subtitle={t('account_subtitle', 'Manage preferences, context & workspaces')}
      iconName="User"
      scrollable={false}
      showBackButton={true}
      onBackPress={handleBack}
    >
      <Animated.ScrollView
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        className="flex-1 px-4"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 120 }}
      >
        <View className="mx-auto w-full max-w-3xl gap-2 pt-3" style={fullWidthStyle}>
          <EnterView index={0}>
            {/* 1. User Profile Header Hero Card */}
            <PressableScale
              onPress={() => router.navigate('/(resident)/profile' as any)}
              className="relative items-center gap-2 overflow-hidden rounded-3xl bg-card border border-border p-5 shadow-sm"
              accessibilityRole="button"
              accessibilityLabel={t('edit_profile', 'Edit Profile')}
            >
              {/* Top Right Edit Hint Pill */}
              <View className="absolute right-3 top-3 flex-row items-center gap-1 rounded-full bg-secondary px-3 py-1">
                <Icon as={Edit3} size={12} className="text-primary-ink" strokeWidth={2.4} />
                <Text className="text-2xs font-bold text-primary-ink">
                  {t('edit_profile', 'Edit Profile')}
                </Text>
              </View>

              {/* Avatar */}
              <View className="relative mt-4">
                {resolvedAvatarUrl ? (
                  <Image
                    accessible={false}
                    source={{ uri: resolvedAvatarUrl }}
                    className="size-20 rounded-full border-2 border-card bg-muted"
                  />
                ) : (
                  <View className="size-20 items-center justify-center rounded-full bg-primary">
                    <Text skipTranslate className="text-2xl font-bold text-primary-foreground">{avatarLetter}</Text>
                  </View>
                )}
              </View>

              {/* User Name & Details */}
              <View className="mt-1 w-full items-center">
                <Text className="text-center text-xl font-bold tracking-tight text-foreground" numberOfLines={2}>
                  {user?.name || (user?.email ? user.email.split('@')[0] : t('logged_in_resident', 'Resident'))}
                </Text>
                <Text className="mt-0.5 text-center text-xs font-semibold text-primary-ink" numberOfLines={1}>
                  {dynamicCommunity}
                </Text>
              </View>

              {user?.email ? (
                <View className="flex-row items-center gap-2 px-2">
                  <Icon as={Mail} size={14} className="text-muted-foreground" />
                  <Text className="shrink text-center text-xs font-medium text-muted-foreground" numberOfLines={2}>
                    {user.email}
                  </Text>
                </View>
              ) : null}

              {/* Unit & Role Pills */}
              <View className="mt-2 flex-row flex-wrap justify-center gap-2">
                {isResidentRole && dynamicUnit ? (
                  <View className="rounded-full bg-secondary px-3 py-1">
                    <Text className="text-2xs font-bold text-secondary-foreground">
                      {dynamicUnit}
                    </Text>
                  </View>
                ) : null}
                <View className="rounded-full bg-success-soft px-3 py-1">
                  <Text className="text-2xs font-bold text-success">
                    {tRole(dynamicRole, dynamicRole)}
                  </Text>
                </View>
              </View>
            </PressableScale>
          </EnterView>

          <EnterView index={1}>
            {/* 2. Theme Mode Section */}
            <SettingsCard containerClassName="mx-0 mt-3">
              <ThemeToggleSwitch
                themeMode={themeMode}
                onSelectMode={setThemeMode}
                t={t}
              />
            </SettingsCard>
          </EnterView>

          {/* 3. Context Switchers Section (Only if multiple orgs or units exist) */}
          {hasAnyContextSwitcher && (
            <SettingsCard
              title={t('context_switchers', 'Context Switchers')}
              containerClassName="mx-0 mt-3"
            >
              {hasMultipleOrgs && (
                <SettingsRow
                  icon={Building2}
                  iconColor={colors.info}
                  iconBgColor={colors.infoSoft}
                  title={t('switch_community', 'Switch Community')}
                  subtitle={dynamicCommunity}
                  onPress={() => setOrgModalVisible(true)}
                  isLast={!hasMultipleUnits}
                />
              )}
              {hasMultipleUnits && (
                <SettingsRow
                  icon={Home}
                  iconColor={colors.success}
                  iconBgColor={colors.successSoft}
                  title={t('switch_unit', 'Switch Villa Unit')}
                  subtitle={dynamicUnit}
                  onPress={() => setVillaModalVisible(true)}
                  isLast={true}
                />
              )}
            </SettingsCard>
          )}

          <EnterView index={2}>
            {/* 4. Community & Directory Section */}
            <SettingsCard
              title={t('community_directory', 'Community & Directory')}
              containerClassName="mx-0 mt-3"
            >
              <SettingsRow
                icon={Users}
                iconColor={colors.info}
                iconBgColor={colors.infoSoft}
                title={t('community_directory', 'Community Directory')}
                subtitle={t('find_residents_security', 'Find residents, security & staff')}
                onPress={() => router.navigate('/(resident)/directory' as any)}
              />
              <SettingsRow
                icon={Sparkles}
                iconColor={colors.warning}
                iconBgColor={colors.warningSoft}
                title={t('all_community_notes', 'All Community Notes')}
                subtitle={t('view_24h_notes', 'View 24h status notes & publish')}
                onPress={() => router.navigate('/(resident)/notes' as any)}
                isLast={true}
              />
            </SettingsCard>
          </EnterView>

          <EnterView index={3}>
            {/* 5. Preferences Section */}
            <SettingsCard
              title={t('preferences', 'Preferences')}
              containerClassName="mx-0 mt-3"
            >
              <SettingsRow
                icon={Settings}
                title={t('app_settings', 'App Settings')}
                subtitle={t('notifications_lang_security', 'Notifications, language & security')}
                onPress={() => router.navigate('/(resident)/settings' as any)}
                isLast={true}
              />
            </SettingsCard>
          </EnterView>

          <EnterView index={4}>
            {/* 6. Account Sign Out Section */}
            <View className="gap-3 pt-4">
              <Button
                variant="destructive-outline"
                leftIcon={LogOut}
                onPress={() => setLogoutModalOpen(true)}
                accessibilityLabel={t('sign_out', 'Sign Out')}
              >
                {t('sign_out', 'Sign Out')}
              </Button>

              <Button
                variant="ghost"
                size="sm"
                leftIcon={UserX}
                textClassName="text-danger"
                onPress={() => setDeleteModalOpen(true)}
                accessibilityLabel={t('delete_account', 'Delete Account')}
              >
                {t('delete_account', 'Delete Account')}
              </Button>
            </View>
          </EnterView>
        </View>
      </Animated.ScrollView>

      {/* Interactive Villa Switcher Modal */}
      {villaModalVisible && (
        <VillaSwitchModal
          visible={villaModalVisible}
          onClose={() => setVillaModalVisible(false)}
          activeVilla={dynamicUnit}
          onSelectVilla={(_villaNum) => setVillaModalVisible(false)}
          communityName={dynamicCommunity}
          onOpenOrgModal={() => setOrgModalVisible(true)}
        />
      )}

      {/* Interactive Organization / Community Switcher Modal */}
      {orgModalVisible && (
        <OrgSwitchModal
          visible={orgModalVisible}
          onClose={() => setOrgModalVisible(false)}
          activeCommunity={dynamicCommunity}
          onSelectCommunity={(_orgName) => setOrgModalVisible(false)}
        />
      )}

      {/* Interactive Role Switcher Modal */}
      {roleModalVisible && (
        <RoleSwitchModal
          visible={roleModalVisible}
          onClose={() => setRoleModalVisible(false)}
        />
      )}

      {/* Logout Confirmation Modal */}
      <ConfirmationModal
        visible={logoutModalOpen}
        title={t('sign_out', 'Sign Out')}
        message={t('confirm_sign_out', 'Are you sure you want to sign out of your account?')}
        confirmLabel={t('sign_out', 'Sign Out')}
        cancelLabel={t('cancel', 'Cancel')}
        variant="danger"
        loading={isLoggingOut}
        onConfirm={handleConfirmSignOut}
        onCancel={() => setLogoutModalOpen(false)}
      />

      {/* Account Deletion Confirmation Modal (Guideline 5.1.1(v)) */}
      <ConfirmationModal
        visible={deleteModalOpen}
        title={t('confirm_delete_account_title', 'Delete Account?')}
        message={t('confirm_delete_account_message', 'Are you sure you want to delete your account? This action cannot be undone. All personal profile records, passes, and device tokens will be permanently purged.')}
        confirmLabel={t('confirm_delete_account_action', 'Delete Permanently')}
        cancelLabel={t('cancel', 'Cancel')}
        variant="danger"
        loading={isDeleting}
        onConfirm={async () => {
          setIsDeleting(true);
          try {
            const result = await deleteAccount();
            if (result?.meta?.requestStatus === 'rejected') {
              const msg = (result as any)?.payload || t('error', 'Failed to delete account. Please try again.');
              Alert.alert(t('error', 'Error'), String(msg));
              return;
            }
            setDeleteModalOpen(false);
            router.replace('/(auth)/login');
          } catch (e: any) {
            Alert.alert(t('error', 'Error'), e?.message || 'Failed to delete account');
          } finally {
            setIsDeleting(false);
          }
        }}
        onCancel={() => setDeleteModalOpen(false)}
      />
    </ScreenShell>
  );
}
