import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { User, Users, Car, Package, Wrench, ChevronRight } from 'lucide-react-native';
import { PassTypeKey } from '../../mocks/visitorMocks';
import { getAllowedVisitorPassTypes, VisitorPassScope } from '../../utils/visitorPassPermissions';
import { useLiveVisitorConfig } from '../../hooks/useLiveVisitorConfig';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useTranslation } from '@/src/utils/i18n';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { PressableScale } from '@/lib/theme';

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
  allowedTypes?: PassTypeKey[];
  passScope?: VisitorPassScope;
}

export const VisitorInvitationTypeSheet: React.FC<VisitorInvitationTypeSheetProps> = ({
  visible,
  onClose,
  onSelectType,
  allowedTypes,
  passScope = 'residentPass',
}) => {
  const { t, translateText } = useTranslation();
  const { user: sessionUser } = useAuth();
  const user = useLiveVisitorConfig(sessionUser);
  const permittedTypes = React.useMemo(() => {
    const baseTypes = allowedTypes ?? getAllowedVisitorPassTypes(user, passScope);
    const scopeConfig = (user as any)?.visitorConfig?.[passScope];
    if (!scopeConfig) return baseTypes;

    const configMap: Record<PassTypeKey, boolean> = {
      GUEST: scopeConfig.guestPass !== false,
      GROUP: scopeConfig.groupVisit !== false,
      CAB: scopeConfig.cabAuto?.enabled !== false,
      DELIVERY: scopeConfig.delivery?.enabled !== false,
      SERVICE: scopeConfig.serviceStaff !== false,
    };
    return baseTypes.filter((tKey) => configMap[tKey] !== false);
  }, [allowedTypes, user, passScope]);
  const visibleOptions = React.useMemo(
    () => INVITATION_OPTIONS.filter((opt) => permittedTypes.includes(opt.type)),
    [permittedTypes]
  );

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('select_invitation_type', 'Select Invitation Type')}>
      <View className="gap-3 pb-8">
        <Text className="text-xs font-medium text-muted-foreground px-1 leading-snug">
          {t('select_visitor_pass_type_desc', 'Choose the type of visitor pass to generate the appropriate multi-step entry approval.')}
        </Text>

        {visibleOptions.length === 0 ? (
          <View className="items-center rounded-2xl bg-muted p-4">
            <Text className="text-center text-sm font-semibold text-foreground">
              {t('no_invitation_types_permitted', 'No invitation types are enabled for your role.')}
            </Text>
          </View>
        ) : null}

        <AdaptiveGrid columns={{ phone: 1, tablet: 2 }} gap={12}>
        {visibleOptions.map((option) => {
          const IconComp = option.icon;
          return (
            <PressableScale
              key={option.type}
              onPress={() => {
                onSelectType(option.type);
                onClose();
              }}
              accessibilityRole="button"
              className="min-h-[4.75rem] flex-row items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs active:bg-muted/40"
            >
              <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                <Icon as={IconComp as any} size={20} className="text-primary" />
              </View>

              <View className="flex-1 min-w-0 gap-0.5">
                <View className="flex-row flex-wrap items-center gap-2">
                  <Text className="text-base font-semibold text-foreground">
                    {translateText(option.title)}
                  </Text>
                  {option.badge ? (
                    <View className="shrink-0 rounded-full bg-secondary px-2 py-0.5">
                      <Text className="text-2xs font-semibold text-secondary-foreground">
                        {translateText(option.badge)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text className="text-xs font-medium leading-snug text-muted-foreground">
                  {translateText(option.description)}
                </Text>
              </View>

              <Icon as={ChevronRight} size={18} className="shrink-0 text-muted-foreground" />
            </PressableScale>
          );
        })}
        </AdaptiveGrid>
      </View>
    </BottomSheet>
  );
};
