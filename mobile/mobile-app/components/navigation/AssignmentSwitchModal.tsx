import React from 'react';
import { View, Modal, ScrollView } from 'react-native';
import { useDispatch } from 'react-redux';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { MapPin, DoorClosed, Building2, Home, Layers } from 'lucide-react-native';
import { ConfirmHero, DetailRow, DetailWell, DialogSurface, OptionRow, OverlayHeader, Panel } from './SwitcherPrimitives';
import { useAuth } from '../../src/features/auth/hooks/useAuth';
import {
  setActiveAssignment,
  setActiveVillaUnit,
  switchWorkspaceContextThunk,
} from '../../src/features/auth/store/authSlice';
import {
  fetchQuickActionsThunk,
  resetQuickActionsForContext,
} from '../../src/features/dashboard/dashboardSlice';
import { useTranslation } from '@/src/utils/i18n';

export interface AssignmentItem {
  id: string;
  name: string;
  type: 'gate' | 'facility' | 'villa' | 'general' | string;
  metadata?: Record<string, any>;
}

interface AssignmentSwitchModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectAssignment?: (asg: AssignmentItem) => void;
}

export const AssignmentSwitchModal: React.FC<AssignmentSwitchModalProps> = ({
  visible,
  onClose,
  onSelectAssignment,
}) => {
  const { user } = useAuth();
  const dispatch = useDispatch<any>();
  const { t } = useTranslation();

  const [pendingAssignment, setPendingAssignment] = React.useState<AssignmentItem | null>(null);
  const [isSwitching, setIsSwitching] = React.useState(false);

  const activeOrgId = (user as any)?.activeOrgId || (user as any)?.orgId;
  const activeRole = user?.role || (user as any)?.activeRole || '';
  const activeAssignment: AssignmentItem | null = (user as any)?.activeAssignment || null;

  // Extract available assignments for active role
  const assignments: AssignmentItem[] = React.useMemo(() => {
    if (!user) return [];
    const userAny = user as any;
    const rawList = userAny.availableAssignments || userAny.accessibleAssignments || [];
    if (!Array.isArray(rawList)) return [];

    return rawList.map((item: any) => {
      if (typeof item === 'string') {
        return { id: item, name: item, type: 'general' };
      }
      return {
        id: item.id || item._id || item.name || '',
        name: item.name || item.title || item.id || 'Unnamed Assignment',
        type: item.type || item.assignmentType || 'general',
        metadata: item.metadata || {},
      };
    });
  }, [user]);

  const getAssignmentIcon = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'gate':
        return DoorClosed;
      case 'facility':
        return Building2;
      case 'villa':
        return Home;
      default:
        return Layers;
    }
  };

  const getAssignmentTypeLabel = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'gate':
        return t('assignment_type_gate', 'Security Gate');
      case 'facility':
        return t('assignment_type_facility', 'Amenity / Facility');
      case 'villa':
        return t('assignment_type_villa', 'Residence / Unit');
      default:
        return t('assignment_type_general', 'General Scope');
    }
  };

  const handleSelect = (item: AssignmentItem) => {
    if (activeAssignment && (activeAssignment.id === item.id || activeAssignment.name === item.name)) {
      onClose();
      return;
    }
    setPendingAssignment(item);
  };

  const handleConfirmSwitch = async () => {
    if (!pendingAssignment) return;
    const selected = pendingAssignment;
    setIsSwitching(true);

    try {
      // 1. Update active assignment locally in Redux
      dispatch(setActiveAssignment({ assignment: selected }));

      // If switching to a villa assignment, also update the active villa unit
      if (selected.type === 'villa') {
        dispatch(setActiveVillaUnit({ villaNumber: selected.name, villaId: selected.id }));
      }

      dispatch(resetQuickActionsForContext());

      // 2. Dispatch backend workspace context sync
      const switchPayload: any = {
        targetOrgId: activeOrgId,
        targetRole: activeRole,
        targetAssignmentId: selected.id,
        targetAssignmentName: selected.name,
        targetAssignmentType: selected.type,
      };

      await dispatch(switchWorkspaceContextThunk(switchPayload)).unwrap();

      // 3. Refresh quick actions for newly selected assignment
      dispatch(
        fetchQuickActionsThunk({
          orgId: activeOrgId,
          villaId: selected.type === 'villa' ? selected.id : ((user as any)?.activeVillaId || (user as any)?.villaId),
          villaNumber: selected.type === 'villa' ? selected.name : ((user as any)?.activeVillaNumber || (user as any)?.villaNumber),
        })
      );

      if (onSelectAssignment) onSelectAssignment(selected);
      setPendingAssignment(null);
      onClose();
    } catch (err) {
      console.warn('Failed to switch assignment context via backend, applying local selection:', err);
      if (onSelectAssignment) onSelectAssignment(selected);
      setPendingAssignment(null);
      onClose();
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <DialogSurface>
        {pendingAssignment ? (
          /* Inline Confirmation View */
          <View className="gap-5 pt-1">
            <ConfirmHero icon={MapPin} title={t('confirm_switch_assignment_title', 'Switch Assignment / Scope?')}>
              <Text className="px-2 text-center text-sm font-medium text-muted-foreground">
                {t('confirm_switch_assignment_msg', 'Are you sure you want to switch active assignment to')}{' '}
                <Text className="text-sm font-bold text-foreground">{pendingAssignment.name}</Text>?
              </Text>
            </ConfirmHero>

            {/* Assignment Details */}
            <DetailWell>
              <DetailRow label={t('assignment', 'Assignment')} value={pendingAssignment.name} strong />
              <DetailRow label={t('type', 'Type')} value={getAssignmentTypeLabel(pendingAssignment.type)} />
            </DetailWell>

            <View className="gap-2.5">
              <Button onPress={handleConfirmSwitch} loading={isSwitching}>
                <Text>{t('yes_switch', 'Yes, Switch')}</Text>
              </Button>
              <Button
                onPress={() => {
                  if (isSwitching) return;
                  setPendingAssignment(null);
                }}
                variant="secondary"
                disabled={isSwitching}
              >
                <Text>{t('no_cancel', 'No, Cancel')}</Text>
              </Button>
            </View>
          </View>
        ) : (
          /* Assignments List View */
          <>
            <OverlayHeader
              icon={MapPin}
              title={t('switch_assignment', 'Switch Assignment')}
              onClose={onClose}
              closeLabel={t('close', 'Close')}
            />

            <Text className="text-xs font-medium text-muted-foreground">
              {t('select_assignment_sub', 'Select your active duty station, facility, or unit assignment:')}
            </Text>

            {/* Assignments List */}
            <Panel>
            <ScrollView className="max-h-72" showsVerticalScrollIndicator={false}>
              <View>
                {assignments.length === 0 ? (
                  <View className="items-center justify-center py-6">
                    <Text className="text-center text-xs font-medium text-muted-foreground">
                      {t('no_assignments_found', 'No specific assignments configured for this role.')}
                    </Text>
                  </View>
                ) : (
                  assignments.map((item, idx) => {
                    const isSelected =
                      activeAssignment &&
                      (activeAssignment.id === item.id || activeAssignment.name === item.name);
                    const typeLabel = getAssignmentTypeLabel(item.type);

                    return (
                      <OptionRow
                        key={`${item.id || item.name}-${idx}`}
                        icon={getAssignmentIcon(item.type)}
                        title={item.name}
                        subtitle={typeLabel}
                        selected={!!isSelected}
                        onPress={() => handleSelect(item)}
                        index={idx}
                        divider={idx < assignments.length - 1}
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

export default AssignmentSwitchModal;
