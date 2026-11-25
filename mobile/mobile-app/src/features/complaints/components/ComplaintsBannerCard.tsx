import React from 'react';
import { View, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from 'expo-router';
import { PlusCircle, ListTodo, Wrench } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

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
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.min(windowWidth - 32, 560);
  const cardHeight = Math.round((cardWidth - 8) * (732 / 1600));

  const handlePress = () => {
    if (onExplorePress) {
      onExplorePress();
    }
  };

  return (
    <View className={`w-full mb-3 ${className || ''}`}>
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={handlePress}
        disabled={!onExplorePress}
        style={{ width: cardWidth, alignSelf: 'center' }}
      >
        <View
          style={{ width: cardWidth - 8, height: cardHeight }}
          className="rounded-3xl overflow-hidden border border-border/70 shadow-xs bg-card relative self-center"
        >
          <Image
            source={require('../../../../assets/images/banners/banner_complaints.png')}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
            fadeDuration={0}
            accessibilityLabel={t('banner_complaints_title', 'Complaints & Helpdesk')}
          />
        </View>
      </TouchableOpacity>

      {/* Quick Action Navigation Strip */}
      {showQuickPills && (
        <View className="flex-row items-center justify-between gap-2 mt-2 px-1">
          <TouchableOpacity
            onPress={() => router.push('/(resident)/complaints/raise-ticket' as any)}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-card border border-border/70 shadow-2xs"
            accessibilityRole="button"
            accessibilityLabel="Raise Support Ticket"
          >
            <PlusCircle size={14} className="text-orange-600 dark:text-orange-400" />
            <Text className="text-xs font-bold text-foreground">Raise Ticket</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/complaints/my-tickets' as any)}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-card border border-border/70 shadow-2xs"
            accessibilityRole="button"
            accessibilityLabel="Track My Tickets"
          >
            <ListTodo size={14} className="text-primary" />
            <Text className="text-xs font-bold text-foreground">My Tickets</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/complaints/dashboard' as any)}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-card border border-border/70 shadow-2xs"
            accessibilityRole="button"
            accessibilityLabel="View SLA Dashboard"
          >
            <Wrench size={14} className="text-amber-600 dark:text-amber-400" />
            <Text className="text-xs font-bold text-foreground">SLA Hub</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default ComplaintsBannerCard;
