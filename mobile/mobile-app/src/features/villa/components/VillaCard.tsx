import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Home, User, Edit2, Search, MoreVertical } from 'lucide-react-native';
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
  const rawUnit = String(villa.unitNumber || '').trim();
  const unitTitle = rawUnit.toLowerCase().startsWith('unit')
    ? rawUnit
    : `${t('unit_label', 'Unit')} ${rawUnit}`;
  const memberCount = Array.isArray(villa.residents) ? villa.residents.length : 0;

  return (
    <View className={`mb-3 p-3.5 bg-card border border-border/40 rounded-3xl shadow-sm ${className}`}>
      {/* Top Section: Avatar + Details (Left) and Status + Type (Right) */}
      <View className="flex-row items-start justify-between gap-2">
        {/* Left: Avatar + Identity */}
        <View className="flex-row items-start flex-1 min-w-0">
          {/* Circular Avatar */}
          <View className="w-11 h-11 rounded-full bg-primary/10 border-2 border-primary/20 items-center justify-center me-3 shrink-0 shadow-sm">
            <Home size={19} className="text-primary" />
          </View>

          {/* Unit Number & Subtitle */}
          <View className="flex-1 min-w-0 mt-0.5">
            <Text
              className="text-sm phone-md:text-base font-bold text-foreground tracking-tight"
              numberOfLines={2}
            >
              {unitTitle}
            </Text>

            <Text
              className="text-2xs phone-md:text-xs text-muted-foreground mt-0.5"
              numberOfLines={2}
            >
              {subtitleText}
            </Text>

            {memberCount > 0 ? (
              <View className="flex-row items-center gap-1 mt-1.5">
                <User size={11} className="text-muted-foreground shrink-0" />
                <Text className="text-2xs font-semibold text-muted-foreground">
                  {t('members', 'Members')}: {memberCount}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Right: Status & Unit Type */}
        <View className="items-end gap-1.5 shrink-0">
          <StatusBadge
            label={villa.status || 'Vacant'}
            variant={getStatusVariant(villa.status)}
            size="sm"
          />
          <View className="bg-secondary px-2 py-0.5 rounded-full border border-border/50">
            <Text className="text-micro font-bold text-secondary-foreground uppercase tracking-wider">
              {villa.type || 'Apartment'}
            </Text>
          </View>
        </View>
      </View>

      {/* Compact Inline Action Buttons */}
      <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-border/40">
        <TouchableOpacity 
          onPress={() => onPress(villa)} 
          activeOpacity={0.7}
          className={`flex-1 py-2.5 min-h-11 rounded-2xl bg-secondary/80 border border-border/50 active:bg-secondary flex-row items-center justify-center transition-all ${onEdit ? 'me-1.5' : ''}`}
        >
          <View className="w-6 h-6 rounded-full bg-foreground/5 items-center justify-center shrink-0 me-2">
            <Search size={13} className="text-foreground" />
          </View>
          <Text className="text-xs phone-md:text-sm font-extrabold text-foreground tracking-wide shrink" numberOfLines={1}>{t('view_details', 'View Details')}</Text>
        </TouchableOpacity>
        
        {onEdit ? (
          <TouchableOpacity 
            onPress={() => onEdit(villa)} 
            activeOpacity={0.7}
            className="flex-1 py-2.5 min-h-11 rounded-2xl bg-primary/10 border border-primary/20 active:bg-primary/20 flex-row items-center justify-center transition-all ms-1.5"
          >
            <View className="w-6 h-6 rounded-full bg-primary/10 items-center justify-center shrink-0 me-2">
              <Edit2 size={13} className="text-primary" />
            </View>
            <Text className="text-xs phone-md:text-sm font-extrabold text-primary tracking-wide shrink" numberOfLines={1}>{t('edit_unit', 'Edit Unit')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};
