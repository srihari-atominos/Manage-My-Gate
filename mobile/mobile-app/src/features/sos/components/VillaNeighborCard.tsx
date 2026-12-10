import React from 'react';
import { ListCard } from '@/components/ui';
import { useTranslation } from '@/src/utils/i18n';
import type { SelectableVilla, SosContactEntry } from '../services/sosService';

interface VillaNeighborCardProps {
  villa: SelectableVilla;
  configuredEntry?: SosContactEntry;
  onPress: (villa: SelectableVilla) => void;
}

export const VillaNeighborCard: React.FC<VillaNeighborCardProps> = ({
  villa,
  configuredEntry,
  onPress,
}) => {
  const { t } = useTranslation();

  const membersLabel = `${villa.residents.length} ${t('sos_members_count', 'member(s)')}`;
  const subtitle = villa.blockOrBuilding
    ? `${villa.blockOrBuilding} • ${membersLabel}`
    : membersLabel;

  const status = configuredEntry
    ? {
        label:
          configuredEntry.selectionMode === 'ALL_MEMBERS'
            ? t('sos_all_members_badge', 'All Members')
            : `${configuredEntry.memberIds?.length || 0} Selected`,
        variant: 'success' as const,
      }
    : undefined;

  return (
    <ListCard
      title={villa.unitNumber}
      subtitle={subtitle}
      leftIcon="Home"
      status={status}
      showChevron
      onPress={() => onPress(villa)}
    />
  );
};
