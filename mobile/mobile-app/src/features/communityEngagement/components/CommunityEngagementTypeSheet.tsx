import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Bell, BarChart3, Check } from 'lucide-react-native';
import { EngagementContentType } from '../types/communityEngagement.types';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';

export interface ContentTypeCatalogOption {
  type: EngagementContentType;
  icon: any;
}

export const CONTENT_TYPE_OPTIONS: ContentTypeCatalogOption[] = [
  {
    type: 'NOTICE',
    icon: Bell,
  },
  {
    type: 'POLL',
    icon: BarChart3,
  },
];

export interface CommunityEngagementTypeSheetProps {
  visible: boolean;
  selectedType?: EngagementContentType;
  onClose: () => void;
  onSelectType: (type: EngagementContentType) => void;
}

export const CommunityEngagementTypeSheet: React.FC<CommunityEngagementTypeSheetProps> = ({
  visible,
  selectedType = 'NOTICE',
  onClose,
  onSelectType,
}) => {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('create_engagement')}>
      <View className="gap-3 px-1 pb-6 pt-1">
        <Text variant="muted" className="px-1 text-xs font-medium">
          {t('choose_what_to_create')}
        </Text>

        {CONTENT_TYPE_OPTIONS.map((option) => {
          const IconComp = option.icon;
          const isSelected = selectedType === option.type;
          const isNotice = option.type === 'NOTICE';

          const label = isNotice ? t('notice') : t('poll');
          const badge = isNotice ? t('announcement') : t('voting');
          const hint = isNotice ? t('notice_type_hint') : t('poll_type_hint');
          const examples = isNotice ? t('notice_type_examples') : t('poll_type_examples');

          return (
            <TouchableOpacity
              key={option.type}
              onPress={() => {
                onSelectType(option.type);
                onClose();
              }}
              activeOpacity={0.7}
              className={cn(
                'flex-row items-center gap-3.5 rounded-2xl border p-4',
                isSelected
                  ? 'border-primary bg-primary/10'
                  : 'border-border/60 bg-card active:bg-muted'
              )}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Select content type ${label}`}
            >
              <View
                className={cn(
                  'h-12 w-12 items-center justify-center rounded-xl',
                  isSelected ? 'bg-primary' : 'bg-primary/10'
                )}
              >
                <IconComp
                  size={24}
                  color={isSelected ? colors.onPrimary : colors.primary}
                />
              </View>

              <View className="min-w-0 flex-1 gap-1">
                <View className="flex-row flex-wrap items-center gap-2">
                  <Text className="text-base font-bold text-foreground">
                    {label}
                  </Text>
                  <View className="rounded-full bg-secondary px-2 py-0.5">
                    <Text className="text-2xs font-semibold text-secondary-foreground">
                      {badge}
                    </Text>
                  </View>
                </View>

                <Text variant="muted" className="text-xs font-medium leading-snug">
                  {hint}
                </Text>

                <Text className="text-2xs font-medium text-primary-ink">
                  e.g. {examples}
                </Text>
              </View>

              {isSelected ? (
                <View className="ms-1 h-6 w-6 items-center justify-center rounded-full bg-primary">
                  <Check size={14} color={colors.onPrimary} />
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </BottomSheet>
  );
};

export default CommunityEngagementTypeSheet;
