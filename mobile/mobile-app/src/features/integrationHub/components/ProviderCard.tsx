import React from 'react';
import { View } from 'react-native';
import { Plug, Check } from 'lucide-react-native';
import { ProviderCatalogItem } from '../services/integrationHubApi';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/lib/theme';

interface ProviderCardProps {
  provider: ProviderCatalogItem;
  activeCount?: number;
  onConnect: (provider: ProviderCatalogItem) => void;
}

export const ProviderCard: React.FC<ProviderCardProps> = ({
  provider,
  activeCount = 0,
  onConnect,
}) => {
  const isMapped = activeCount > 0;

  const getProviderColorClass = (id: string) => {
    switch (id.toLowerCase()) {
      case 'smtp':
      case 'resend':
        return 'bg-warning-soft';
      case 'twilio':
        return 'bg-info-soft';
      case 'openai':
        return 'bg-secondary';
      case 'firebase':
        return 'bg-primary/10';
      case 'razorpay':
      case 'banking':
        return 'bg-success-soft';
      default:
        return 'bg-muted';
    }
  };

  return (
    <PressableScale
      onPress={() => onConnect(provider)}
      accessibilityRole="button"
      accessibilityLabel={`${isMapped ? 'Manage' : 'Connect'} ${provider.name}`}
      className="me-3 w-48 justify-between rounded-2xl border border-border/60 bg-card p-4 shadow-xs"
    >
      {/* Top Header Row: Icon + Status */}
      <View className="mb-3 flex-row items-center justify-between gap-2">
        <View
          className={`h-11 w-11 shrink-0 items-center justify-center rounded-xl ${getProviderColorClass(
            provider.id
          )}`}
        >
          <Text className="text-base">{provider.icon || '🔌'}</Text>
        </View>

        <View
          className={`flex-row items-center gap-1 rounded-full px-2 py-1 ${
            isMapped ? 'bg-success-soft' : 'bg-muted'
          }`}
        >
          <View
            className={`w-1.5 h-1.5 rounded-full ${
              isMapped ? 'bg-success' : 'bg-muted-foreground/60'
            }`}
          />
          <Text
            className={`text-micro font-bold uppercase tracking-wide ${
              isMapped ? 'text-success' : 'text-muted-foreground'
            }`}
          >
            {isMapped ? `${activeCount} Active` : 'Available'}
          </Text>
        </View>
      </View>

      {/* Provider Info */}
      <View className="mb-3">
        <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
          {provider.name}
        </Text>
        <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
          {provider.category || 'Integration'}
        </Text>
      </View>

      {/* Action Indicator */}
      <View
        className={`min-h-[36px] w-full flex-row items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 ${
          isMapped ? 'bg-muted' : 'bg-primary'
        }`}
      >
        {isMapped ? (
          <>
            <Icon as={Check} size={14} className="text-foreground" />
            <Text className="text-xs font-bold text-foreground">
              Configured
            </Text>
          </>
        ) : (
          <>
            <Icon as={Plug} size={14} className="text-primary-foreground" />
            <Text className="text-xs font-bold text-primary-foreground">
              Connect
            </Text>
          </>
        )}
      </View>
    </PressableScale>
  );
};

export default ProviderCard;
