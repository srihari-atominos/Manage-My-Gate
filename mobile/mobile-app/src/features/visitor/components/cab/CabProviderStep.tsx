import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, ScrollView } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { MOCK_CAB_PROVIDERS } from '../../mocks/visitorMocks';
import { Car, Check } from 'lucide-react-native';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface CabProviderStepProps {
  selectedProvider: string;
  onSelectProvider: (providerId: string) => void;
  customProviderName?: string;
  onCustomProviderChange?: (name: string) => void;
}

export const CabProviderStep: React.FC<CabProviderStepProps> = ({
  selectedProvider,
  onSelectProvider,
  customProviderName,
  onCustomProviderChange,
}) => {
  const formContentStyle = useFormContentStyle();
  const { user } = useAuth();
  const configuredProviders: string[] = (user as any)?.visitorConfig?.residentPass?.cabAuto?.providers || [];
  const providersList = React.useMemo(() => {
    if (!Array.isArray(configuredProviders) || configuredProviders.length === 0) {
      return MOCK_CAB_PROVIDERS;
    }
    return configuredProviders.map((name) => {
      const match = MOCK_CAB_PROVIDERS.find(
        (m) => m.label.toLowerCase() === name.toLowerCase() || m.id.toLowerCase() === name.toLowerCase()
      );
      return match || { id: name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), label: name, icon: 'Car' };
    });
  }, [configuredProviders]);
  return (
    <KeyboardAwareScrollView {...screenScrollProps} className="flex-1 bg-background" contentContainerClassName="p-4 gap-4" contentContainerStyle={formContentStyle}>
      <View className="gap-1">
        <Text variant="large" className="font-bold text-foreground">
          Select Cab / Auto Provider
        </Text>
        <Text variant="muted" className="text-xs">
          Choose the taxi service or delivery provider entering the gate.
        </Text>
      </View>

      <View className="flex-row flex-wrap gap-3">
        {providersList.map((provider) => {
          const isSelected = selectedProvider === provider.id;
          return (
            <PressableScale
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              key={provider.id}
              onPress={() => onSelectProvider(provider.id)}
              className={`w-[47%] p-4 rounded-2xl border items-center justify-center gap-2 ${
                isSelected
                  ? 'bg-primary/10 border-primary'
                  : 'bg-card border-border'
              }`}
            >
              <View className="w-12 h-12 rounded-full bg-primary/10 items-center justify-center">
                <Icon as={Car} size={24} className="text-primary" />
              </View>
              <Text
                className={`text-sm font-bold text-center ${
                  isSelected ? 'text-primary-ink' : 'text-foreground'
                }`}
              >
                {provider.label}
              </Text>
              {isSelected ? (
                <View className="w-5 h-5 rounded-full bg-primary items-center justify-center">
                  <Icon as={Check} size={12} className="text-primary-foreground" />
                </View>
              ) : null}
            </PressableScale>
          );
        })}
      </View>

      {selectedProvider === 'other' && (
        <View className="gap-2 bg-card border border-primary/40 rounded-2xl p-4 mt-1">
          <Text className="text-xs font-bold text-primary-ink">Specify Cab / Taxi Brand Name</Text>
          <Input
            placeholder="e.g. BluSmart, Meru Cabs, Local City Taxi"
            value={customProviderName || ''}
            onChangeText={(txt) => onCustomProviderChange && onCustomProviderChange(txt)}
            autoFocus
          />
          <Text variant="muted" className="text-xs">
            This name will be displayed to security guards at the barrier gate console.
          </Text>
        </View>
      )}
    </KeyboardAwareScrollView>
  );
};

