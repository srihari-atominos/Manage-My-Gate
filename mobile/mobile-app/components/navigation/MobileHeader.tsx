import React, { useState } from 'react';
import { View, Image, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Bell, Home, Building2, ChevronDown, Sun, Moon, User, Sparkles } from 'lucide-react-native';
import {
  useVoiceAssistant,
  VoiceAssistantModal,
  AiDataConsentModal,
  hasAiConsent,
  grantAiConsent,
} from '@/src/features/voiceAssistant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import storage from '../../src/utils/storage';
import { useAuth } from '../../src/features/auth/hooks/useAuth';
import { useSelector } from 'react-redux';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { RoleSwitchModal } from './RoleSwitchModal';
import { VillaSwitchModal } from './VillaSwitchModal';
import { OrgSwitchModal } from './OrgSwitchModal';
import { ProfileModal } from './ProfileModal';
import { NotificationSheetModal } from './NotificationSheetModal';
import { useNotifications } from '@/src/features/notification/hooks/useNotifications';
import { useTranslation } from '@/src/utils/i18n';
import useSettings from '@/src/features/settings/hooks/useSettings';
import { getImageUrl } from '@/src/utils/imageUrl';
import { cn } from '../../lib/utils';
import { PressableScale } from '../../lib/theme/motion';
import { useResponsive } from '../../lib/theme/responsive';

interface MobileHeaderProps {
  unitName?: string | null;
  communityName?: string;
  unreadNotificationCount?: number;
  onNotificationPress?: () => void;
  transparent?: boolean;
}

const EMPTY_ARRAY: any[] = [];

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  unitName,
  communityName,
  unreadNotificationCount,
  onNotificationPress,
  transparent,
}) => {
  const { user } = useAuth();
  const { startSession } = useVoiceAssistant();
  // Guideline 5.1.2(i): explicit consent before any data is shared with the third-party AI provider.
  const [aiConsentVisible, setAiConsentVisible] = useState(false);
  const handleAiPress = React.useCallback(async () => {
    if (await hasAiConsent()) {
      void startSession();
    } else {
      setAiConsentVisible(true);
    }
  }, [startSession]);
  const handleAiConsentAgree = React.useCallback(async () => {
    await grantAiConsent();
    setAiConsentVisible(false);
    void startSession();
  }, [startSession]);
  const router = useRouter();
  const { t, translateText, language } = useTranslation();
  
  // Real-time notification hook initialization to ensure unread badge remains active
  const { unreadCount: hookUnreadCount } = useNotifications();

  // Real-time notification count from Redux store or prop override
  const liveUnreadCount = unreadNotificationCount !== undefined 
    ? unreadNotificationCount 
    : (typeof hookUnreadCount === 'number' ? hookUnreadCount : 0);

  const reduxWorkspaces = useSelector((state: any) => state.auth?.user?.availableWorkspaces || state.workspace?.availableWorkspaces || EMPTY_ARRAY);

  // Fully dynamic active villa & community from user session
  const dynamicVilla = React.useMemo(() => {
    if (unitName !== undefined && unitName !== null) return unitName;
    return (user as any)?.villaNumber || (user as any)?.activeVillaNumber || (user as any)?.unitNumber || null;
  }, [unitName, user]);

  const dynamicCommunity = React.useMemo(() => {
    const userOrg =
      (user as any)?.organizationName ||
      (user as any)?.activeOrganizationName ||
      (user as any)?.orgName ||
      (user as any)?.communityName ||
      (user as any)?.communityOrg ||
      (user as any)?.organization?.name;

    if (userOrg) return userOrg;

    // 2. Fall back to availableWorkspaces list matching active workspace orgId
    const activeOrgId = (user as any)?.orgId || (user as any)?.activeOrgId;
    const workspaces = (user as any)?.availableWorkspaces || reduxWorkspaces || [];
    if ((user as any)?.isPlatform === true || (Array.isArray(workspaces) && workspaces.some((workspace: any) => workspace?.isPlatform === true))) {
      return 'System Platform';
    }
    if (Array.isArray(workspaces) && workspaces.length > 0) {
      if (activeOrgId) {
        const activeWs = workspaces.find(
          (w: any) => w.orgId === activeOrgId || w._id === activeOrgId || w.id === activeOrgId,
        );
        const wsName = activeWs?.name || activeWs?.organizationName || activeWs?.orgName || activeWs?.communityOrg;
        if (wsName) return wsName;
      }
      const firstWs = workspaces[0];
      const firstWsName = firstWs?.name || firstWs?.organizationName || firstWs?.orgName || firstWs?.communityOrg;
      if (firstWsName) return firstWsName;
    }

    return t('community_workspace', 'Community Workspace');
  }, [communityName, user, reduxWorkspaces, language, t]);

  const [activeVilla, setActiveVilla] = useState<string | null>(dynamicVilla);
  const [activeCommunity, setActiveCommunity] = useState<string>(dynamicCommunity);

  // Sync state dynamically when user session or props change
  React.useEffect(() => {
    setActiveVilla(dynamicVilla);
  }, [dynamicVilla]);

  React.useEffect(() => {
    setActiveCommunity(dynamicCommunity);
  }, [dynamicCommunity]);

  const [roleModalVisible, setRoleModalVisible] = useState(false);
  const [villaModalVisible, setVillaModalVisible] = useState(false);
  const [orgModalVisible, setOrgModalVisible] = useState(false);
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [notifModalVisible, setNotifModalVisible] = useState(false);

  const params = useLocalSearchParams<{ openProfile?: string }>();

  React.useEffect(() => {
    if (params?.openProfile === 'true') {
      try {
        router.setParams({ openProfile: undefined });
      } catch (e) {}
      router.navigate('/(resident)/account' as any);
    }
  }, [params?.openProfile, router]);

  // Check if context switching is applicable strictly based on role and actual multiplicity
  const roleLower = ((user?.role || (Array.isArray(user?.roles) ? user?.roles[0] : '') || '') as string).toLowerCase();
  const isResidentRole = /resident|tenant|owner|family/i.test(roleLower);
  const isAdminRole = /admin|superadmin|manager|executive|director/i.test(roleLower) || user?.isPlatform === true;
  const canAccessAi = isResidentRole || isAdminRole;
  const userUnits = React.useMemo(() => {
    if (!isResidentRole) return [];
    const unitsMap = new Map<string, any>();
    const userAny = user as any;
    const activeOrgId = userAny?.orgId || userAny?.activeOrgId;

    if (Array.isArray(userAny?.accessibleUnits)) {
      userAny.accessibleUnits.forEach((u: any, idx: number) => {
        const uOrg = u.orgId || u.organizationId;
        if (activeOrgId && uOrg && uOrg !== activeOrgId) return;
        const uId = u.villaId || u.id || String(idx + 1);
        const uNum = u.villaNumber || u.unitNumber;
        if (uNum) unitsMap.set(uId, u);
      });
    }

    const workspaces = userAny?.availableWorkspaces || reduxWorkspaces;
    if (Array.isArray(workspaces)) {
      workspaces.forEach((w: any, idx: number) => {
        const matchesOrg = !activeOrgId || w.orgId === activeOrgId || w._id === activeOrgId;
        const wsHasResident =
          (w.roles && Array.isArray(w.roles) && w.roles.some((r: string) => /resident|tenant|owner|family/i.test(r))) ||
          /resident|tenant|owner|family/i.test(w.roleName || '');
        if (matchesOrg && wsHasResident && (w.villaId || w.unitId || w.villaNumber || w.unitNumber)) {
          const uId = w.villaId || w.unitId || `ws-unit-${idx}`;
          if (!unitsMap.has(uId)) unitsMap.set(uId, w);
        }
      });
    }

    return Array.from(unitsMap.values());
  }, [isResidentRole, user, reduxWorkspaces]);

  const hasMultipleOrgs = Array.isArray(reduxWorkspaces) && reduxWorkspaces.length > 1;
  const hasMultipleUnits = isResidentRole && (userUnits.length > 1 || (userUnits.length > 0 && Boolean(activeVilla)));
  const hasUnit = isResidentRole && Boolean(activeVilla && activeVilla.trim() !== '');

  const canSwitchContext = (isResidentRole && (hasMultipleUnits || userUnits.length > 0)) || hasMultipleOrgs;

  // Avatar resolution
  const userAny = user as any;
  const userAvatar = user?.avatar || userAny?.avatarUrl;
  const resolvedAvatarUrl = userAvatar ? getImageUrl(userAvatar) : null;
  const [imageError, setImageError] = useState(false);

  React.useEffect(() => {
    setImageError(false);
  }, [resolvedAvatarUrl]);

  // Avatar initial letter
  const avatarLetter = React.useMemo(() => {
    if (user?.name) return user.name.charAt(0).toUpperCase();
    if (user?.email) return user.email.charAt(0).toUpperCase();
    return 'U';
  }, [user]);

  const { themeMode, setThemeMode } = useSettings();
  const { colorScheme } = useColorScheme();

  const toggleTheme = () => {
    const nextTheme = colorScheme === 'dark' ? 'light' : 'dark';
    setThemeMode(nextTheme);
  };

  const handleContextPress = () => {
    if (!canSwitchContext) return;
    if (isResidentRole && (hasMultipleUnits || userUnits.length > 0)) {
      setVillaModalVisible(true);
    } else if (hasMultipleOrgs) {
      setOrgModalVisible(true);
    }
  };

  const blurActiveElement = () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleBellPress = () => {
    blurActiveElement();
    if (onNotificationPress) {
      onNotificationPress();
    } else {
      router.push('/(resident)/notifications' as any);
    }
  };

  // Formatted header string preventing nested Text styling glitches
  const headerTextString = React.useMemo(() => {
    const defaultComm = t('green_meadows', 'Green Meadows');
    const comm = activeCommunity ? translateText(activeCommunity) : defaultComm;
    if (isResidentRole && hasUnit && activeVilla) {
      return `${activeVilla} • ${comm}`;
    }
    return comm;
  }, [isResidentRole, hasUnit, activeVilla, activeCommunity, language, t, translateText]);

  const insets = useSafeAreaInsets();

  // Small phones: drop the leading pill icons so unit and community names keep their room.
  const { isCompact } = useResponsive();
  const pillClass = cn(
    'min-h-touch flex-row items-center gap-1.5 rounded-full bg-card shadow-sm',
    isCompact ? 'px-2.5' : 'px-3'
  );
  const iconButtonClass =
    'h-touch w-touch items-center justify-center rounded-full bg-card shadow-sm';

  const villaPillContent = (
    <>
      {isCompact ? null : <Icon as={Home} size={16} className="shrink-0 text-primary" />}
      <Text numberOfLines={1} className="shrink text-xs font-semibold text-foreground">
        {activeVilla}
      </Text>
    </>
  );

  return (
    <>
      <View
        style={{ paddingTop: Math.max(insets.top, 16) + 4 }}
        className={cn(
          transparent ? 'bg-transparent' : 'border-b border-border/60 bg-card',
          'flex-row items-center justify-between gap-2 px-screen pb-3 tablet:px-6'
        )}
      >
        {/* Left Section: Community & Villa Context Switchers */}
        <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
          {/* Villa / Unit Switcher Pill (Resident roles only) */}
          {hasUnit && activeVilla ? (
            hasMultipleUnits ? (
              <PressableScale
                onPress={() => setVillaModalVisible(true)}
                style={{ maxWidth: '50%', flexShrink: 1 }}
                accessibilityRole="button"
                accessibilityLabel={`Unit ${activeVilla}. Tap to switch villa unit.`}
              >
                <View className={pillClass}>
                  {villaPillContent}
                  <Icon as={ChevronDown} size={14} className="shrink-0 text-muted-foreground" />
                </View>
              </PressableScale>
            ) : (
              <View className={cn(pillClass, 'max-w-[50%] shrink')} accessibilityLabel={`Unit ${activeVilla}`}>
                {villaPillContent}
              </View>
            )
          ) : null}

          {/* Community / Organisation Switcher Pill */}
          <PressableScale
            onPress={() => {
              if (hasMultipleOrgs) setOrgModalVisible(true);
            }}
            disabled={!hasMultipleOrgs}
            style={{ minWidth: 0, flexShrink: 1 }}
            accessibilityRole={hasMultipleOrgs ? 'button' : 'none'}
            accessibilityLabel={`Community ${activeCommunity}.${hasMultipleOrgs ? ' Tap to switch community.' : ''}`}
          >
            <View className={pillClass}>
              {isCompact ? null : <Icon as={Building2} size={16} className="shrink-0 text-muted-foreground" />}
              <Text numberOfLines={1} ellipsizeMode="tail" className="shrink text-xs font-semibold text-foreground">
                {activeCommunity ? translateText(activeCommunity) : t('community', 'Community')}
              </Text>
              {hasMultipleOrgs ? (
                <Icon as={ChevronDown} size={14} className="shrink-0 text-muted-foreground" />
              ) : null}
            </View>
          </PressableScale>
        </View>

        {/* Right Section: Theme Toggle, AI, Notification Bell & Profile Avatar */}
        <View className="shrink-0 flex-row items-center gap-1.5">
          {/* Theme Shift Toggle Icon Button */}
          <PressableScale
            onPress={toggleTheme}
            scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel="Toggle Light and Dark Theme"
          >
            <View className={iconButtonClass}>
              <Icon as={colorScheme === 'dark' ? Sun : Moon} size={20} className="text-foreground" />
            </View>
          </PressableScale>

          {/* AI Assistant Trigger Icon Button (Gated strictly for Residents & Admins) */}
          {canAccessAi ? (
            <PressableScale
              onPress={handleAiPress}
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel="Open AI Assistant"
            >
              <View className={iconButtonClass}>
                <Icon as={Sparkles} size={20} className="text-primary" />
              </View>
            </PressableScale>
          ) : null}

          {/* Notification Bell Icon Button */}
          <PressableScale
            onPress={handleBellPress}
            scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <View className={iconButtonClass}>
              <Icon as={Bell} size={20} className="text-foreground" />
            </View>
            {liveUnreadCount > 0 ? (
              <View className="absolute -right-1 -top-1 z-20 h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-background bg-primary px-1">
                <Text
                  className="text-center text-micro font-bold text-primary-foreground"
                  style={{ includeFontPadding: false, textAlignVertical: 'center', lineHeight: Platform.OS === 'android' ? 12 : undefined }}
                >
                  {liveUnreadCount > 99 ? '99+' : liveUnreadCount}
                </Text>
              </View>
            ) : null}
          </PressableScale>

          {/* Profile Trigger Icon Button */}
          <PressableScale
            onPress={() => {
              blurActiveElement();
              router.navigate('/(resident)/profile' as any);
            }}
            scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel={t('profile', 'Profile')}
          >
            <View className={cn(iconButtonClass, 'overflow-hidden')}>
              {resolvedAvatarUrl && !imageError ? (
                <Image
                  source={{ uri: resolvedAvatarUrl }}
                  className="size-full rounded-full"
                  onError={() => setImageError(true)}
                />
              ) : (
                <Icon as={User} size={20} className="text-foreground" />
              )}
            </View>
          </PressableScale>
        </View>
      </View>

      {/* Interactive Villa Switcher Modal */}
      {villaModalVisible && (
        <VillaSwitchModal
          visible={villaModalVisible}
          onClose={() => setVillaModalVisible(false)}
          activeVilla={activeVilla || ''}
          onSelectVilla={(villaNum) => setActiveVilla(villaNum)}
          communityName={activeCommunity}
          onOpenOrgModal={() => {
            setVillaModalVisible(false);
            setTimeout(() => setOrgModalVisible(true), 250);
          }}
        />
      )}

      {/* Interactive Organization / Community Switcher Modal */}
      {orgModalVisible && (
        <OrgSwitchModal
          visible={orgModalVisible}
          onClose={() => setOrgModalVisible(false)}
          activeCommunity={activeCommunity}
          onSelectCommunity={(orgName) => setActiveCommunity(orgName)}
        />
      )}

      {/* Interactive Role Switcher Modal */}
      {roleModalVisible && (
        <RoleSwitchModal
          visible={roleModalVisible}
          onClose={() => setRoleModalVisible(false)}
        />
      )}

      {/* Profile & Settings Modal */}
      {profileModalVisible && (
        <ProfileModal
          visible={profileModalVisible}
          onClose={() => {
            setProfileModalVisible(false);
            if (params?.openProfile) {
              try {
                router.setParams({ openProfile: undefined });
              } catch (e) {
                // safe fallback
              }
            }
          }}
          unitName={activeVilla || 'No Unit Assigned'}
          communityName={activeCommunity}
          onOpenOrgModal={() => {
            setProfileModalVisible(false);
            setTimeout(() => setOrgModalVisible(true), 250);
          }}
          onOpenRoleModal={() => {
            setProfileModalVisible(false);
            setTimeout(() => setRoleModalVisible(true), 250);
          }}
          onOpenVillaModal={() => {
            setProfileModalVisible(false);
            setTimeout(() => setVillaModalVisible(true), 250);
          }}
        />
      )}

      {/* Notifications Slide-Over Drawer Modal */}
      {notifModalVisible && (
        <NotificationSheetModal
          visible={notifModalVisible}
          onClose={() => setNotifModalVisible(false)}
        />
      )}
      {/* Real-Time AI Voice Assistant Modal */}
      <VoiceAssistantModal />
      <AiDataConsentModal
        visible={aiConsentVisible}
        onAgree={handleAiConsentAgree}
        onDecline={() => setAiConsentVisible(false)}
      />
    </>
  );
};

export default MobileHeader;
