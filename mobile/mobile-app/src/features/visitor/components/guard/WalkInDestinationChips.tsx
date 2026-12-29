import React from 'react';
import { View } from 'react-native';
import { Chip } from '@/components/common/Chip';
import { Text } from '@/components/ui/text';
import { useTranslation } from '@/src/utils/i18n';
import { Building2 } from 'lucide-react-native';

export interface SelectedWalkInDestination {
  key: string;
  villaId: string;
  villaName: string;
  residentId?: string;
  residentName?: string;
}

export interface WalkInDestinationChipsProps {
  destinations: SelectedWalkInDestination[];
  maxDestinations: number;
  onRemove: (key: string) => void;
  disabled?: boolean;
}

export const WalkInDestinationChips: React.FC<WalkInDestinationChipsProps> = ({
  destinations,
  maxDestinations,
  onRemove,
  disabled = false,
}) => {
  const { t } = useTranslation();
  if (destinations.length === 0) return null;

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="text-2xs font-semibold text-muted-foreground">
          {t('gate_selected_villas', 'Selected villas')} ({destinations.length}/{maxDestinations})
        </Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {destinations.map((dest) => {
          const label = dest.residentName
            ? `${dest.villaName} · ${dest.residentName}`
            : dest.villaName;
          return (
            <Chip
              key={dest.key}
              label={label}
              icon={Building2}
              selected
              onRemove={disabled ? undefined : () => onRemove(dest.key)}
            />
          );
        })}
      </View>
    </View>
  );
};

export default WalkInDestinationChips;
