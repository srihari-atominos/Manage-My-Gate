import React from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import {
  Lock,
  Mail,
  Smartphone,
  Bot,
  Zap,
  Flame,
  CreditCard,
  Landmark,
  MessageSquare,
  Send,
  Mic,
  Plug,
  ChevronRight,
} from 'lucide-react-native';
import { ListCard } from '@/components/ui/ListCard';
import { StatusVariant } from '@/components/ui/StatusBadge';
import { Icon } from '@/components/ui/icon';
import { IntegrationConnection } from '../services/integrationHubApi';

interface ConnectionCardProps {
  connection: IntegrationConnection;
  onPress?: (connection: IntegrationConnection) => void;
  onEdit?: (connection: IntegrationConnection) => void;
  onDisconnect: (connection: IntegrationConnection) => void;
}

export const ConnectionCard: React.FC<ConnectionCardProps> = ({
  connection,
  onPress,
  onEdit,
  onDisconnect,
}) => {
  const getProviderIcon = (provider: string) => {
    switch (provider.toLowerCase()) {
      case 'smtp':
        return Mail;
      case 'twilio':
        return Smartphone;
      case 'openai':
        return Bot;
      case 'resend':
        return Zap;
      case 'firebase':
        return Flame;
      case 'razorpay':
        return CreditCard;
      case 'banking':
        return Landmark;
      case 'messagecentral':
        return MessageSquare;
      case 'msg91':
        return Send;
      case 'gemini':
        return Mic;
      default:
        return Plug;
    }
  };

  // "Needs attention" when the last verification with the provider failed.
  const checkFailed = connection.lastCheck?.ok === false;
  const isConnected = connection.status !== 'disconnected' && !checkFailed;

  const mapStatusVariant = (): StatusVariant => {
    return isConnected ? 'success' : 'danger';
  };

  return (
    <ListCard
      title={connection.accountLabel || `${connection.provider.toUpperCase()} Connection`}
      subtitle={`Provider: ${connection.provider.toUpperCase()} • ID: ${connection.id.slice(-6)}`}
      leftIcon={getProviderIcon(connection.provider)}
      status={{
        label: connection.status === 'disconnected' ? 'DISCONNECTED' : checkFailed ? 'NEEDS ATTENTION' : 'CONNECTED',
        variant: mapStatusVariant(),
      }}
      rightContent={onPress ? <Icon as={ChevronRight} size={16} className="text-muted-foreground" /> : undefined}
      onPress={() => onPress && onPress(connection)}
      className="mb-3"
    >
      {/* Sub-Metadata Footer Row matching User Management / Role Card */}
      <View className="mt-1 flex-row flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
        <View className="min-w-0 shrink flex-row items-center gap-2">
          <View className="flex-row items-center gap-1 rounded-md bg-warning-soft px-2 py-1">
            <Icon as={Lock} size={12} className="text-warning" />
            <Text className="text-2xs font-bold text-warning" numberOfLines={1}>
              Encrypted Key Active
            </Text>
          </View>
        </View>

        {/* Action Button Row */}
        <View className="flex-row items-center gap-2">
          {onEdit && (
            <ActionButton label="Edit" intent="primary" onPress={() => onEdit(connection)} accessibilityLabel="Edit connection label" />
          )}

          <ActionButton label="Disconnect" intent="danger" onPress={() => onDisconnect(connection)} accessibilityLabel="Disconnect integration" />
        </View>
      </View>
    </ListCard>
  );
};

export default ConnectionCard;
