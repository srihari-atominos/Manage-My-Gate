import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect, DropdownOption } from '@/components/forms/DropdownSelect';
import { Icon } from '@/components/ui/icon';
import { Calculator } from 'lucide-react-native';

const METHOD_OPTIONS: DropdownOption[] = [
  { label: 'Fixed Flat Rate per Unit (₹)', value: 'FLAT_RATE' },
  { label: 'Rate per Sq. Ft. (₹ / sq.ft.)', value: 'PER_SQ_FT' },
  { label: 'Tiered Rate by BHK Floorplan', value: 'TIERED_BHK' },
];

const TIERED_FIELDS = [
  { key: 'studio', label: 'Studio' },
  { key: 'bhk1', label: '1 BHK' },
  { key: 'bhk2', label: '2 BHK' },
  { key: 'bhk3', label: '3 BHK' },
  { key: 'bhk4', label: '4 BHK' },
  { key: 'penthouse', label: 'Penthouse' },
  { key: 'duplex', label: 'Duplex' },
];

interface TieredRatesMap {
  studio: string;
  bhk1: string;
  bhk2: string;
  bhk3: string;
  bhk4: string;
  penthouse: string;
  duplex: string;
}

const sanitizeNumericInput = (text: string): string => {
  let cleaned = text.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length > 2) {
    cleaned = parts[0] + '.' + parts.slice(1).join('');
  }
  return cleaned;
};

interface AssessmentCalculationStepProps {
  calcMethod: string;
  onChangeCalcMethod: (val: string) => void;
  flatAmount: string;
  onChangeFlatAmount: (val: string) => void;
  ratePerSqFt: string;
  onChangeRatePerSqFt: (val: string) => void;
  tieredRates: TieredRatesMap;
  onChangeTieredRate: (key: keyof TieredRatesMap, val: string) => void;
}

export const AssessmentCalculationStep: React.FC<AssessmentCalculationStepProps> = ({
  calcMethod,
  onChangeCalcMethod,
  flatAmount,
  onChangeFlatAmount,
  ratePerSqFt,
  onChangeRatePerSqFt,
  tieredRates,
  onChangeTieredRate,
}) => {
  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-3 rounded-2xl bg-info-soft p-3">
        <Icon as={Calculator} size={16} className="shrink-0 text-info" />
        <Text className="text-xs text-foreground font-medium flex-1">
          Select how fee amounts will be calculated for each villa or resident unit.
        </Text>
      </View>

      {/* Calculation Method Dropdown */}
      <DropdownSelect
        label="Calculation Method *"
        options={METHOD_OPTIONS}
        value={calcMethod}
        onValueChange={onChangeCalcMethod}
        placeholder="Select Calculation Formula"
      />

      {/* ── FLAT RATE ─────────────────────────────────────────────────── */}
      {calcMethod === 'FLAT_RATE' && (
        <View className="gap-2 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground mb-1">
            Fixed Flat Fee Configuration
          </Text>
          <TextInput
            label="Flat Maintenance Fee per Villa (₹) *"
            placeholder="e.g. 2500"
            keyboardType="decimal-pad"
            value={flatAmount}
            onChangeText={(text) => onChangeFlatAmount(sanitizeNumericInput(text))}
          />
          <Text className="mt-1 text-2xs font-medium text-muted-foreground">
            Every targeted villa or resident unit will be charged this exact amount.
          </Text>
        </View>
      )}

      {/* ── PER SQ FT ─────────────────────────────────────────────────── */}
      {calcMethod === 'PER_SQ_FT' && (
        <View className="gap-2 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground mb-1">
            Area Multiplier Configuration
          </Text>
          <TextInput
            label="Rate per Square Foot (₹ / sq.ft.) *"
            placeholder="e.g. 3.50"
            keyboardType="decimal-pad"
            value={ratePerSqFt}
            onChangeText={(text) => onChangeRatePerSqFt(sanitizeNumericInput(text))}
          />
          <Text className="mt-1 text-2xs font-medium text-muted-foreground">
            Calculated as Rate (₹/sqft) × Villa Unit Super Built-up Area (sq.ft).
          </Text>
        </View>
      )}

      {/* ── TIERED BHK MATRIX GRID ───────────────────────────────────── */}
      {calcMethod === 'TIERED_BHK' && (
        <View className="gap-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
            Floorplan Tiered BHK Rates (₹)
          </Text>
          <Text className="text-xs font-medium text-muted-foreground">
            Set custom flat fee amounts based on the building layout type. Words and letters are automatically stripped.
          </Text>

          <View className="mt-1 flex-row flex-wrap justify-between gap-y-3">
            {TIERED_FIELDS.map((item) => {
              const fieldKey = item.key as keyof TieredRatesMap;
              return (
                <View key={item.key} className="w-[48%]">
                  <Text className="mb-2 text-xs font-semibold text-foreground">{item.label}</Text>
                  <TextInput
                    accessibilityLabel={"₹ 0"}
                    placeholder="₹ 0"
                    keyboardType="decimal-pad"
                    value={tieredRates[fieldKey]}
                    onChangeText={(text) => onChangeTieredRate(fieldKey, sanitizeNumericInput(text))}
                  />
                </View>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
};

export default AssessmentCalculationStep;
