import React from 'react';
import { View, Modal, ScrollView } from 'react-native';
import { useDispatch } from 'react-redux';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { ShieldCheck, UserCheck } from 'lucide-react-native';
import { ConfirmHero, DialogSurface, OptionRow, OverlayHeader, Panel } from './SwitcherPrimitives';
import { useAuth } from '../../src/features/auth/hooks/useAuth';
import {
  setActiveRolePersona,
  switchWorkspaceContextThunk,
} from '../../src/features/auth/store/authSlice';
import {
  fetchQuickActionsThunk,
  resetQuickActionsForContext,
} from '../../src/features/dashboard/dashboardSlice';
import { useTranslation } from '@/src/utils/i18n';
import authService from '../../src/features/auth/services/authService';
import { AppLoader } from '@/components/ui/AppLoader';

interface RoleSwitchModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectRole?: (role: string) => void;
}

interface RoleContextItem {
  roleId?: string | null;
  roleName: string;
  scopeType?: string;
  isAssigned?: boolean;
  units?: any[];
}

export const RoleSwitchModal: React.FC<RoleSwitchModalProps> = ({ visible, onClose, onSelectRole }) => {
  const { user } = useAuth();
  const dispatch = useDispatch<any>();
  const { t, tRole } = useTranslation();

  const [pendingRole, setPendingRole] = React.useState<string | null>(null);
  const [isSwitching, setIsSwitching] = React.useState(false);
  const [isLoadingContext, setIsLoadingContext] = React.useState(false);
  const [backendRoles, setBackendRoles] = React.useState<RoleContextItem[]>([]);

  const activeOrgId = (user as any)?.activeOrgId || (user as any)?.orgId;
  const activeRole = user?.role || (user as any)?.activeRole || '';

  // Synchronous fallback derived strictly from active workspace in availableWorkspaces
  const syncRoleNames: string[] = React.useMemo(() => {
    if (!user) return [];
    const userAny = user as any;
    const wsList = userAny.availableWorkspaces || [];
    const currentWs = wsList.find((w: any) => {
      const wId = w.orgId || w._id || w.id;
      return activeOrgId && wId ? wId.toString() === activeOrgId.toString() : false;
    });

    if (currentWs?.roles && Array.isArray(currentWs.roles) && currentWs.roles.length > 0) {
      return Array.from(new Set(currentWs.roles.filter((r: any): r is string => Boolean(r && typeof r === 'string'))));
    }
    if (userAny.roles && Array.isArray(userAny.roles) && userAny.orgId === activeOrgId) {
      return Array.from(new Set(userAny.roles.filter((r: any): r is string => Boolean(r && typeof r === 'string'))));
    }
    return user?.role ? [user.role] : [];
  }, [user, activeOrgId]);

  // Fetch active user assigned role context from backend whenever modal opens
  React.useEffect(() => {
    let isMounted = true;
    if (visible && activeOrgId) {
      setIsLoadingContext(true);
      authService
        .getCurrentContext(activeOrgId)
        .then((res: any) => {
          if (!isMounted) return;
          const body = res?.data?.data || res?.data || res;
          const roles = body?.roles;
          if (Array.isArray(roles) && roles.length > 0) {
            setBackendRoles(roles);
          }
        })
        .catch((err) => {
          console.warn('Could not fetch active roles from getCurrentContext, using workspace roles:', err);
        })
        .finally(() => {
          if (isMounted) setIsLoadingContext(false);
        });
    } else if (!visible) {
      setBackendRoles([]);
    }
    return () => {
      isMounted = false;
    };
  }, [visible, activeOrgId]);

  // Combined roles list: prioritize backend data, fallback to strictly filtered sync roles
  const roles: RoleContextItem[] = React.useMemo(() => {
    if (backendRoles.length > 0) {
      return backendRoles;
    }
    return syncRoleNames.map((name) => {
      const isResident = /resident|tenant|owner|family/i.test(name);
      const isSecurity = /guard|security/i.test(name);
      const isFacility = /facility|amenity|staff|maintenance/i.test(name);
      let scopeType = 'ORGANISATION';
      if (isResident) scopeType = 'VILLA';
      else if (isSecurity) scopeType = 'GATE';
      else if (isFacility) scopeType = 'FACILITY';
      return {
        roleId: null,
        roleName: name,
        scopeType,
        isAssigned: true,
        units: [],
      };
    });
  }, [backendRoles, syncRoleNames]);

  const handleSelectRole = (selectedRole: string) => {
    if (selectedRole === activeRole) {
      onClose();
      return;
    }
    setPendingRole(selectedRole);
  };

  const handleConfirmSwitch = async () => {
    if (!pendingRole) return;
    const selectedRole = pendingRole;
    setIsSwitching(true);
    try {
      // 1. Update active role persona locally in Redux
      dispatch(setActiveRolePersona({ role: selectedRole }));
      dispatch(resetQuickActionsForContext());

      // 2. Dispatch backend workspace context sync
      const switchPayload: { targetOrgId?: string; targetRole?: string } = {};
      if (activeOrgId && typeof activeOrgId === 'string' && /^[0-9a-fA-F]{24}$/.test(activeOrgId.trim())) {
        switchPayload.targetOrgId = activeOrgId.trim();
      }
      if (selectedRole && typeof selectedRole === 'string' && selectedRole.trim()) {
        switchPayload.targetRole = selectedRole.trim();
      }
      await dispatch(switchWorkspaceContextThunk(switchPayload)).unwrap();

      // 3. Refresh quick actions for newly selected role
      dispatch(
        fetchQuickActionsThunk({
          orgId: activeOrgId,
          villaId: (user as any)?.activeVillaId || (user as any)?.villaId,
          villaNumber: (user as any)?.activeVillaNumber || (user as any)?.villaNumber,
        })
      );

      if (onSelectRole) onSelectRole(selectedRole);
      setPendingRole(null);
      onClose();
    } catch (err) {
      console.warn('Failed to switch role context via backend, applying local selection:', err);
      if (onSelectRole) onSelectRole(selectedRole);
      setPendingRole(null);
      onClose();
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <DialogSurface>
        {pendingRole ? (
          /* Inline Confirmation View */
          <View className="gap-5 pt-1">
            <ConfirmHero icon={ShieldCheck} title={t('confirm_switch_role_title', 'Switch Role Persona?')}>
              <Text className="px-2 text-center text-sm font-medium text-muted-foreground">
                {t('confirm_switch_role_msg', 'Are you sure you want to switch to')}{' '}
                <Text className="text-sm font-bold text-foreground">{tRole(pendingRole, pendingRole)}</Text>?
              </Text>
            </ConfirmHero>

            <View className="gap-2.5">
              <Button onPress={handleConfirmSwitch} loading={isSwitching}>
                <Text>{t('yes_switch', 'Yes, Switch')}</Text>
              </Button>
              <Button
                onPress={() => {
                  if (isSwitching) return;
                  setPendingRole(null);
                }}
                variant="secondary"
                disabled={isSwitching}
              >
                <Text>{t('no_cancel', 'No, Cancel')}</Text>
              </Button>
            </View>
          </View>
        ) : (
          /* Roles List View */
          <>
            <OverlayHeader
              icon={ShieldCheck}
              title={t('switch_role', 'Switch Role Context')}
              onClose={onClose}
              closeLabel={t('close', 'Close')}
            />

            <Text className="text-xs font-medium text-muted-foreground">
              {t('select_role_persona_sub', 'Select an active role persona to customize your mobile tools & permissions:')}
            </Text>

            {/* Roles List */}
            <Panel>
            <ScrollView className="max-h-72" showsVerticalScrollIndicator={false}>
              <View>
                {isLoadingContext && roles.length === 0 ? (
                  <View className="items-center justify-center gap-2 py-8">
                    <AppLoader variant="inline" />
                    <Text className="text-xs font-medium text-muted-foreground">
                      {t('loading_roles', 'Loading assigned roles...')}
                    </Text>
                  </View>
                ) : roles.length === 0 ? (
                  <View className="items-center justify-center py-6">
                    <Text className="text-center text-xs font-medium text-muted-foreground">
                      {t('no_roles_found', 'No roles assigned to this account in the current organisation.')}
                    </Text>
                  </View>
                ) : (
                  roles.map((item, idx) => {
                    const roleName = item.roleName;
                    const isSelected = roleName === activeRole;
                    const localizedRole = tRole(roleName, roleName);

                    let scopeSubtitle = tRole(roleName, `${roleName} Role`);
                    if (item.scopeType === 'ORGANISATION') {
                      scopeSubtitle = t('org_level_access', 'Organisation-level access');
                    } else if (item.scopeType === 'VILLA') {
                      if (item.units && item.units.length > 0) {
                        scopeSubtitle = item.units.map((u: any) => u.villaNumber ? `${t('villa', 'Villa')} ${u.villaNumber}` : u.block).filter(Boolean).join(', ') || t('unit_level_access', 'Property Unit access');
                      } else {
                        scopeSubtitle = t('unit_level_access', 'Property Unit access');
                      }
                    } else if (item.scopeType === 'GATE') {
                      scopeSubtitle = t('gate_level_access', 'Gate security access');
                    } else if (item.scopeType === 'FACILITY') {
                      scopeSubtitle = t('facility_level_access', 'Facility management access');
                    }

                    return (
                      <OptionRow
                        key={`${roleName}-${idx}`}
                        icon={UserCheck}
                        title={localizedRole}
                        subtitle={scopeSubtitle}
                        selected={isSelected}
                        onPress={() => handleSelectRole(roleName)}
                        index={idx}
                        divider={idx < roles.length - 1}
                      />
                    );
                  })
                )}
              </View>
            </ScrollView>
            </Panel>

            <Button onPress={onClose} variant="secondary">
              <Text>{t('cancel', 'Cancel')}</Text>
            </Button>
          </>
        )}
      </DialogSurface>
    </Modal>
  );
};

export default RoleSwitchModal;
