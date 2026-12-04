import React from 'react';
import { View, ScrollView } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/ui/icon';
import { ShieldCheck, Calendar, Lock, Edit3, Trash2, Plug, RefreshCw } from 'lucide-react-native';
import { IntegrationConnection } from '../services/integrationHubApi';

interface ConnectionDetailsModalProps {
  visible: boolean;
  onClose: () => void;
  connection: IntegrationConnection | null;
  onEdit: (connection: IntegrationConnection) => void;
  onDisconnect: (connection: IntegrationConnection) => void;
  onTest?: (id: string) => void;
  isTesting?: boolean;
}

export const ConnectionDetailsModal: React.FC<ConnectionDetailsModalProps> = ({
  visible,
  onClose,
  connection,
  onEdit,
  onDisconnect,
  onTest,
  isTesting = false,
}) => {
  if (!connection) return null;

  const checkFailed = connection.lastCheck?.ok === false;
  const isConnected = connection.status !== 'disconnected' && !checkFailed;
  const checkedAt = connection.lastCheck?.at ? new Date(connection.lastCheck.at).toLocaleString() : null;
  const createdDate = connection.createdAt
    ? new Date(connection.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Active';

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={connection.accountLabel || `${connection.provider.toUpperCase()} Integration`}
    >
      <ScrollView className="max-h-[480px] py-1" showsVerticalScrollIndicator={false}>
        <View className="gap-4">
          {/* Main Info Card */}
          <View className="gap-3 rounded-2xl bg-muted p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-muted-foreground">Connection Status</Text>
              <StatusBadge
                label={connection.status === 'disconnected' ? 'DISCONNECTED' : checkFailed ? 'NEEDS ATTENTION' : 'CONNECTED'}
                variant={isConnected ? 'success' : 'danger'}
              />
            </View>

            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-muted-foreground">Provider Key</Text>
              <View className="flex-row items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1">
                <Icon as={Plug} size={12} className="text-primary" />
                <Text className="text-xs font-bold text-primary-ink uppercase">
                  {connection.provider}
                </Text>
              </View>
            </View>

            {connection.configuredKeys && connection.configuredKeys.length > 0 ? (
              <View className="flex-row items-start justify-between gap-3">
                <Text className="text-xs font-medium text-muted-foreground">Saved fields</Text>
                <Text className="text-xs font-bold text-foreground flex-1 text-end">
                  {connection.configuredKeys.join(', ')}
                </Text>
              </View>
            ) : null}

            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-muted-foreground">Created Date</Text>
              <View className="flex-row items-center gap-1">
                <Icon as={Calendar} size={12} className="text-muted-foreground" />
                <Text className="text-xs font-bold text-foreground">{createdDate}</Text>
              </View>
            </View>

            <View className="flex-row items-center justify-between border-t border-border pt-3">
              <Text className="text-xs font-medium text-muted-foreground">Security Vault</Text>
              <View className="flex-row items-center gap-1 rounded-md bg-warning-soft px-2 py-1">
                <Icon as={Lock} size={12} className="text-warning" />
                <Text className="text-2xs font-bold text-warning">
                  AES-256 Encrypted
                </Text>
              </View>
            </View>
          </View>

          {/* Last verification with the provider */}
          <View
            className={`p-3 rounded-xl border gap-1 ${
              checkFailed ? 'bg-danger-soft border-danger/20' : 'bg-card border-border/60'
            }`}
          >
            <Text className="text-xs font-bold text-foreground">
              {connection.lastCheck?.ok == null
                ? 'Not checked yet'
                : checkFailed
                ? 'Last check failed'
                : 'Last check passed'}
            </Text>
            {checkedAt ? <Text className="text-2xs text-muted-foreground">{checkedAt}</Text> : null}
            {checkFailed && connection.lastCheck?.message ? (
              <Text className="text-2xs font-medium text-danger">{connection.lastCheck.message}</Text>
            ) : null}
            {onTest ? (
              <Button variant="outline" size="sm" className="mt-1.5" disabled={isTesting} onPress={() => onTest(connection.id)}>
                <Icon as={RefreshCw} size={13} className="text-foreground me-1" />
                <Text className="text-xs font-semibold text-foreground">{isTesting ? 'Testing...' : 'Test connection'}</Text>
              </Button>
            ) : null}
          </View>

          {/* Security Assurance Banner */}
          <View className="flex-row items-center gap-2.5 rounded-xl border border-success/20 bg-success-soft p-3">
            <Icon as={ShieldCheck} size={18} className="text-success" />
            <Text className="flex-1 text-xs font-medium text-foreground">
              Credentials for this provider are encrypted before persistence. Plaintext keys are never transmitted back to clients.
            </Text>
          </View>

          {/* Action Row */}
          <View className="flex-row items-center gap-3 pt-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onPress={() => {
                onClose();
                onEdit(connection);
              }}
            >
              <Icon as={Edit3} size={14} className="text-foreground me-1" />
              <Text className="text-xs font-semibold text-foreground">Edit / Update keys</Text>
            </Button>

            <Button
              variant="destructive"
              size="sm"
              className="flex-1"
              onPress={() => {
                onClose();
                onDisconnect(connection);
              }}
            >
              <Icon as={Trash2} size={14} className="text-destructive-foreground me-1" />
              <Text className="text-xs font-semibold text-destructive-foreground">Disconnect</Text>
            </Button>
          </View>
        </View>
      </ScrollView>
    </BottomSheet>
  );
};

export default ConnectionDetailsModal;
