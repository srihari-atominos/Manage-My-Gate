import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { BottomSheet, Text } from '@/components/ui';
import { Button } from '@/components/common/Button';
import { Checkbox, ToggleSwitch } from '@/components/forms';
import { EmptyState } from '@/components/feedback';
import { useTranslation } from '@/src/utils/i18n';
import type {
  NeighborSelectionMode,
  SelectableVilla,
  SosContactEntry,
} from '../services/sosService';

interface VillaMemberSelectSheetProps {
  visible: boolean;
  villa: SelectableVilla | null;
  existingEntry?: SosContactEntry;
  onClose: () => void;
  onSaveVilla: (payload: {
    targetVillaId: string;
    selectionMode: NeighborSelectionMode;
    memberIds: string[];
  }) => void;
  onRemoveVilla: (targetVillaId: string) => void;
}

export const VillaMemberSelectSheet: React.FC<VillaMemberSelectSheetProps> = ({
  visible,
  villa,
  existingEntry,
  onClose,
  onSaveVilla,
  onRemoveVilla,
}) => {
  const { t } = useTranslation();
  const [allMembers, setAllMembers] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!visible || !villa) return;
    if (existingEntry) {
      setAllMembers(existingEntry.selectionMode === 'ALL_MEMBERS');
      const ids = (existingEntry.memberIds || []).map((m) =>
        typeof m === 'object' ? String(m._id) : String(m)
      );
      setSelectedIds(ids);
    } else {
      setAllMembers(true);
      setSelectedIds([]);
    }
  }, [visible, villa, existingEntry]);

  if (!villa) return null;

  const toggleMember = (userId: string) => {
    setSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const canSave = allMembers || selectedIds.length > 0;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={`${villa.unitNumber}${villa.blockOrBuilding ? ` • ${villa.blockOrBuilding}` : ''}`}
      footer={
        <View className="flex-row gap-3">
          {existingEntry ? (
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => {
                onRemoveVilla(villa._id);
                onClose();
              }}
            >
              {t('remove', 'Remove')}
            </Button>
          ) : (
            <Button variant="outline" className="flex-1" onPress={onClose}>
              {t('cancel', 'Cancel')}
            </Button>
          )}
          <Button
            variant="default"
            className="flex-1"
            disabled={!canSave}
            onPress={() => {
              onSaveVilla({
                targetVillaId: villa._id,
                selectionMode: allMembers ? 'ALL_MEMBERS' : 'SELECTED_MEMBERS',
                memberIds: allMembers ? [] : selectedIds,
              });
              onClose();
            }}
          >
            {t('save', 'Save')}
          </Button>
        </View>
      }
    >
      <View className="gap-4 pb-4">
        <View className="flex-row items-center justify-between rounded-2xl bg-muted p-3 border border-border">
          <View className="flex-1 pe-3">
            <Text className="text-sm font-semibold text-foreground text-start">
              {t('sos_notify_all_members_title', 'Notify All Villa Members')}
            </Text>
            <Text className="text-xs text-muted-foreground text-start">
              {t(
                'sos_notify_all_members_hint',
                'Automatically alerts everyone living in this villa during an SOS.'
              )}
            </Text>
          </View>
          <ToggleSwitch value={allMembers} onValueChange={setAllMembers} />
        </View>

        {!allMembers ? (
          <View className="gap-3">
            <Text className="text-sm font-semibold text-foreground text-start">
              {t('sos_select_members_title', 'Select Specific Members')}
            </Text>
            {villa.residents.length === 0 ? (
              <EmptyState
                title={t('sos_no_residents_title', 'No Residents Listed')}
                description={t(
                  'sos_no_residents_desc',
                  'Use "Notify All Villa Members" or choose another villa.'
                )}
              />
            ) : (
              villa.residents.map((resident) => {
                const uid = String(resident.userId);
                return (
                  <Checkbox
                    key={uid}
                    checked={selectedIds.includes(uid)}
                    onCheckedChange={() => toggleMember(uid)}
                    label={resident.name}
                    description={resident.residencyType}
                  />
                );
              })
            )}
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
};
