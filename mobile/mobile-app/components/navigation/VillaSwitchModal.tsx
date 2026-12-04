import React from 'react';
import { View, Modal, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Home, Building2 } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { DialogSurface, OptionRow, OverlayHeader, Panel } from './SwitcherPrimitives';
import { PressableScale } from '../../lib/theme/motion';

import { useDispatch, useSelector } from 'react-redux';
import { switchWorkspaceContextThunk, setActiveUnitContext } from '../../src/features/auth/store/authSlice';
import { fetchQuickActionsThunk, resetQuickActionsForContext } from '../../src/features/dashboard/dashboardSlice';

import { useAuth } from '../../src/features/auth/hooks/useAuth';
import { useTranslation } from '@/src/utils/i18n';

interface VillaUnit {
  id: string;
  unitNumber: string;
  block?: string;
  residencyType?: string;
}

interface VillaSwitchModalProps {
  visible: boolean;
  onClose: () => void;
  activeVilla: string;
  onSelectVilla: (villaNumber: string) => void;
  communityName?: string;
  onOpenOrgModal?: () => void;
}

// Purely dynamic user units interface
export const VillaSwitchModal: React.FC<VillaSwitchModalProps> = ({
  visible,
  onClose,
  activeVilla,
  onSelectVilla,
  communityName = '',
  onOpenOrgModal,
}) => {
  const { user } = useAuth();
  const dispatch = useDispatch<any>();
  const { t, tRole } = useTranslation();
  const reduxWorkspaces = useSelector((state: any) => state.auth?.user?.availableWorkspaces || state.workspace?.availableWorkspaces);

  const activeOrgId = (user as any)?.orgId || (user as any)?.activeOrgId;
  const activeVillaId = (user as any)?.villaId;


  const userUnits: VillaUnit[] = React.useMemo(() => {
    const userAny = user as any;
    const roleLower = (userAny?.role || (Array.isArray(userAny?.roles) ? userAny?.roles[0] : '') || '').toLowerCase();
    const isResidentRole = /resident|tenant|owner|family/i.test(roleLower);

    // Strictly resident roles have villa units
    if (!isResidentRole) {
      return [];
    }

    const unitsMap = new Map<string, VillaUnit>();

    // 1. Extract from accessibleUnits
    if (userAny?.accessibleUnits && Array.isArray(userAny.accessibleUnits)) {
      userAny.accessibleUnits.forEach((u: any, idx: number) => {
        const uOrg = u.orgId || u.organizationId;
        if (activeOrgId && uOrg && uOrg !== activeOrgId) return;
        const uId = u.villaId || u.id || String(idx + 1);
        const uNum = u.villaNumber || u.unitNumber;
        if (uNum) {
          unitsMap.set(uId, {
            id: uId,
            unitNumber: uNum,
            block: u.block || u.villaBlock || '',
            residencyType: u.residentType || u.residencyType || 'Resident',
          });
        }
      });
    }

    // 2. Extract from availableWorkspaces matching current active organization ONLY if resident role
    const workspaces = userAny?.availableWorkspaces || reduxWorkspaces;
    if (Array.isArray(workspaces)) {
      workspaces.forEach((w: any, idx: number) => {
        const matchesOrg = !activeOrgId || w.orgId === activeOrgId || w._id === activeOrgId;
        const wsHasResident = (w.roles && Array.isArray(w.roles) && w.roles.some((r: string) => /resident|tenant|owner|family/i.test(r))) ||
          /resident|tenant|owner|family/i.test(w.roleName || '');
        if (matchesOrg && wsHasResident && (w.villaId || w.unitId || w.villaNumber || w.unitNumber)) {
          const uId = w.villaId || w.unitId || `ws-unit-${idx}`;
          const uNum = w.villaNumber || w.unitNumber;
          if (uNum && !unitsMap.has(uId)) {
            unitsMap.set(uId, {
              id: uId,
              unitNumber: uNum,
              block: w.block || w.villaBlock || '',
              residencyType: w.residentType || 'Resident',
            });
          }
        }
      });
    }

    return Array.from(unitsMap.values());
  }, [user, reduxWorkspaces, activeOrgId]);

  const handleSelect = (unit: VillaUnit) => {
    // 1. Reset quick actions and set active unit context
    dispatch(resetQuickActionsForContext());

    dispatch(
      setActiveUnitContext({
        villaId: unit.id,
        villaNumber: unit.unitNumber,
        orgId: activeOrgId,
      })
    );

    // 2. Dispatch backend workspace switch if valid ObjectId
    const payload: any = {};
    if (unit.id && /^[0-9a-fA-F]{24}$/.test(unit.id)) {
      payload.targetVillaId = unit.id;
    }
    if (activeOrgId && /^[0-9a-fA-F]{24}$/.test(activeOrgId)) {
      payload.targetOrgId = activeOrgId;
    }
    if (Object.keys(payload).length > 0) {
      dispatch(switchWorkspaceContextThunk(payload));
    }

    dispatch(
      fetchQuickActionsThunk({
        orgId: activeOrgId,
        villaId: unit.id,
        villaNumber: unit.unitNumber,
      })
    );

    onSelectVilla(unit.unitNumber);
    onClose();
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <DialogSurface>
        <OverlayHeader
          icon={Home}
          title={t('switch_unit', 'Switch Villa Unit')}
          onClose={onClose}
          closeLabel={t('close', 'Close')}
        />

        <Text className="text-xs font-medium text-muted-foreground">
          {t('select_property_unit_context', 'Select a property unit context in')} <Text className="text-xs font-bold text-foreground">{communityName}</Text>:
        </Text>

        {/* Villa Units List */}
        <Panel>
        <ScrollView className="max-h-72" showsVerticalScrollIndicator={false}>
          <View>
            {userUnits.length > 0 ? (
              userUnits.map((unit, index) => {
                const isUnitIdMatch = Boolean(activeVillaId && unit.id && activeVillaId === unit.id);
                const isUnitNumberMatch = unit.unitNumber === activeVilla;
                const isBlockMatch = !unit.block || !(user as any)?.villaBlock || unit.block === (user as any)?.villaBlock;
                const isRoleMatch = !unit.residencyType || !(user as any)?.residentType || unit.residencyType === (user as any)?.residentType;
                const isSelected = isUnitIdMatch || (isUnitNumberMatch && isBlockMatch && isRoleMatch);
                return (
                  <OptionRow
                    key={`${unit.id || 'unit'}-${index}`}
                    icon={Building2}
                    title={unit.unitNumber}
                    subtitle={`${unit.block ? `${unit.block} • ` : ''}${tRole(unit.residencyType, unit.residencyType)}`}
                    selected={isSelected}
                    onPress={() => handleSelect(unit)}
                    index={index}
                    divider={index < userUnits.length - 1}
                  />
                );
              })
            ) : (
              <View className="items-center justify-center gap-1.5 p-5">
                <Icon as={Home} size={24} className="text-muted-foreground" />
                <Text className="text-center text-sm font-semibold text-foreground">
                  {t('no_unit_assigned_title', 'No Unit Assigned')}
                </Text>
                <Text className="text-center text-2xs font-medium text-muted-foreground">
                  {t('no_unit_assigned_sub', 'Your profile is not assigned to a property unit in this workspace.')}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
        </Panel>

        {onOpenOrgModal && Array.isArray(reduxWorkspaces) && reduxWorkspaces.length > 1 && (
          <PressableScale
            onPress={() => {
              onClose();
              setTimeout(() => {
                if (onOpenOrgModal) onOpenOrgModal();
              }, 250);
            }}
            accessibilityRole="button"
          >
            <Panel className="min-h-touch flex-row items-center justify-between gap-3 px-4 py-3">
              <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
                <Icon as={Building2} size={18} className="text-muted-foreground" />
                <Text numberOfLines={2} className="min-w-0 flex-1 text-xs font-semibold text-foreground">
                  {t('switch_community', 'Switch Community / Workspace')}
                </Text>
              </View>
              <View className="rounded-full bg-primary/10 px-3 py-1">
                <Text className="text-xs font-bold text-primary-ink">{t('switch', 'Switch')}</Text>
              </View>
            </Panel>
          </PressableScale>
        )}

        <Button onPress={onClose} variant="secondary">
          <Text>{t('cancel', 'Cancel')}</Text>
        </Button>
      </DialogSurface>
    </Modal>
  );
};

export default VillaSwitchModal;
