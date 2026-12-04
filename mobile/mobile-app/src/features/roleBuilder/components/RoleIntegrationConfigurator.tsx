import React from 'react';
import { View, TouchableOpacity, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '../../../../components/ui/button';
import { Icon } from '../../../../components/ui/icon';
import { Plug } from 'lucide-react-native';
import {
  useRoleIntegrationConfigurator,
  PROVIDERS,
  ProviderItem,
  IntegrationConnection,
} from '../hooks/useRoleIntegrationConfigurator';
import { AppLoader } from '@/components/ui/AppLoader';

interface RoleIntegrationConfiguratorProps {
  isOpen: boolean;
  onClose: () => void;
  mappings: Record<string, string>;
  onApply: (mappings: Record<string, string>) => void;
}

export const RoleIntegrationConfigurator: React.FC<RoleIntegrationConfiguratorProps> = ({
  isOpen,
  onClose,
  mappings,
  onApply,
}) => {
  const {
    isLoading,
    selectedProvider,
    setSelectedProvider,
    tempMappings,
    filteredConnections,
    handleSelectConnection,
    handleApply,
  } = useRoleIntegrationConfigurator(isOpen, mappings, onApply, onClose);

  if (!isOpen) return null;

  return (
    <View className="mt-3 gap-3 border-t border-border/60 pt-3">
      {/* Title Header */}
      <View className="flex-row items-center gap-2.5">
        <View className="h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
          <Icon as={Plug} size={16} className="text-primary" />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-xs font-bold text-foreground">
            Integration Hub Connections
          </Text>
          <Text className="text-2xs text-muted-foreground">
            Bind active provider credentials to this role
          </Text>
        </View>
      </View>

      {/* Horizontal Provider Carousel */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="py-0.5">
        <View className="flex-row items-center gap-2">
          {PROVIDERS.map((provider: ProviderItem) => {
            const isSelected = selectedProvider === provider.id;
            const isMapped = !!tempMappings[provider.id];

            return (
              <TouchableOpacity
                key={provider.id}
                onPress={() => setSelectedProvider(provider.id)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                hitSlop={{ top: 4, bottom: 4 }}
                className={`min-h-[36px] flex-row items-center gap-1.5 rounded-full border px-3.5 ${
                  isSelected
                    ? 'border-primary bg-primary'
                    : 'border-border bg-card'
                }`}
              >
                <Text className="text-xs">{provider.icon}</Text>
                <Text
                  className={`text-xs font-semibold ${
                    isSelected ? 'text-primary-foreground' : 'text-muted-foreground'
                  }`}
                >
                  {provider.name}
                </Text>
                {isMapped && (
                  <View
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? 'bg-background' : 'bg-success'
                    }`}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Connections List for Selected Provider */}
      <View className="overflow-hidden rounded-xl bg-muted">
        {isLoading ? (
          <View className="items-center justify-center py-4">
            <AppLoader variant="inline" />
            <Text className="mt-1 text-2xs text-muted-foreground">Loading connections...</Text>
          </View>
        ) : (
          <View>
            {/* None / Disconnect Option */}
            <TouchableOpacity
              onPress={() => handleSelectConnection(null)}
              activeOpacity={0.7}
              accessibilityRole="radio"
              accessibilityState={{ selected: !tempMappings[selectedProvider] }}
              className="min-h-touch flex-row items-center justify-between gap-2 px-3 py-2.5"
            >
              <Text className="min-w-0 flex-1 text-xs font-semibold italic text-muted-foreground">
                (None / Disconnect Provider)
              </Text>
              <View
                className={`h-5 w-5 items-center justify-center rounded-full border-[1.5px] ${
                  !tempMappings[selectedProvider]
                    ? 'border-primary bg-primary'
                    : 'border-input bg-card'
                }`}
              >
                {!tempMappings[selectedProvider] && (
                  <View className="h-2 w-2 rounded-full bg-primary-foreground" />
                )}
              </View>
            </TouchableOpacity>

            {/* Configured Connections List */}
            {filteredConnections.length === 0 ? (
              <View className="items-center border-t border-border/60 px-3 py-3">
                <Text className="text-center text-2xs text-muted-foreground">
                  No active {selectedProvider.toUpperCase()} connections in Integration Hub.
                </Text>
              </View>
            ) : (
              filteredConnections.map((conn: IntegrationConnection) => {
                const isChecked = tempMappings[selectedProvider] === conn.id;

                return (
                  <TouchableOpacity
                    key={conn.id}
                    onPress={() => handleSelectConnection(conn.id)}
                    activeOpacity={0.7}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isChecked }}
                    className="min-h-touch flex-row items-center justify-between gap-2 border-t border-border/60 px-3 py-2.5"
                  >
                    <View className="min-w-0 flex-1">
                      <Text className="text-xs font-bold text-foreground">
                        {conn.accountLabel}
                      </Text>
                      <Text className="text-2xs font-medium text-success">
                        Connected & Active
                      </Text>
                    </View>

                    <View
                      className={`h-5 w-5 items-center justify-center rounded-full border-[1.5px] ${
                        isChecked ? 'border-primary bg-primary' : 'border-input bg-card'
                      }`}
                    >
                      {isChecked && <View className="h-2 w-2 rounded-full bg-primary-foreground" />}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        )}
      </View>

      {/* Action Bar */}
      <View className="flex-row items-center justify-end gap-2">
        <Button variant="outline" size="sm" onPress={onClose}>
          Cancel
        </Button>
        <Button variant="default" size="sm" onPress={handleApply}>
          Apply
        </Button>
      </View>
    </View>
  );
};

export default RoleIntegrationConfigurator;
