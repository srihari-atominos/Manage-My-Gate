import React from 'react';
import { View } from 'react-native';
import { Plug, Check, Mail, Zap, Smartphone, MessageSquare, Send, Flame, CreditCard, Landmark, Bot, Mic } from 'lucide-react-native';
import { ProviderCatalogItem } from '../services/integrationHubApi';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/lib/theme';

const PROVIDER_ICON_MAP: Record<string, React.ComponentType<any>> = {
  smtp: Mail,
  mail: Mail,
  resend: Zap,
  zap: Zap,
  twilio: Smartphone,
  smartphone: Smartphone,
  messagecentral: MessageSquare,
  'message-square': MessageSquare,
  msg91: Send,
  send: Send,
  firebase: Flame,
  flame: Flame,
  razorpay: CreditCard,
  'credit-card': CreditCard,
  banking: Landmark,
  landmark: Landmark,
  openai: Bot,
  bot: Bot,
  gemini: Mic,
  mic: Mic,
};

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
      className="me-3 w-44 items-center rounded-2xl bg-card border border-border/60 p-4 shadow-xs"
    >
      <View
        className={`mb-3 h-14 w-14 items-center justify-center rounded-full ${getProviderColorClass(
          provider.id
        )}`}
      >
        <Text className="text-2xl">{provider.icon || '🔌'}</Text>
      </View>

      <Text className="text-center text-sm font-bold text-foreground" numberOfLines={1}>
        {provider.name}
      </Text>
      <Text className="mt-0.5 text-center text-xs font-medium text-muted-foreground" numberOfLines={1}>
        {provider.category || 'Integration'}
      </Text>

      <View className="mb-3 mt-2 flex-row items-center gap-2">
        <View
          className={`h-1.5 w-1.5 rounded-full ${
            isMapped ? 'bg-success' : 'bg-muted-foreground/60'
          }`}
        />
        <Text
          className={`text-micro font-bold uppercase tracking-widest ${
            isMapped ? 'text-success' : 'text-muted-foreground'
          }`}
        >
          {isMapped ? `${activeCount} Active` : 'Available'}
        </Text>
      </View>

      {/* Action Indicator */}
      <View
        className={`min-h-9 w-full flex-row items-center justify-center gap-2 rounded-full px-3 ${
          isMapped ? 'bg-secondary' : 'bg-primary'
        }`}
      >
        {isMapped ? (
          <>
            <Icon as={Check} size={14} className="text-secondary-foreground" />
            <Text className="text-xs font-bold text-secondary-foreground">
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
