import React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Bug, Sparkles, HelpCircle } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { PressableScale, enter } from '@/lib/theme';
import { useTranslation } from '@/src/utils/i18n';
import {
  ReportType,
  REPORT_TYPE_OPTIONS,
} from '../constants/issueReport.constants';

export interface ReportTypeSelectorProps {
  value: ReportType | null;
  onSelect: (type: ReportType) => void;
  error?: string;
  disabled?: boolean;
}

const ICON_MAP = {
  Bug,
  Sparkles,
  HelpCircle,
};

export const ReportTypeSelector: React.FC<ReportTypeSelectorProps> = ({
  value,
  onSelect,
  error,
  disabled = false,
}) => {
  const { t } = useTranslation();

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">
        {t('report_issue_type', 'Issue Type')}
        <Text className="text-lg font-bold text-danger"> *</Text>
      </Text>

      <View className="flex-row gap-2" accessibilityRole="radiogroup">
        {REPORT_TYPE_OPTIONS.map((opt, index) => {
          const isSelected = value === opt.value;
          const IconComponent = ICON_MAP[opt.iconName];

          return (
            <Animated.View key={opt.value} entering={enter.pop(index)} className="min-w-0 flex-1">
              <PressableScale
                scaleTo={0.9}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected, disabled }}
                accessibilityLabel={opt.label}
                disabled={disabled}
                onPress={() => onSelect(opt.value)}
                className={cn(
                  'items-center rounded-2xl px-1 py-3',
                  isSelected && 'bg-primary/10',
                  disabled && 'opacity-60'
                )}
              >
                <View
                  className={cn(
                    'mb-2 h-14 w-14 items-center justify-center rounded-full',
                    isSelected ? 'bg-primary' : 'bg-muted'
                  )}
                >
                  <Icon
                    as={IconComponent}
                    size={24}
                    className={isSelected ? 'text-primary-foreground' : 'text-muted-foreground'}
                  />
                </View>

                <Text
                  className={cn(
                    'text-center text-xs',
                    isSelected ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground'
                  )}
                  numberOfLines={2}
                >
                  {t(`report_type_${opt.value.toLowerCase()}`, opt.label)}
                </Text>
              </PressableScale>
            </Animated.View>
          );
        })}
      </View>

      {error ? (
        <Text accessibilityRole="alert" className="text-xs font-medium text-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
};

export default ReportTypeSelector;
