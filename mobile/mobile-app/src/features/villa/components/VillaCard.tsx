import React from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Home, User } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { Villa } from '../store/villaSlice';
import { useTranslation } from '@/src/utils/i18n';

interface VillaCardProps {
  villa: Villa;
  onPress: (villa: Villa) => void;
  onEdit?: (villa: Villa) => void;
  className?: string;
}

export const VillaCard: React.FC<VillaCardProps> = ({ 
  villa, 
  onPress, 
  onEdit,
  className = '' 
}) => {
  const { t } = useTranslation();

  const getStatusVariant = (status?: string): StatusVariant => {
    switch (status) {
      case 'Occupied':
        return 'success';
      case 'Vacant':
        return 'warning';
      case 'Under Maintenance':
      case 'Under Renovation':
        return 'danger';
      case 'For Sale':
      case 'For Rent':
        return 'info';
      default:
        return 'neutral';
    }
  };

  const rawBlock = villa.blockOrBuilding?.trim();
  const blockText = rawBlock
    ? rawBlock.toLowerCase().startsWith('block') || rawBlock.toLowerCase().startsWith('tower')
      ? rawBlock
      : `Block ${rawBlock}`
    : 'Main Block';

  const floorText = villa.floor !== undefined && villa.floor !== null && String(villa.floor).trim() !== ''
    ? `Floor ${villa.floor}`
    : undefined;

  const areaVal = villa.floorAreaSqFt || villa.squareFeetArea;
  const areaText = areaVal ? `${areaVal} sq.ft` : undefined;

  const subtitleText = [blockText, floorText, areaText].filter(Boolean).join(' • ');
  // Avoid "Unit Unit 5" when the stored number already carries the prefix.
  const rawUnit = String(villa.unitNumber || '').trim();
  const unitTitle = rawUnit.toLowerCase().startsWith('unit')
    ? rawUnit
    : `${t('unit_label', 'Unit')} ${rawUnit}`;
  const primaryResName = villa.primaryResident?.name || villa.primaryResident?.email;
  const memberCount = Array.isArray(villa.residents) ? villa.residents.length : 0;

  return (
    <View className={`mb-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs ${className}`}>
      {/* Identity + status */}
      <View className="flex-row items-start justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-start gap-3">
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Icon as={Home} size={20} className="text-primary" />
          </View>

          <View className="min-w-0 flex-1">
            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
              {unitTitle}
            </Text>

            <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>
              {subtitleText}
            </Text>

            <View className="mt-2 flex-row flex-wrap items-center gap-2">
              <View className="rounded-full bg-muted px-3 py-1">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                  {villa.type || 'Apartment'}
                </Text>
              </View>
            </View>
            {memberCount > 0 ? (
              <View className="mt-1.5 flex-row items-center gap-1">
                <Icon as={User} size={12} className="shrink-0 text-muted-foreground" />
                <Text className="text-2xs font-semibold text-muted-foreground">
                  {t('members', 'Members')}: {memberCount}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View className="shrink-0 items-end">
          <StatusBadge
            label={villa.status || 'Vacant'}
            variant={getStatusVariant(villa.status)}
            size="sm"
          />
        </View>
      </View>

      {/* Assigned resident */}
      {primaryResName ? (
        <View className="mt-3 flex-row items-center justify-between gap-2 rounded-xl bg-muted px-3 py-3">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <View className="h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success-soft">
              <Icon as={User} size={14} className="text-success" />
            </View>
            <View className="min-w-0 flex-1 flex-row items-center">
              <Text className="shrink text-xs font-semibold text-foreground" numberOfLines={1}>
                {primaryResName}
              </Text>
              <Text className="ms-1 shrink-0 text-2xs font-medium text-muted-foreground">
                | {t('resident', 'Resident')}
              </Text>
            </View>
          </View>

          <Text className="shrink text-micro font-bold uppercase tracking-widest text-muted-foreground" numberOfLines={2}>
            {t('primary', 'Primary')}
          </Text>
        </View>
      ) : null}

      {/* Actions */}
      <View className="mt-3 flex-row items-center gap-2 border-t border-border/60 pt-3">
        <ActionButton label={t('view_details', 'View Details')} intent="neutral" fill onPress={() => onPress(villa)} />

        {onEdit ? (
          <ActionButton label={t('edit_unit', 'Edit Unit')} intent="primary" fill onPress={() => onEdit(villa)} />
        ) : null}
      </View>
    </View>
  );
};
