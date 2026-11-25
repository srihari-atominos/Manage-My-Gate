import React from 'react';
import { View, TouchableOpacity, ScrollView } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { User, Users, Car, Package, Wrench, ChevronRight } from 'lucide-react-native';
import { PassTypeKey } from '../../mocks/visitorMocks';
import { useTranslation } from '@/src/utils/i18n';

export interface InvitationOption {
  type: PassTypeKey;
  title: string;
  description: string;
  icon: React.ComponentType<{ size?: number; color?: string; className?: string }>;
  badge?: string;
}

export const INVITATION_OPTIONS: InvitationOption[] = [
  {
    type: 'GUEST',
    title: 'Guest Pass',
    description: 'Pre-approve individual friends, family, or personal visitors',
    icon: User,
  },
  {
    type: 'GROUP',
    title: 'Group Visit',
    description: 'Host events, parties, or bulk visitors with a single pass',
    icon: Users,
    badge: 'Multi-Guest',
  },
  {
    type: 'CAB',
    title: 'Cab / Auto',
    description: 'Pre-approve Uber, Ola, or taxi vehicles for auto gate barrier opening',
    icon: Car,
  },
  {
    type: 'DELIVERY',
    title: 'Delivery',
    description: 'Quick entry pass for Swiggy, Zomato, Amazon, courier agents',
    icon: Package,
  },
  {
    type: 'SERVICE',
    title: 'Service / Staff',
    description: 'Long-term entry pass for maid, driver, electrician, daily staff',
    icon: Wrench,
    badge: 'Recurring',
  },
];

interface VisitorInvitationTypeSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelectType: (type: PassTypeKey) => void;
}

export const VisitorInvitationTypeSheet: React.FC<VisitorInvitationTypeSheetProps> = ({
  visible,
  onClose,
  onSelectType,
}) => {
  const { t, translateText } = useTranslation();

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('select_invitation_type', 'Select Invitation Type')}>
      <View className="gap-2.5 sm:gap-3 pb-8">
        <Text variant="muted" className="text-xs text-muted-foreground px-1 leading-relaxed mb-0.5">
          {t('select_visitor_pass_type_desc', 'Choose the type of visitor pass to generate the appropriate multi-step entry approval.')}
        </Text>

        {INVITATION_OPTIONS.map((option) => {
          const IconComp = option.icon;
          return (
            <TouchableOpacity
              key={option.type}
              onPress={() => {
                onSelectType(option.type);
                onClose();
              }}
              activeOpacity={0.7}
              className="flex-row items-start bg-card border border-border/80 rounded-2xl p-3.5 sm:p-4 gap-3 sm:gap-3.5 active:bg-muted/30 shadow-2xs"
            >
              <View className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-primary/10 items-center justify-center shrink-0 mt-0.5">
                <IconComp size={20} className="text-primary" />
              </View>

              <View className="flex-1 min-w-0 gap-1">
                <View className="flex-row items-center flex-wrap gap-1.5 sm:gap-2">
                  <Text className="text-sm sm:text-base font-bold text-foreground">
                    {translateText(option.title)}
                  </Text>
                  {option.badge ? (
                    <View className="bg-secondary px-2 py-0.5 rounded-full border border-border shrink-0">
                      <Text className="text-[10px] font-semibold text-secondary-foreground">
                        {translateText(option.badge)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text variant="muted" className="text-xs text-muted-foreground leading-5">
                  {translateText(option.description)}
                </Text>
              </View>

              <View className="self-center shrink-0 ms-1">
                <ChevronRight size={18} className="text-muted-foreground" />
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </BottomSheet>
  );
};
