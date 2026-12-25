import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useRouter } from '@/src/utils/safeRouter';
import { ListTodo, PlusCircle, Wrench } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { FeatureBannerCard } from '@/components/ui/FeatureBannerCard';

interface ComplaintsBannerCardProps {
  showQuickPills?: boolean;
  onExplorePress?: () => void;
  className?: string;
}

export const ComplaintsBannerCard: React.FC<ComplaintsBannerCardProps> = ({
  showQuickPills = false,
  onExplorePress,
  className,
}) => {
  const router = useRouter();
  const { t } = useTranslation();

  const handlePress = () => {
    if (onExplorePress) {
      onExplorePress();
    }
  };

  return (
    <View className={`w-full mb-3 ${className || ''}`}>
      <FeatureBannerCard
        id="complaints"
        image={require('../../../../assets/images/banners/photo_complaints.jpg')}
        title={t('banner_complaints_title', 'Complaints & Helpdesk')}
        subtitle={t('banner_complaints_sub', 'Quick ticketing, live SLA & resolution.')}
        icon={Wrench}
        onPress={onExplorePress ? handlePress : undefined}
      />

      {/* Quick Action Navigation Strip */}
      {showQuickPills && (
        <View className="mt-2 flex-row items-center justify-between gap-2 px-1">
          <TouchableOpacity
            onPress={() => router.push('/(resident)/complaints/raise-ticket' as any)}
            className="min-h-touch min-w-0 flex-1 flex-row items-center justify-center gap-2 rounded-full bg-card px-3 py-2 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Raise Support Ticket"
          >
            <Icon as={PlusCircle} size={14} className="text-primary" />
            <Text numberOfLines={1} className="shrink text-xs font-semibold text-foreground">Raise Ticket</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/complaints/my-tickets' as any)}
            className="min-h-touch min-w-0 flex-1 flex-row items-center justify-center gap-2 rounded-full bg-card px-3 py-2 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Track My Tickets"
          >
            <Icon as={ListTodo} size={14} className="text-info" />
            <Text numberOfLines={1} className="shrink text-xs font-semibold text-foreground">My Tickets</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/complaints/dashboard' as any)}
            className="min-h-touch min-w-0 flex-1 flex-row items-center justify-center gap-2 rounded-full bg-card px-3 py-2 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="View SLA Dashboard"
          >
            <Icon as={Wrench} size={14} className="text-warning" />
            <Text numberOfLines={1} className="shrink text-xs font-semibold text-foreground">SLA Hub</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default ComplaintsBannerCard;
