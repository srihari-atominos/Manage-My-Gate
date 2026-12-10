import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { Trash2, Plus } from 'lucide-react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';

const PROVIDER_OPTIONS: Record<string, string[]> = {
  cabAuto: ['Uber', 'Ola', 'Rapido', 'Namma Yatri', 'BluSmart', 'Red Taxi', 'Auto / Local Taxi'],
  delivery: ['Swiggy', 'Zomato', 'Amazon', 'Flipkart', 'Blinkit', 'Zepto', 'Instamart', 'BigBasket', 'BlueDart', 'DTDC', 'Delhivery'],
};

interface VisitorProviderConfigSheetProps {
  visible: boolean;
  passScope: 'residentPass' | 'communityPass';
  providerType: 'cabAuto' | 'delivery';
  initialProviders?: string[];
  onClose: () => void;
  onSave: (providers: string[]) => void;
}

export const VisitorProviderConfigSheet: React.FC<VisitorProviderConfigSheetProps> = ({
  visible,
  passScope,
  providerType,
  initialProviders = [],
  onClose,
  onSave,
}) => {
  const [selectedOption, setSelectedOption] = useState('');
  const [customProvider, setCustomProvider] = useState('');
  const [savedProviders, setSavedProviders] = useState<string[]>([]);

  useEffect(() => {
    if (visible) {
      setSavedProviders(Array.isArray(initialProviders) ? initialProviders : []);
      setSelectedOption('');
      setCustomProvider('');
    }
  }, [visible, initialProviders]);

  const options = [
    ...(PROVIDER_OPTIONS[providerType] || []).map((opt) => ({ label: opt, value: opt })),
    { label: 'Others', value: 'Others' },
  ];

  const isOthers = selectedOption === 'Others';
  const titleLabel = providerType === 'cabAuto' ? 'Cab / Auto' : 'Delivery';
  const scopeLabel = passScope === 'residentPass' ? 'Resident Pass' : 'Community Pass';

  const handleSaveProvider = () => {
    const valueToAdd = isOthers ? customProvider.trim() : selectedOption.trim();
    if (!valueToAdd) return;

    const exists = savedProviders.some((p) => p.toLowerCase() === valueToAdd.toLowerCase());
    const updated = exists ? savedProviders : [...savedProviders, valueToAdd];
    setSavedProviders(updated);
    setSelectedOption('');
    setCustomProvider('');
    onSave(updated);
  };

  const handleRemoveProvider = (providerToRemove: string) => {
    const updated = savedProviders.filter((p) => p !== providerToRemove);
    setSavedProviders(updated);
    onSave(updated);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={`${scopeLabel} — ${titleLabel} Providers`}
    >
      <ScrollView className="max-h-96" showsVerticalScrollIndicator={false}>
        <View className="gap-3 pb-4">
          <DropdownSelect
            label="Select Provider"
            placeholder="Select Provider..."
            options={options}
            value={selectedOption}
            onValueChange={(val) => setSelectedOption(String(val))}
          />

          {isOthers && (
            <TextInput
              label="Other Provider Name"
              placeholder="Type provider name..."
              value={customProvider}
              onChangeText={setCustomProvider}
            />
          )}

          <Button
            variant="default"
            onPress={handleSaveProvider}
            disabled={isOthers ? !customProvider.trim() : !selectedOption}
          >
            <View className="flex-row items-center gap-1.5">
              <Plus size={16} color="#FFFFFF" />
              <Text className="text-white font-semibold text-sm">Save</Text>
            </View>
          </Button>

          <View className="border-t border-border pt-3 mt-1">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-sm font-semibold text-foreground">Saved Providers</Text>
              <StatusBadge label={String(savedProviders.length)} variant="neutral" />
            </View>

            {savedProviders.length === 0 ? (
              <Text className="text-xs text-muted-foreground py-2">
                No providers configured yet. Residents can pick any provider until you add one.
              </Text>
            ) : (
              <View className="gap-2">
                {savedProviders.map((provider) => (
                  <View
                    key={provider}
                    className="flex-row items-center justify-between bg-muted rounded-xl px-3 py-2.5 border border-border"
                  >
                    <Text className="text-sm font-medium text-foreground">{provider}</Text>
                    <TouchableOpacity
                      onPress={() => handleRemoveProvider(provider)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${provider}`}
                      className="flex-row items-center gap-1 px-2 py-1 rounded-lg bg-destructive/10"
                    >
                      <Trash2 size={14} color="#DC2626" />
                      <Text className="text-xs font-semibold text-destructive">Remove</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </BottomSheet>
  );
};
