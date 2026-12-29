import { goBackToPrevious } from '@/src/utils/navTrail';
import { openSupportMail, useSupportEmail } from '@/src/services/supportContact';
import { PressableScale } from '@/lib/theme/motion';
import React, { useState } from 'react';
import { View, ScrollView, Modal, Pressable, Alert, Platform, BackHandler, Switch, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { hasAiConsent, grantAiConsent, revokeAiConsent } from '@/src/features/voiceAssistant/utils/aiConsent';
import { AiDataConsentModal } from '@/src/features/voiceAssistant';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { SheetGrabHandle } from '@/components/ui/SheetGrabHandle';
import {
  SettingsRow,
  SettingsCard,
  SettingsProfileBlock,
  SettingsNudgeRow,
  SettingsCtaRow,
  LanguageSelector,
  ThemeToggleSwitch,
  AppVersionFooter,
} from '@/components/settings';
import { ResidentDirectoryModal } from '@/components/settings/ResidentDirectoryModal';
import { SettingToggleRow } from '@/src/features/settings/components/SettingToggleRow';
import { useSettings } from '@/src/features/settings/hooks/useSettings';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useResidentLook } from '@/src/features/persona/residentLook';
import { ShareProfileSetting } from '@/src/features/directory/components/ShareProfileSetting';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { GuardSosSetting } from '@/src/features/visitor/components/guard/GuardSosSetting';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useTranslation, LANGUAGE_OPTIONS } from '@/src/utils/i18n';
import { VillaSwitchModal } from '@/components/navigation/VillaSwitchModal';
import { OrgSwitchModal } from '@/components/navigation/OrgSwitchModal';
import { RoleSwitchModal } from '@/components/navigation/RoleSwitchModal';
import { useBottomNavClaim } from '@/components/navigation/GlobalBottomNav';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import {
  Bell,
  Check,
  LogOut,
  Trash2,
  Globe,
  UserX,
  HelpCircle,
  UserCheck,
  AlertCircle,
  Sparkles,
  Siren,
} from 'lucide-react-native';
import { getShakeSosEnabled, setShakeSosEnabled } from '@/src/features/sos/shakeSettings';
import { getImageUrl } from '@/src/utils/imageUrl';
import { brand, EnterView, useTheme } from '@/lib/theme';
import { StatusBar } from 'expo-status-bar';

import { CollapsibleHeader } from '@/components/navigation/CollapsibleHeader';
import { BackButton } from '@/components/ui/BackButton';
export default function SettingsScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const { scrollHandlerProps } = useBottomNavScroll();
  useBottomNavClaim(true);

  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        if (router.canGoBack()) router.back();
        else router.replace('/(resident)/dashboard' as any);
        return true;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription.remove();
    }, [router])
  );
  const { user, logout, deleteAccount } = useAuth();
  const isGuard = useUiPersona() === 'guard';
  const residentLook = useResidentLook();
  const { t, tRole } = useTranslation();
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [villaModalVisible, setVillaModalVisible] = useState(false);
  const [orgModalVisible, setOrgModalVisible] = useState(false);
  const [roleModalVisible, setRoleModalVisible] = useState(false);

  const userAny = user as any;

  const roleLower = ((user?.role || (Array.isArray(userAny?.roles) ? userAny?.roles[0] : '') || '') as string).toLowerCase();
  const isResidentRole = /resident|tenant|owner|family/i.test(roleLower);
  const isAdminRole = /admin|facility|manager|superadmin|operator|staff/i.test(roleLower);

  // Active villa & community info
  const dynamicUnit = isResidentRole
    ? (userAny?.villaNumber || userAny?.activeVillaNumber || userAny?.unitNumber || '')
    : '';

  const dynamicCommunity = React.useMemo(() => {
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

  const dynamicRole =
    user?.role ||
    (userAny?.roles && userAny?.roles.length > 0 ? userAny?.roles[0] : 'Member');

  // Avatar resolution
  const userAvatar = user?.avatar || userAny?.avatarUrl;
  const resolvedAvatarUrl = userAvatar ? getImageUrl(userAvatar) : null;
  const avatarLetter = React.useMemo(() => {
    if (user?.name) return user.name.charAt(0).toUpperCase();
    if (user?.email) return user.email.charAt(0).toUpperCase();
    return 'U';
  }, [user]);

  const legalBaseUrl = 'https://nahom.e3esg.com';

  // Guideline 5.1.1(ii): an easily accessible way to grant or withdraw consent (AI assistant data sharing).
  // Shake-to-SOS (opt-in): shaking the phone hard opens the SOS countdown, which can be cancelled
  const [shakeSosEnabled, setShakeSosEnabledState] = useState(false);
  React.useEffect(() => {
    getShakeSosEnabled().then(setShakeSosEnabledState);
  }, []);
  const canUseSos = Array.isArray((user as any)?.permissions) &&
    ((user as any).permissions.includes('*') || (user as any).permissions.includes('visitor:resident'));
  const [aiConsentGranted, setAiConsentGranted] = useState(false);
  const [aiConsentModalVisible, setAiConsentModalVisible] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      hasAiConsent().then((granted) => {
        if (active) setAiConsentGranted(granted);
      });
      return () => {
        active = false;
      };
    }, [])
  );

  const handleAiConsentRow = () => {
    if (!aiConsentGranted) {
      setAiConsentModalVisible(true);
      return;
    }
    Alert.alert(
      t('stop_sharing_ai', 'Stop sharing data with the AI Assistant?'),
      t('stop_sharing_ai_desc', 'The assistant will stop working until you agree again. Nothing else in the app is affected.'),
      [
        { text: t('cancel', 'Cancel'), style: 'cancel' },
        {
          text: t('withdraw_consent', 'Withdraw consent'),
          style: 'destructive',
          onPress: async () => {
            await revokeAiConsent();
            setAiConsentGranted(false);
          },
        },
      ]
    );
  };

  const handleAiConsentAgree = async () => {
    await grantAiConsent();
    setAiConsentGranted(true);
    setAiConsentModalVisible(false);
  };

  const handleOpenPrivacyPolicy = async () => {
    try {
      await WebBrowser.openBrowserAsync(`${legalBaseUrl}/privacy-policy`);
    } catch (e) {
      console.warn('Could not open privacy policy in browser:', e);
    }
  };

  const handleOpenTerms = async () => {
    try {
      await WebBrowser.openBrowserAsync(`${legalBaseUrl}/terms`);
    } catch (e) {
      console.warn('Could not open terms in browser:', e);
    }
  };

  const handleOpenRefundPolicy = async () => {
    try {
      await WebBrowser.openBrowserAsync(`${legalBaseUrl}/refund-policy`);
    } catch (e) {
      console.warn('Could not open refund policy in browser:', e);
    }
  };

  const supportEmail = useSupportEmail();
  const handleOpenSupport = () => {
    const message = supportEmail
      ? `${t('support_help_center', 'Nahom Help Center')}: ${supportEmail}`
      : t('support_unavailable', 'Support contact is not available right now. Please try again later.');
    if (Platform.OS === 'web') {
      window.alert(message);
    } else {
      Alert.alert(
        t('support_help', 'Help & Support'),
        message,
        supportEmail
          ? [
              { text: t('close', 'Close'), style: 'cancel' },
              { text: t('send_email', 'Send Email'), onPress: () => void openSupportMail('Nahom Support Request', '') },
            ]
          : [{ text: t('close', 'Close'), style: 'cancel' }]
      );
    }
  };

  const triggerDeleteAccount = () => {
    const doDelete = async () => {
      try {
        setIsDeleting(true);
        const result = await deleteAccount();
        if (result?.meta?.requestStatus === 'rejected') {
          const msg = (result as any)?.payload || t('error', 'Failed to delete account. Please try again.');
          if (Platform.OS === 'web') {
            window.alert(msg);
          } else {
            Alert.alert(t('error', 'Error'), String(msg));
          }
          return;
        }
        router.replace('/(auth)/login');
      } catch (e: any) {
        const msg = e?.message || t('error', 'Failed to delete account. Please try again.');
        if (Platform.OS === 'web') {
          window.alert(msg);
        } else {
          Alert.alert(t('error', 'Error'), msg);
        }
      } finally {
        setIsDeleting(false);
      }
    };

    if (Platform.OS === 'web') {
      const confirmed = window.confirm(t('confirm_delete_account_message', 'Are you sure you want to delete your account? This action cannot be undone.'));
      if (confirmed) {
        doDelete();
      }
    } else {
      Alert.alert(
        t('confirm_delete_account_title', 'Delete Account?'),
        t('confirm_delete_account_message', 'Are you sure you want to delete your account? This action cannot be undone.'),
        [
          { text: t('cancel', 'Cancel'), style: 'cancel' },
          { text: t('confirm_delete_account_action', 'Delete Permanently'), style: 'destructive', onPress: doDelete },
        ]
      );
    }
  };

  const {
    themeMode,
    setThemeMode,
    languageCode,
    setLanguageCode,
    currentLanguageLabel,
    languageModalOpen,
    setLanguageModalOpen,
    preferences,
    updatePreference,
    handleClearCache,
    t: tSettings,
  } = useSettings();

  const handleSignOut = async () => {
    const doLogout = async () => {
      try {
        await logout();
      } catch (e) {}
      router.replace('/(auth)/login');
    };

    if (Platform.OS === 'web') {
      const confirmed = window.confirm(
        t('confirm_sign_out', 'Are you sure you want to sign out of your account?')
      );
      if (confirmed) {
        await doLogout();
      }
    } else {
      Alert.alert(
        t('sign_out', 'Sign Out'),
        t('confirm_sign_out', 'Are you sure you want to sign out of your account?'),
        [
          { text: t('cancel', 'Cancel'), style: 'cancel' },
          {
            text: t('sign_out', 'Sign Out'),
            style: 'destructive',
            onPress: doLogout,
          },
        ]
      );
    }
  };

  return (
    <View className="flex-1 bg-background">
      {/* Light status-bar content only while this screen is focused; it stays mounted underneath others. */}
      {isFocused ? <StatusBar style={isDark ? 'light' : 'dark'} /> : null}
      {/* 1. Header: Back (left), Title (center), Help (right) */}
      <CollapsibleHeader
        collapsedHeight={Math.max(insets.top, Platform.OS === 'android' ? 28 : 20)}
        style={{ paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 28 : 20) }}
        className="bg-background"
      >
        <View className="h-[3.75rem] flex-row items-center gap-3 px-4 pb-3 pt-1">
          <BackButton
            onPress={() => {
              if (goBackToPrevious(router as any)) return;
              if (router.canGoBack()) router.back();
              else router.replace('/(resident)/dashboard' as any);
            }}
            accessibilityLabel={t('back', 'Back')}
          />

          <View className="flex-1 min-w-0">
            <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} className="text-lg leading-[21px] tablet:text-2xl tablet:leading-7 font-extrabold tracking-tight text-foreground">
              {t('settings', 'Settings')}
            </Text>
          </View>

          <PressableScale
            onPress={() => router.navigate('/(resident)/settings/features-guide' as any)}
            scaleTo={0.92}
            className="h-10 items-center justify-center rounded-full border border-border bg-card px-4"
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('features_guide_a11y', 'Guide: what each feature does')}
          >
            <Text className="text-sm font-bold text-foreground">{t('features_guide', 'Guide')}</Text>
          </PressableScale>
        </View>
      </CollapsibleHeader>

      <ScrollView
        className="flex-1 bg-background"
        contentContainerStyle={{ paddingTop: 0, paddingBottom: Math.max(insets.bottom, 16) + 80 }}
        showsVerticalScrollIndicator={false}
        {...scrollHandlerProps}
      >
        <EnterView index={0}>
          {/* 2. Profile Block */}
          <SettingsProfileBlock
            name={user?.name || user?.username || (user?.email ? user.email.split('@')[0] : t('logged_in_resident', 'Resident Member'))}
            unitId={dynamicUnit}
            roleLabel={tRole(dynamicRole, dynamicRole)}
            avatarUrl={resolvedAvatarUrl}
            avatarLetter={avatarLetter}
            onPressProfile={() => router.navigate('/(resident)/profile' as any)}
            onPressQr={() => router.navigate('/(resident)/visitor' as any)}
          />
        </EnterView>

        {isGuard ? (
          <EnterView index={1}>
            <GuardSosSetting />
          </EnterView>
        ) : null}

        <EnterView index={1}>
          {/* 3. Nudge Row */}
          <SettingsNudgeRow
            title={t('profile_nudge_title', 'Profile Completion')}
            percentage={85}
            description={t('profile_nudge_desc', 'Complete emergency contacts & vehicle info.')}
            actionLabel={t('update_details', 'Update')}
            onActionPress={() => router.navigate('/(resident)/profile' as any)}
          />
        </EnterView>

        <EnterView index={2}>
          {/* 4. Update / CTA Row */}
          <SettingsCtaRow
            label={t('workspace_context_cta', 'Active Workspace Context')}
            subLabel={dynamicCommunity}
            buttonLabel={hasMultipleOrgs ? t('switch_context', 'Switch') : undefined}
            onPress={hasMultipleOrgs ? () => setOrgModalVisible(true) : undefined}
          />
        </EnterView>

        {/* 5. Section Groups */}

        <EnterView index={3}>
          {/* Group A: General Settings & Preferences */}
          <SettingsCard title={t('preferences', 'Preferences')}>
            <ThemeToggleSwitch
              themeMode={themeMode}
              onSelectMode={setThemeMode}
              t={t}
            />
            <View className="mx-4 h-px bg-border" />
            <LanguageSelector
              currentLanguage={currentLanguageLabel}
              onPress={() => setLanguageModalOpen(true)}
            />
            <View className="py-1">
              {residentLook ? <ShareProfileSetting /> : null}
              <SettingToggleRow
                label={t('push_notifications', 'Push Notifications')}
                description={t('push_desc', 'Gate arrival & security alerts')}
                icon={Bell}
                value={preferences.gateAlerts}
                onValueChange={(val) => updatePreference('gateAlerts', val)}
                isLastItem={!canUseSos || Platform.OS === 'web'}
              />
              {canUseSos && Platform.OS !== 'web' ? (
                <SettingToggleRow
                  label={t('shake_to_sos', 'Shake to SOS')}
                  description={t('shake_to_sos_desc', 'Shake your phone hard to open the SOS countdown. You can cancel before it sends.')}
                  icon={Siren}
                  value={shakeSosEnabled}
                  onValueChange={(val) => {
                    setShakeSosEnabledState(val);
                    setShakeSosEnabled(val);
                  }}
                  isLastItem={true}
                />
              ) : null}
            </View>
          </SettingsCard>
        </EnterView>

        <EnterView index={4}>
          {/* Group C: Help & Support */}
          <SettingsCard title={t('help_support_group', 'Help & Support')}>
            <SettingsRow
              icon={Sparkles}
              title={t('ai_data_sharing_title', 'AI Assistant data sharing')}
              subtitle={
                aiConsentGranted
                  ? t('ai_consent_on', 'On - tap to withdraw consent')
                  : t('ai_consent_off', 'Off - tap to review and enable')
              }
              showChevron={false}
              onPress={handleAiConsentRow}
              rightElement={
                <Switch
                  value={aiConsentGranted}
                  onValueChange={handleAiConsentRow}
                  trackColor={{ false: colors.input, true: residentLook ? colors.success : colors.primary }}
                  thumbColor={brand.white}
                  accessibilityLabel="AI Assistant data sharing toggle"
                />
              }
            />
            <SettingsRow
              icon={HelpCircle}
              iconColor={colors.warning}
              iconBgColor={colors.warningSoft}
              title={t('report_an_issue', 'Contact Support')}
              subtitle={t('report_an_issue_desc', 'Report a problem or suggest an improvement')}
              onPress={() => router.navigate('/(resident)/settings/report-issue' as any)}
              isLast={true}
            />
          </SettingsCard>
        </EnterView>

        <EnterView index={5}>
          {/* Group D: Account Management */}
          <SettingsCard title={t('account_actions_group', 'Account Management')}>
            <SettingsRow
              icon={Trash2}
              iconColor={colors.warning}
              iconBgColor={colors.warningSoft}
              title={t('clear_cache', 'Clear Application Cache')}
              subtitle={t('free_storage', 'Free up temporary storage')}
              showChevron={false}
              onPress={handleClearCache}
            />
            <SettingsRow
              icon={LogOut}
              iconColor={colors.danger}
              iconBgColor={colors.dangerSoft}
              title={t('sign_out', 'Sign Out')}
              subtitle={t('log_out_desc', 'Log out of your account')}
              isDestructive={true}
              showChevron={false}
              onPress={handleSignOut}
            />
            <SettingsRow
              icon={UserX}
              iconColor={colors.danger}
              iconBgColor={colors.dangerSoft}
              title={t('delete_account', 'Delete Account')}
              subtitle={t('delete_account_desc', 'Permanently delete your account & data')}
              isDestructive={true}
              showChevron={false}
              onPress={triggerDeleteAccount}
              isLast={true}
            />
          </SettingsCard>
        </EnterView>

        {/* 7. Footer: App Logo, Legal links, Version */}
        <AppVersionFooter
          onPressPrivacy={handleOpenPrivacyPolicy}
          onPressTerms={handleOpenTerms}
          onPressRefund={handleOpenRefundPolicy}
        />
      </ScrollView>

      {/* ─── Modals & Bottom Sheets ─── */}

      {/* Language Selection Bottom Sheet */}
      {languageModalOpen ? (
        <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
          visible={languageModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setLanguageModalOpen(false)}
        >
          <View className="flex-1 justify-end bg-navy/50">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Close'}
              className="absolute inset-0"
              onPress={() => setLanguageModalOpen(false)}
            />
            {/* The sheet is capped at 85% of the window and the list scrolls
                inside it. Without the cap the eight options grew the sheet past
                the bottom of the screen, so the last languages could not be
                reached and the sheet looked stuck half-open. */}
            <View
              className="w-full max-w-[640px] self-center overflow-hidden rounded-t-3xl bg-popover"
              style={{ maxHeight: windowHeight * 0.85 }}
            >
              <SheetGrabHandle onClose={() => setLanguageModalOpen(false)} />
              <Text accessibilityRole="header" className="py-2 text-center text-lg font-bold tracking-tight text-foreground">
                {t('select_language', 'Select Language')}
              </Text>
              <ScrollView
                className="grow-0"
                contentContainerClassName="px-5 pb-6 gap-2"
                showsVerticalScrollIndicator={false}
              >
                {LANGUAGE_OPTIONS.map((item) => {
                  const isSelected = item.code === languageCode;
                  return (
                    <Pressable
                      key={item.code}
                      onPress={() => {
                        setLanguageCode(item.code);
                        setLanguageModalOpen(false);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      className={`min-h-[3.25rem] flex-row items-center justify-between rounded-xl border px-4 py-3 ${
                        isSelected
                          ? 'border-primary bg-primary/10'
                          : 'border-border bg-card active:bg-muted'
                      }`}
                    >
                      <Text
                        skipTranslate
                        className={`text-sm ${
                          isSelected ? 'font-bold text-primary-ink' : 'font-medium text-foreground'
                        }`}
                      >
                        {item.label}
                      </Text>
                      {isSelected && <Icon as={Check} size={18} className="text-primary" />}
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View style={{ height: Math.max(insets.bottom, 8) }} />
            </View>
          </View>
        </Modal>
      ) : null}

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

      {/* Community Directory Modal */}
      {directoryOpen ? (
        <ResidentDirectoryModal
          visible={directoryOpen}
          onClose={() => setDirectoryOpen(false)}
        />
      ) : null}

      {/* AI Assistant Data Sharing Consent Modal */}
      <AiDataConsentModal
        visible={aiConsentModalVisible}
        onAgree={handleAiConsentAgree}
        onDecline={() => setAiConsentModalVisible(false)}
      />

    </View>
  );
}
