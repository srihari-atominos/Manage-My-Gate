import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ChevronRight, Home } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';
import { ChoiceChips } from '../shared/ChoiceChips';
import { WalkInDestinationChips, type SelectedWalkInDestination } from '../guard/WalkInDestinationChips';
import { AdminVillaFilterSheet } from './AdminVillaFilterSheet';
import type { AdminPassSetupData } from './AdminPassSetupStep';

const MAX_HOMES = 50;
const PLACES = [
  { value: 'VILLA', label: 'A home' },
  { value: 'COMMUNITY', label: 'Community area' },
] as const;

/** What the pass targets once these homes are chosen. */
export const homesScope = (destinations: SelectedWalkInDestination[]): AdminPassSetupData => {
  const [first] = destinations;
  if (!first) return { scope: 'VILLA', destinations: [] };
  return {
    scope: 'VILLA',
    villaId: first.villaId,
    villaName: destinations.length === 1 ? first.villaName : `${destinations.length} homes`,
    residentId: first.residentId,
    residentName: destinations.length === 1 ? first.residentName : undefined,
    destinations,
  };
};

interface Props {
  scope: AdminPassSetupData;
  onChange: (scope: AdminPassSetupData) => void;
  /** Asks "a home or a community area" first. */
  askPlace?: boolean;
  disabled?: boolean;
}

export function PassPlaceField({ scope, onChange, askPlace = false, disabled = false }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const homes = scope.destinations ?? [];
  const label =
    homes.length === 0
      ? t('pass_choose_home', 'Choose a home')
      : homes.length === 1
        ? [homes[0].villaName, homes[0].residentName].filter(Boolean).join(', ')
        : t('pass_homes_count', '{count} homes chosen', { count: homes.length });
  return (
    <>
      {askPlace ? (
        <ChoiceChips
          label="Where are they going?"
          options={PLACES}
          value={scope.scope}
          onChange={(place) => onChange(place === 'VILLA' ? homesScope([]) : { scope: 'COMMUNITY', destinations: [] })}
          testID="pass-place"
        />
      ) : null}
      {scope.scope === 'VILLA' ? (
        <View className="gap-2">
          <Text className="text-sm font-semibold leading-6 text-foreground">
            Which home?
            <Text skipTranslate className="text-sm font-semibold leading-6 text-danger"> *</Text>
          </Text>
          <Pressable
            onPress={() => setOpen(true)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`${t('pass_which_home', 'Which home?')} ${label}`}
            testID="pass-home"
            className="min-h-16 flex-row items-center gap-3 rounded-2xl border border-input bg-card px-4 py-2 active:bg-muted"
          >
            <Icon as={Home} size={22} className="text-muted-foreground" />
            <Text skipTranslate numberOfLines={2} className={cn('min-w-0 flex-1 text-base font-semibold', homes.length ? 'text-foreground' : 'text-muted-foreground')}>
              {label}
            </Text>
            <Icon as={ChevronRight} size={20} className="text-muted-foreground" />
          </Pressable>
          {homes.length > 1 ? (
            <WalkInDestinationChips
              destinations={homes}
              maxDestinations={MAX_HOMES}
              onRemove={(key) => onChange(homesScope(homes.filter((home) => home.key !== key)))}
            />
          ) : null}
        </View>
      ) : null}
      <AdminVillaFilterSheet
        visible={open}
        mode="multi"
        maxSelections={MAX_HOMES}
        title={t('pass_choose_home', 'Choose a home')}
        selectedDestinations={homes}
        onClose={() => setOpen(false)}
        onSelectVilla={() => {}}
        onConfirmMulti={(destinations) => {
          onChange(homesScope(destinations));
          setOpen(false);
        }}
      />
    </>
  );
}
