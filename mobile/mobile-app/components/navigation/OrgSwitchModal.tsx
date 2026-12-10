import React from 'react';
import { View, Modal, Pressable, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Building2, Plus } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { ConfirmHero, DetailRow, DetailWell, DialogSurface, OptionRow, OverlayHeader, Panel } from './SwitcherPrimitives';
import { useRouter } from '@/src/utils/safeRouter';

import { useDispatch, useSelector } from 'react-redux';
import {
  setActiveCommunityOrg,
  setActiveRolePersona,
  setActiveVillaUnit,
  switchWorkspaceContextThunk,
} from '../../src/features/auth/store/authSlice';
import { fetchQuickActionsThunk, resetQuickActionsForContext } from '../../src/features/dashboard/dashboardSlice';
import { useAuth } from '../../src/features/auth/hooks/useAuth';
import { useTranslation } from '@/src/utils/i18n';

export interface WorkspaceItem {
  orgId: string;
  name: string;
  roleName?: string;
  isPlatform?: boolean;
  villaId?: string;
  villaNumber?: string;
}

interface OrgSwitchModalProps {
  visible: boolean;
  onClose: () => void;
  activeCommunity: string;
  onSelectCommunity: (orgName: string, orgId: string) => void;
}

export const CANONICAL_COMMUNITIES: WorkspaceItem[] = [];
export const OrgSwitchModal: React.FC<OrgSwitchModalProps> = ({
  visible,
  onClose,
  activeCommunity,
  onSelectCommunity,
}) => {
  const { user } = useAuth();
  const router = useRouter();
  const dispatch = useDispatch<any>();
  const { t, tRole } = useTranslation();
  const reduxWorkspaces = useSelector((state: any) => state.auth?.user?.availableWorkspaces || state.workspace?.availableWorkspaces);

  const activeOrgId = (user as any)?.orgId || (user as any)?.activeOrgId;
  const activeRole = user?.role || (user as any)?.activeRole;

  const [pendingOrg, setPendingOrg] = React.useState<WorkspaceItem | null>(null);
  const [isSwitching, setIsSwitching] = React.useState(false);

  const workspacesList: WorkspaceItem[] = React.useMemo(() => {
    const list = reduxWorkspaces || (user as any)?.availableWorkspaces;
    if (list && Array.isArray(list) && list.length > 0) {
      return list.map((w: any) => ({
        orgId: w.orgId || w._id,
        name: w.name || w.organizationName || w.orgName || w.communityOrg || (w.isPlatform ? 'System Platform' : 'Community Workspace'),
        roleName: w.roleName || (w.roles ? w.roles.join(', ') : 'Admin'),
        isPlatform: w.isPlatform || false,
        villaId: w.villaId || w.unitId,
        villaNumber: w.villaNumber || w.unitNumber,
      }));
    }
    return [];
  }, [reduxWorkspaces, user]);

  const handleSelect = (ws: WorkspaceItem) => {
    if (ws.orgId === activeOrgId) {
      onClose();
      return;
    }
    setPendingOrg(ws);
  };

  const handleConfirmSwitch = async () => {
    if (!pendingOrg) return;
    const ws = pendingOrg;
    setIsSwitching(true);

    try {
      // 1. Reset quick actions and update active context locally in Redux
      dispatch(resetQuickActionsForContext());
      const targetRole = ws.roleName ? ws.roleName.split(',')[0].trim() : undefined;
      
      dispatch(setActiveCommunityOrg({ orgId: ws.orgId, orgName: ws.name }));
      if (targetRole) {
        dispatch(setActiveRolePersona({ role: targetRole }));
      }
      if (ws.villaNumber) {
        dispatch(setActiveVillaUnit({ villaNumber: ws.villaNumber, villaId: ws.villaId }));
      }

      // 2. Notify parent callback & close modal
      onSelectCommunity(ws.name, ws.orgId);
      setPendingOrg(null);
      onClose();

      // 3. Dispatch backend workspace context sync in background
      try {
        const payload: any = { targetOrgId: ws.orgId };
        if (targetRole) payload.targetRole = targetRole;
        if (ws.villaId && /^[0-9a-fA-F]{24}$/.test(ws.villaId)) {
          payload.targetVillaId = ws.villaId;
        }
        await dispatch(switchWorkspaceContextThunk(payload));
      } catch (e) {
        console.warn('Background workspace context sync error:', e);
      }

      dispatch(
        fetchQuickActionsThunk({
          orgId: ws.orgId,
          villaId: ws.villaId,
          villaNumber: ws.villaNumber,
        })
      );
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <DialogSurface>
        {pendingOrg ? (
          /* Inline Confirmation View */
          <View className="gap-5 pt-1">
            <ConfirmHero icon={Building2} title={t('confirm_switch_org_title', 'Switch Community Workspace?')}>
              <Text className="px-2 text-center text-sm font-medium text-muted-foreground">
                {t('confirm_switch_org_msg', 'Are you sure you want to switch to')}{' '}
                <Text className="text-sm font-bold text-foreground">{pendingOrg.name}</Text>?
              </Text>
            </ConfirmHero>

            {/* Summary Details */}
            <DetailWell>
              <DetailRow label={t('community', 'Community')} value={pendingOrg.name} strong />
              {pendingOrg.roleName ? (
                <DetailRow label={t('role', 'Role')} value={tRole(pendingOrg.roleName, pendingOrg.roleName)} />
              ) : null}
              {pendingOrg.villaNumber ? (
                <DetailRow label={t('unit_label', 'Unit')} value={pendingOrg.villaNumber} />
              ) : null}
            </DetailWell>

            <View className="gap-3">
              <Button onPress={handleConfirmSwitch} loading={isSwitching}>
                <Text>{t('yes_switch', 'Yes, Switch')}</Text>
              </Button>
              <Button
                onPress={() => {
                  if (isSwitching) return;
                  setPendingOrg(null);
                }}
                variant="secondary"
                disabled={isSwitching}
              >
                <Text>{t('no_cancel', 'No, Cancel')}</Text>
              </Button>
            </View>
          </View>
        ) : (
          /* Workspaces List View */
          <>
            <OverlayHeader
              icon={Building2}
              title={t('switch_community', 'Switch Community')}
              onClose={onClose}
              closeLabel={t('close', 'Close')}
            />

            <Text className="text-xs font-medium text-muted-foreground">
              {t('select_community_org_sub', 'Select a community organization to switch your workspace context:')}
            </Text>

            {/* Workspaces List */}
            <Panel>
            <ScrollView className="max-h-72" showsVerticalScrollIndicator={false}>
              <View>
                {workspacesList.length === 0 ? (
                  <View className="items-center justify-center py-6">
                    <Text className="text-center text-xs font-medium text-muted-foreground">
                      {t('no_workspaces_found', 'No other community workspaces found for this account.')}
                    </Text>
                  </View>
                ) : (
                  workspacesList.map((ws, index) => {
                    const isOrgMatch = ws.orgId ? ws.orgId === activeOrgId : ws.name === activeCommunity;
                    const isRoleMatch = !ws.roleName || !activeRole ||
                      ws.roleName.toLowerCase().includes(activeRole.toLowerCase()) ||
                      activeRole.toLowerCase().includes(ws.roleName.toLowerCase());
                    const isSelected = isOrgMatch && isRoleMatch;

                    return (
                      <OptionRow
                        key={`${ws.orgId || 'ws'}-${ws.roleName || ''}-${index}`}
                        icon={Building2}
                        title={ws.name}
                        titleAccessory={
                          ws.isPlatform ? (
                            <View className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5">
                              <Text className="text-micro font-bold text-primary-ink">{t('platform_badge', 'Platform')}</Text>
                            </View>
                          ) : undefined
                        }
                        subtitle={`${t('role_label_prefix', 'Role:')} ${tRole(ws.roleName, ws.roleName || 'Member')}${ws.villaNumber ? ` • ${t('unit_label', 'Unit')} ${ws.villaNumber}` : ''}`}
                        selected={isSelected}
                        onPress={() => handleSelect(ws)}
                        index={index}
                        divider={index < workspacesList.length - 1}
                      />
                    );
                  })
                )}
              </View>
            </ScrollView>
            </Panel>

            {/* Joining another community happens by accepting its invitation */}
            <Pressable
              onPress={() => {
                onClose();
                router.push('/(auth)/pending-invitations' as any);
              }}
              className="min-h-touch flex-row items-center justify-center gap-2 rounded-full bg-primary/10 px-4 active:opacity-80"
              accessibilityRole="button"
              style={{ display: 'none' }}
              accessibilityLabel={t('pending_invitations', 'Pending invitations')}
            >
              <Icon as={Plus} size={16} className="text-primary" />
              <Text className="text-xs font-bold text-primary-ink">
                {t('pending_invitations', 'Pending invitations')}
              </Text>
            </Pressable>

            <Button onPress={onClose} variant="secondary">
              <Text>{t('cancel', 'Cancel')}</Text>
            </Button>
          </>
        )}
      </DialogSurface>
    </Modal>
  );
};

export default OrgSwitchModal;
