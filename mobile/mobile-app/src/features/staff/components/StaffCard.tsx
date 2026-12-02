import React from 'react';
import { Pressable, View } from 'react-native';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { staffCategoryLabel, staffCategoryOf } from '../staffCategories';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { StaffMember, getDepartmentLabel } from '../services/staffService';
import { Phone, Edit3, Trash2, Eye } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { StaffAvatar } from './StaffAvatar';

interface StaffCardProps {
  member: StaffMember;
  canManage: boolean;
  onPress: (member: StaffMember) => void;
  onEdit?: (member: StaffMember) => void;
  onDelete?: (member: StaffMember) => void;
}

const getStatusVariant = (status: string): StatusVariant => {
  switch (status) {
    case 'Active':
      return 'success';
    case 'Pending':
      return 'warning';
    case 'Inactive':
    default:
      return 'neutral';
  }
};

export const StaffCard: React.FC<StaffCardProps> = ({
  member,
  canManage,
  onPress,
  onEdit,
  onDelete,
}) => {
  const { t } = useTranslation();
  const subtitle = member.designation
    ? `${member.designation} • ${getDepartmentLabel(member)}`
    : getDepartmentLabel(member);

  return (
    <View className="mb-2.5 rounded-2xl bg-card border border-border p-3 shadow-sm">
      <Pressable
        onPress={() => onPress(member)}
        accessibilityRole="button"
        accessibilityLabel={`Open details for ${member.name}`}
      >
        <View className="flex-row items-center">
          <View className="me-2.5 shrink-0">
            <StaffAvatar name={member.name} photoUrl={member.photoUrl} size={40} />
          </View>
          <View className="flex-1 min-w-0">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-sm font-semibold text-foreground flex-1" numberOfLines={1}>
                {member.name}
              </Text>
              <StatusBadge
                label={member.status}
                variant={getStatusVariant(member.status)}
                size="sm"
              />
            </View>
            <View className="flex-row items-center gap-1.5 mt-0.5">
              <Text className="text-xs text-muted-foreground flex-1" numberOfLines={1}>
                {subtitle}
              </Text>
              {member.staffCode ? (
                <View className="px-1.5 py-0.5 rounded bg-muted shrink-0">
                  <Text className="text-[10px] font-mono text-muted-foreground">
                    {member.staffCode}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <View className="mt-2 pt-2 border-t border-border/40 flex-row items-center justify-between gap-2">
          <StatusBadge
            label={staffCategoryLabel(member)}
            variant={staffCategoryOf(member) === 'UNIT' ? 'warning' : 'gold'}
            size="sm"
          />
          <View className="flex-row items-center shrink-0">
            <Phone size={12} className="text-muted-foreground me-1" />
            <Text className="text-xs text-foreground font-medium" numberOfLines={1}>
              {member.phone}
            </Text>
          </View>
        </View>
      </Pressable>

      {/* Action Buttons Row */}
      <View className="mt-2 pt-2 border-t border-border/40 flex-row items-center justify-end gap-2">
        <Button
          size="sm"
          variant="ghost"
          className="h-8 px-2.5"
          onPress={() => onPress(member)}
          accessibilityLabel={`View details for ${member.name}`}
        >
          <Eye size={13} className="text-foreground me-1" />
          <Text className="text-xs font-medium text-foreground">{t('staff_card_view', 'View')}</Text>
        </Button>

        {canManage && onEdit ? (
          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2.5"
            onPress={() => onEdit(member)}
            accessibilityLabel={`Edit ${member.name}`}
          >
            <Edit3 size={13} className="text-foreground me-1" />
            <Text className="text-xs font-medium text-foreground">{t('staff_card_edit', 'Edit')}</Text>
          </Button>
        ) : null}

        {canManage && onDelete ? (
          <Button
            size="sm"
            variant="destructive"
            className="h-8 px-2.5"
            onPress={() => onDelete(member)}
            accessibilityLabel={`Delete ${member.name}`}
          >
            <Trash2 size={13} className="text-destructive-foreground me-1" />
            <Text className="text-xs font-medium text-destructive-foreground">{t('staff_card_delete', 'Delete')}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  );
};

export default StaffCard;
