import React from 'react';
import { View } from 'react-native';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { staffCategoryLabel, staffCategoryOf } from '../staffCategories';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { StaffMember } from '../services/staffService';
import { Phone, Mail, Edit3, Trash2, Eye } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { StaffAvatar } from './StaffAvatar';
import { getDepartmentLabel } from '../services/staffService';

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

const getTypeVariant = (type: string): StatusVariant => {
  return type === 'In-House Staff' ? 'info' : 'neutral';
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
    <View className="mb-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      <View className="flex-row items-center gap-3">
        <View className="shrink-0">
          <StaffAvatar name={member.name} photoUrl={member.photoUrl} size={48} />
        </View>
        <View className="min-w-0 flex-1">
          <View className="flex-row flex-wrap items-center gap-1.5">
            <Text className="shrink text-base font-semibold tracking-tight text-foreground" numberOfLines={1}>
              {member.name}
            </Text>
            {member.staffCode ? (
              <View className="rounded-md bg-muted px-1.5 py-0.5">
                <Text className="font-mono text-2xs font-semibold text-muted-foreground">
                  {member.staffCode}
                </Text>
              </View>
            ) : null}
          </View>
          <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      </View>

      <View className="mt-3 flex-row flex-wrap gap-1.5">
        <StatusBadge
          label={member.status}
          variant={getStatusVariant(member.status)}
          size="sm"
        />
        <StatusBadge
          label={member.type}
          variant={getTypeVariant(member.type)}
          size="sm"
        />
        <StatusBadge
          label={staffCategoryLabel(member)}
          variant={staffCategoryOf(member) === 'UNIT' ? 'warning' : 'gold'}
          size="sm"
        />
      </View>

      {/* Contact Info Row */}
      <View className="mt-3 flex-row flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/60 pt-3">
        <View className="flex-row items-center gap-1.5">
          <Icon as={Phone} size={14} className="text-muted-foreground" />
          <Text className="text-xs font-semibold text-foreground">
            {member.phone}
          </Text>
        </View>
        {member.email ? (
          <View className="min-w-[120px] flex-1 flex-row items-center gap-1.5">
            <Icon as={Mail} size={14} className="text-muted-foreground" />
            <Text className="min-w-0 flex-1 text-xs font-medium text-muted-foreground" numberOfLines={1}>
              {member.email}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Action Buttons Row */}
      <View className="mt-3 flex-row flex-wrap items-center justify-end gap-2">
        <Button
          size="sm"
          variant="ghost"
          leftIcon={Eye}
          onPress={() => onPress(member)}
          accessibilityLabel={`View details for ${member.name}`}
        >
          {t('staff_card_view', 'View')}
        </Button>

        {canManage && onEdit ? (
          <Button
            size="sm"
            variant="outline"
            leftIcon={Edit3}
            onPress={() => onEdit(member)}
            accessibilityLabel={`Edit ${member.name}`}
          >
            {t('staff_card_edit', 'Edit')}
          </Button>
        ) : null}

        {canManage && onDelete ? (
          <Button
            size="sm"
            variant="destructive-outline"
            leftIcon={Trash2}
            onPress={() => onDelete(member)}
            accessibilityLabel={`Delete ${member.name}`}
          >
            {t('staff_card_delete', 'Delete')}
          </Button>
        ) : null}
      </View>
    </View>
  );
};

export default StaffCard;
