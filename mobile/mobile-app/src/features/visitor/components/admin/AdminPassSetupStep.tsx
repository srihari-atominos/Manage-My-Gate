import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { AdminVillaFilterSheet } from './AdminVillaFilterSheet';
import { WalkInDestinationChips, type SelectedWalkInDestination } from '../guard/WalkInDestinationChips';
import { Building2, Home, CheckCircle2, ChevronRight, ShieldCheck } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

export interface AdminPassSetupData {
  scope: 'COMMUNITY' | 'VILLA';
  villaId?: string;
  villaName?: string;
  residentId?: string;
  residentName?: string;
  destinations?: SelectedWalkInDestination[];
}

interface AdminPassSetupStepProps {
  data: AdminPassSetupData;
  onChange: (data: AdminPassSetupData) => void;
}

export const AdminPassSetupStep: React.FC<AdminPassSetupStepProps> = ({
  data,
  onChange,
}) => {
  const { t } = useTranslation();
  const [villaSheetOpen, setVillaSheetOpen] = useState(false);

  const handleSelectScope = (scope: 'COMMUNITY' | 'VILLA') => {
    if (scope === 'COMMUNITY') {
      onChange({
        scope: 'COMMUNITY',
        villaId: undefined,
        villaName: undefined,
        residentId: undefined,
        residentName: undefined,
      });
    } else {
      onChange({
        ...data,
        scope: 'VILLA',
      });
    }
  };

  const handleDestinationsConfirmed = (destinations: SelectedWalkInDestination[]) => {
    if (destinations.length === 0) {
      onChange({ scope: 'COMMUNITY', destinations: [] });
      return;
    }
    const first = destinations[0];
    onChange({
      scope: 'VILLA',
      villaId: first.villaId,
      villaName: destinations.length === 1 ? first.villaName : `${destinations.length} villas selected`,
      residentId: first.residentId,
      residentName: destinations.length === 1 ? first.residentName : `${destinations.length} recipients selected`,
      destinations,
    });
  };

  const scopeTileClass = (selected: boolean) =>
    `rounded-2xl border bg-card p-4 gap-3 shadow-xs active:opacity-80 ${
      selected ? 'border-primary' : 'border-border'
    }`;

  return (
    <View className="w-full max-w-[520px] native:tablet:max-w-full self-center gap-4">
      {/* Header Info Banner */}
      <View className="flex-row items-center gap-3 rounded-xl border border-primary/20 bg-primary/10 p-4">
        <Icon as={ShieldCheck} size={22} className="shrink-0 text-primary" />
        <View className="flex-1 min-w-0">
          <Text className="text-sm font-bold text-foreground">Admin Pass Setup</Text>
          <Text className="mt-0.5 text-xs font-medium leading-snug text-muted-foreground">
            {t('choose_whether_this_pass_is_for_estate_common', 'Choose whether this pass is for community common areas or a specific resident villa.')}
          </Text>
        </View>
      </View>

      {/* Option 1: Community / Common Area Pass */}
      <TouchableOpacity
        onPress={() => handleSelectScope('COMMUNITY')}
        activeOpacity={0.85}
        accessibilityRole="radio"
        accessibilityState={{ selected: data.scope === 'COMMUNITY' }}
        className={scopeTileClass(data.scope === 'COMMUNITY')}
      >
        {data.scope === 'COMMUNITY' && (
          <View pointerEvents="none" className="absolute inset-0 rounded-2xl bg-primary/5" />
        )}
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1 min-w-0 flex-row items-center gap-3">
            <View
              className={`h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                data.scope === 'COMMUNITY' ? 'bg-primary' : 'bg-muted'
              }`}
            >
              <Icon as={Building2}
                size={20}
                className={data.scope === 'COMMUNITY' ? 'text-primary-foreground' : 'text-muted-foreground'}
              />
            </View>
            <View className="flex-1 min-w-0">
              <Text className="text-base font-semibold text-foreground" numberOfLines={2}>
                Community / Event Pass
              </Text>
              <Text className="text-xs font-medium text-muted-foreground" numberOfLines={2}>
                {t('common_areas_estate_premises', 'Common Areas & Community Premises')}
              </Text>
            </View>
          </View>
          {data.scope === 'COMMUNITY' && (
            <Icon as={CheckCircle2} size={22} className="shrink-0 text-primary" />
          )}
        </View>
        <Text className="text-xs font-medium leading-snug text-muted-foreground">
          {t('valid_for_clubhouse_gatherings_society_events', 'Valid for Clubhouse gatherings, Society Events, Community Landscaping, and Common Contractors.')}
        </Text>
      </TouchableOpacity>

      {/* Option 2: Specific Villa Unit Pass */}
      <TouchableOpacity
        onPress={() => handleSelectScope('VILLA')}
        activeOpacity={0.85}
        accessibilityRole="radio"
        accessibilityState={{ selected: data.scope === 'VILLA' }}
        className={scopeTileClass(data.scope === 'VILLA')}
      >
        {data.scope === 'VILLA' && (
          <View pointerEvents="none" className="absolute inset-0 rounded-2xl bg-primary/5" />
        )}
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1 min-w-0 flex-row items-center gap-3">
            <View
              className={`h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                data.scope === 'VILLA' ? 'bg-primary' : 'bg-muted'
              }`}
            >
              <Icon as={Home}
                size={20}
                className={data.scope === 'VILLA' ? 'text-primary-foreground' : 'text-muted-foreground'}
              />
            </View>
            <View className="flex-1 min-w-0">
              <Text className="text-base font-semibold text-foreground" numberOfLines={2}>
                Specific Villa Unit
              </Text>
              <Text className="text-xs font-medium text-muted-foreground" numberOfLines={2}>
                Generate on behalf of a resident
              </Text>
            </View>
          </View>
          {data.scope === 'VILLA' && (
            <Icon as={CheckCircle2} size={22} className="shrink-0 text-primary" />
          )}
        </View>

        {/* Villa & Host Picker inside Option 2 */}
        {data.scope === 'VILLA' && (
          <View className="gap-2 border-t border-border pt-3">
            <Text className="text-xs font-semibold text-foreground">
              Target Destination & Host Resident:
            </Text>
            <Button
              variant="outline"
              size="default"
              onPress={() => setVillaSheetOpen(true)}
              className="h-auto min-h-[4rem] flex-row items-center justify-between px-4 py-3"
            >
              <View className="flex-1 min-w-0 flex-row items-center gap-3">
                <Icon as={Home} size={18} className="shrink-0 text-primary" />
                <View className="flex-1 min-w-0 justify-center">
                  <Text className="text-sm font-semibold text-foreground" numberOfLines={2} ellipsizeMode="tail">
                    {data.villaName || 'Select Destination Unit & Host *'}
                  </Text>
                  {data.residentName && (
                    <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={2} ellipsizeMode="tail">
                      Host: {data.residentName}
                    </Text>
                  )}
                </View>
              </View>
              <Icon as={ChevronRight} size={18} className="ms-2 shrink-0 text-muted-foreground" />
            </Button>

            {Array.isArray(data.destinations) && data.destinations.length > 0 && (
              <WalkInDestinationChips
                destinations={data.destinations}
                maxDestinations={50}
                onRemove={(key) => {
                  const next = (data.destinations || []).filter((d) => d.key !== key);
                  handleDestinationsConfirmed(next);
                }}
              />
            )}
          </View>
        )}
      </TouchableOpacity>

      {/* Villa & Resident Multi-Selection Sheet */}
      <AdminVillaFilterSheet
        visible={villaSheetOpen}
        mode="multi"
        maxSelections={50}
        title={t('select_multiple_residents', 'Select Villas & Residents')}
        selectedDestinations={data.destinations || []}
        onClose={() => setVillaSheetOpen(false)}
        onSelectVilla={() => {}}
        onConfirmMulti={handleDestinationsConfirmed}
      />
    </View>
  );
};

export default AdminPassSetupStep;
