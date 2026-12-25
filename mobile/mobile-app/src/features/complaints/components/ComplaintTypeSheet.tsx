import React from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { PressableScale } from '@/lib/theme';
import {
  Wrench,
  Zap,
  Hammer,
  ArrowUpDown,
  Wind,
  ShieldAlert,
  Sparkles,
  Car,
  Dumbbell,
  HelpCircle,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { cn } from '@/lib/utils';

export interface ComplaintCategoryOption {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ size?: number; color?: string; className?: string }>;
  iconColor?: string;
  iconBg?: string;
  badge?: string;
}

export const COMPLAINT_CATEGORY_OPTIONS: ComplaintCategoryOption[] = [
  {
    id: 'Plumbing',
    title: 'Plumbing & Water',
    description: 'Water leakages, tap repairs, flush tanks, drainage & water pressure',
    icon: Wrench,
    iconColor: '#0284c7',
    badge: 'Urgent Available',
  },
  {
    id: 'Electrical',
    title: 'Electrical & Power',
    description: 'Power trips, switchboard sparking, lighting replacement & intercom',
    icon: Zap,
    iconColor: '#eab308',
    badge: 'Priority Support',
  },
  {
    id: 'Carpentry',
    title: 'Carpentry & Woodwork',
    description: 'Door latches, lock repairs, cabinet hinges, window tracks & woodwork',
    icon: Hammer,
    iconColor: '#d97706',
  },
  {
    id: 'Elevators',
    title: 'Elevator & Lifts',
    description: 'Lift stuck, buttons unresponsive, fan or lighting faults in lift cabin',
    icon: ArrowUpDown,
    iconColor: '#ef4444',
    badge: 'Safety Critical',
  },
  {
    id: 'AC & HVAC',
    title: 'AC & Cooling',
    description: 'AC water leakage, cooling issues, compressor noise & filter service',
    icon: Wind,
    iconColor: '#06b6d4',
  },
  {
    id: 'Security',
    title: 'Security & Access Gate',
    description: 'Main gate boom barrier, guard attendance, CCTV coverage, access cards',
    icon: ShieldAlert,
    iconColor: '#8b5cf6',
  },
  {
    id: 'Housekeeping',
    title: 'Housekeeping & Cleanliness',
    description: 'Common area sweeping, garbage collection, staircase dustbins & pest spray',
    icon: Sparkles,
    iconColor: '#10b981',
  },
  {
    id: 'Parking',
    title: 'Parking & Basement',
    description: 'Wrong vehicle in bay, visitor parking issues, basement lighting',
    icon: Car,
    iconColor: '#6366f1',
  },
  {
    id: 'Amenities',
    title: 'Amenities & Facilities',
    description: 'Clubhouse, gym equipment, swimming pool, badminton court upkeep',
    icon: Dumbbell,
    iconColor: '#f97316',
  },
  {
    id: 'Others',
    title: 'General Issue / Other',
    description: 'General community suggestions, landscaping, or custom upkeep issues',
    icon: HelpCircle,
    iconColor: '#64748b',
  },
];

/** 10% tint of a category colour, for the icon tile behind it. */
const tintOf = (hex?: string) => (hex ? `${hex}1A` : undefined);

/**
 * Icon and data colour for a ticket category, so list rows and the picker
 * show the same category mark. Unknown categories fall back to the brand tile
 * (no `color` / `tint`: the caller uses `bg-primary/10` + `text-primary`).
 */
export function getComplaintCategoryVisual(category?: string | null): {
  icon: LucideIcon;
  color?: string;
  tint?: string;
} {
  const key = String(category || '').trim().toLowerCase();
  const match = key ? COMPLAINT_CATEGORY_OPTIONS.find((option) => option.id.toLowerCase() === key) : undefined;
  if (!match) return { icon: Wrench };
  return { icon: match.icon as LucideIcon, color: match.iconColor, tint: tintOf(match.iconColor) };
}

export interface ComplaintTypeSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelectCategory: (category: string) => void;
}

export const ComplaintTypeSheet: React.FC<ComplaintTypeSheetProps> = ({
  visible,
  onClose,
  onSelectCategory,
}) => {
  const { t, translateText } = useTranslation();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('select_issue_category', 'Select Issue Category')}
    >
      <View className="gap-4 pb-6 pt-3">
        <Text className="text-xs font-medium leading-snug text-muted-foreground">
          {t(
            'select_issue_category_desc',
            'Choose an issue category to launch the guided ticket creation wizard.'
          )}
        </Text>

        <AdaptiveGrid columns={{ phone: 1, tablet: 2 }} gap={12}>
          {COMPLAINT_CATEGORY_OPTIONS.map((option) => {
            const IconComp = option.icon;
            const tint = tintOf(option.iconColor);
            return (
              <PressableScale
                key={option.id}
                onPress={() => {
                  onSelectCategory(option.id);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel={option.title}
                className="min-h-touch flex-row items-center gap-3 rounded-2xl bg-card border border-border p-4 shadow-xs"
              >
                <View
                  className={cn('h-11 w-11 shrink-0 items-center justify-center rounded-full', !tint && 'bg-primary/10')}
                  style={tint ? { backgroundColor: tint } : undefined}
                >
                  {option.iconColor ? (
                    <IconComp size={20} color={option.iconColor} />
                  ) : (
                    <Icon as={IconComp as any} size={20} className="text-primary" />
                  )}
                </View>

                <View className="min-w-0 flex-1 gap-1">
                  <Text className="text-base font-semibold tracking-tight text-foreground">
                    {translateText(option.title)}
                  </Text>
                  <Text className="text-xs font-medium leading-snug text-muted-foreground">
                    {translateText(option.description)}
                  </Text>
                  {option.badge ? (
                    <View className="mt-0.5 self-start rounded-md bg-secondary px-2 py-0.5">
                      <Text className="text-micro font-bold uppercase tracking-wider text-secondary-foreground">
                        {translateText(option.badge)}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Icon as={ChevronRight} size={16} className="shrink-0 text-muted-foreground" />
              </PressableScale>
            );
          })}
        </AdaptiveGrid>
      </View>
    </BottomSheet>
  );
};

export default ComplaintTypeSheet;
