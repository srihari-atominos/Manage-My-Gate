import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, ScrollView } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { MOCK_SERVICE_TYPES } from '../../mocks/visitorMocks';
import { Wrench, Check } from 'lucide-react-native';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface ServiceTypeStepProps {
  selectedService: string;
  onSelectService: (serviceId: string) => void;
}

export const ServiceTypeStep: React.FC<ServiceTypeStepProps> = ({
  selectedService,
  onSelectService,
}) => {
  const formContentStyle = useFormContentStyle();
  return (
    <ScrollView {...screenScrollProps} className="flex-1 bg-background" contentContainerClassName="p-4 gap-4" contentContainerStyle={formContentStyle}>
      <View className="gap-1">
        <Text variant="large" className="font-bold text-foreground">
          Select Service Category
        </Text>
        <Text variant="muted" className="text-xs">
          Categorize the staff role for community security tracking.
        </Text>
      </View>

      <View className="flex-row flex-wrap gap-3">
        {MOCK_SERVICE_TYPES.map((service) => {
          const isSelected = selectedService === service.id;
          return (
            <PressableScale
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              key={service.id}
              onPress={() => onSelectService(service.id)}
              className={`w-[47%] p-4 rounded-2xl border items-center justify-center gap-2 ${
                isSelected
                  ? 'bg-primary/10 border-primary'
                  : 'bg-card border-border'
              }`}
            >
              <View className="w-12 h-12 rounded-full bg-primary/10 items-center justify-center">
                <Icon as={Wrench} size={24} className="text-primary" />
              </View>
              <Text
                className={`text-xs font-bold text-center ${
                  isSelected ? 'text-primary-ink' : 'text-foreground'
                }`}
              >
                {service.label}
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
    </ScrollView>
  );
};
