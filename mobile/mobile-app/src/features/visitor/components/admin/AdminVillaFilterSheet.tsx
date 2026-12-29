import { Icon } from '@/components/ui/icon';
import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { Checkbox } from '@/components/forms/Checkbox';
import { Building2, Check, User, ChevronRight } from 'lucide-react-native';

import {
  useVillaResidentOptions,
  VillaOption,
  VillaResidentOption,
} from '../../../villa/hooks/useVillaResidentOptions';
import type { SelectedWalkInDestination } from '../guard/WalkInDestinationChips';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { useTranslation } from '@/src/utils/i18n';
import { maskPhone } from '@/src/utils/maskPhone';

export type { VillaOption, VillaResidentOption, SelectedWalkInDestination };

export interface AdminVillaFilterSheetProps {
  visible: boolean;
  mode?: 'single' | 'multi';
  maxSelections?: number;
  allowEmptyConfirm?: boolean;
  title?: string;
  selectedVillaId?: string;
  selectedResidentId?: string;
  selectedDestinations?: SelectedWalkInDestination[];
  /** Flats to choose from. Left out, the sheet loads its own. */
  options?: VillaOption[];
  onClose: () => void;
  onSelectVilla: (
    villaId: string | undefined,
    villaName?: string,
    residentId?: string,
    residentName?: string
  ) => void;
  onConfirmMulti?: (destinations: SelectedWalkInDestination[]) => void;
}

const NONE: SelectedWalkInDestination[] = [];

export const AdminVillaFilterSheet: React.FC<AdminVillaFilterSheetProps> = ({
  visible,
  mode = 'single',
  maxSelections = 10,
  allowEmptyConfirm = false,
  title,
  selectedVillaId,
  selectedResidentId,
  selectedDestinations = NONE,
  options,
  onClose,
  onSelectVilla,
  onConfirmMulti,
}) => {
  const { t } = useTranslation();
  const isMulti = mode === 'multi';
  const isGuard = useUiPersona() === 'guard';
  const [search, setSearch] = useState('');
  const [expandedVillaId, setExpandedVillaId] = useState<string | null>(null);
  const [draftDestinations, setDraftDestinations] = useState<SelectedWalkInDestination[]>([]);

  useEffect(() => {
    if (visible && isMulti) {
      setDraftDestinations(selectedDestinations);
    }
  }, [visible, isMulti, selectedDestinations]);

  const { options: loadedOptions } = useVillaResidentOptions(visible && !options);
  const villaOptions = options ?? loadedOptions;

  const filteredVillas = villaOptions.filter((v) =>
    v.name.toLowerCase().includes(search.toLowerCase()) ||
    v.residents.some((r) => r.name.toLowerCase().includes(search.toLowerCase()))
  );

  const isLimitReached = isMulti && draftDestinations.length >= maxSelections;

  const findDraftsForVilla = (villaId: string) =>
    draftDestinations.filter((d) => d.villaId === villaId);

  const toggleVillaDefault = (villa: VillaOption) => {
    const existingForVilla = findDraftsForVilla(villa.id);
    if (existingForVilla.length > 0) {
      setDraftDestinations((prev) => prev.filter((d) => d.villaId !== villa.id));
      return;
    }
    if (draftDestinations.length >= maxSelections) return;
    setDraftDestinations((prev) => [
      ...prev,
      {
        key: `villa:${villa.id}`,
        villaId: villa.id,
        villaName: villa.name,
        residentId: undefined,
        residentName: undefined,
      },
    ]);
  };

  const toggleSpecificResident = (villa: VillaOption, resident: VillaResidentOption) => {
    const exactMatch = draftDestinations.find(
      (d) => d.villaId === villa.id && d.residentId === resident.id
    );
    if (exactMatch) {
      setDraftDestinations((prev) =>
        prev.filter((d) => !(d.villaId === villa.id && d.residentId === resident.id))
      );
      return;
    }
    // Allow selecting MULTIPLE specific residents inside the same villa.
    // Remove only a villa-wide default placeholder for this villa so explicit residents stay clean.
    const withoutVillaDefault = draftDestinations.filter(
      (d) => !(d.villaId === villa.id && !d.residentId)
    );
    if (withoutVillaDefault.length >= maxSelections) return;
    setDraftDestinations([
      ...withoutVillaDefault,
      {
        key: `villa:${villa.id}:${resident.id}`,
        villaId: villa.id,
        villaName: villa.name,
        residentId: resident.id,
        residentName: resident.name,
      },
    ]);
  };

  const handleSelectAllFiltered = () => {
    const additions: SelectedWalkInDestination[] = [];
    const existingKeys = new Set(draftDestinations.map((d) => `${d.villaId}:${d.residentId || ''}`));
    for (const villa of filteredVillas) {
      if (draftDestinations.length + additions.length >= maxSelections) break;
      const alreadyHasAny = draftDestinations.some((d) => d.villaId === villa.id);
      if (alreadyHasAny) continue;
      if (!existingKeys.has(`${villa.id}:`)) {
        additions.push({
          key: `villa:${villa.id}`,
          villaId: villa.id,
          villaName: villa.name,
          residentId: undefined,
          residentName: undefined,
        });
      }
    }
    if (additions.length > 0) {
      setDraftDestinations((prev) => [...prev, ...additions]);
    }
  };

  const handleClearAll = () => {
    setDraftDestinations([]);
  };

  const handleConfirmMulti = () => {
    onConfirmMulti?.(draftDestinations);
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      snapPoints={['80%']}
      scrollable={false}
      title={title || (isMulti ? 'Select Villas & Residents' : 'Select Villa & Resident Host')}
    >
      <View style={{ flex: 1, minHeight: 0 }} className="gap-3 pb-4">
        {/* Search */}
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search villa number or resident name..."
          variant="bordered"
        />

        {isMulti && (
          <View className="flex-row items-center justify-between px-1">
            <View className="flex-row items-center gap-3">
              <TouchableOpacity
                onPress={handleSelectAllFiltered}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Select all visible villas"
              >
                <Text className="text-2xs font-bold text-primary-ink">{t('select_all', 'Select All')}</Text>
              </TouchableOpacity>
              {draftDestinations.length > 0 && (
                <TouchableOpacity
                  onPress={handleClearAll}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Clear all selections"
                >
                  <Text className="text-2xs font-bold text-muted-foreground">{t('clear', 'Clear')}</Text>
                </TouchableOpacity>
              )}
            </View>
            <Text className={`text-2xs font-bold ${isLimitReached ? 'text-warning' : 'text-primary-ink'}`}>
              {t('gate_n_of_m_selected', '{count} / {max} selected', { count: draftDestinations.length, max: maxSelections })}
            </Text>
          </View>
        )}

        {/* Options */}
        <ScrollView keyboardShouldPersistTaps={isGuard ? 'handled' : 'never'} className="max-h-[55vh]" contentContainerClassName="gap-3 pb-2" showsVerticalScrollIndicator={false}>
          {!isMulti && (
            <TouchableOpacity
              onPress={() => {
                onSelectVilla(undefined, 'All Villas', undefined, undefined);
                onClose();
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected: !selectedVillaId }}
              className={`min-h-[3.25rem] flex-row items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                !selectedVillaId ? 'border-primary bg-primary/10' : 'border-border bg-card'
              }`}
            >
              <View className="flex-1 min-w-0 flex-row items-center gap-3">
                <Icon as={Building2} size={18} className={!selectedVillaId ? 'text-primary' : 'text-muted-foreground'} />
                <Text
                  className={`flex-1 text-sm font-semibold ${!selectedVillaId ? 'text-primary-ink' : 'text-foreground'}`}
                  numberOfLines={2}
                >
                  All Villas & Common Areas
                </Text>
              </View>
              {!selectedVillaId && <Icon as={Check} size={18} className="text-primary" />}
            </TouchableOpacity>
          )}

          {filteredVillas.map((villa) => {
            const draftsForVilla = isMulti ? findDraftsForVilla(villa.id) : [];
            const isVillaSelected = isMulti ? draftsForVilla.length > 0 : selectedVillaId === villa.id;
            const isDisabledByCap = isMulti && !isVillaSelected && isLimitReached;
            const isExpanded = expandedVillaId === villa.id || search.trim().length > 0;

            return (
              <View
                key={villa.id}
                className={`overflow-hidden rounded-2xl border bg-card ${
                  isVillaSelected ? 'border-primary' : 'border-border'
                } ${isDisabledByCap ? 'opacity-50' : ''}`}
              >
                {/* Villa Header Row */}
                <TouchableOpacity
                  onPress={() => {
                    if (isMulti) {
                      toggleVillaDefault(villa);
                      return;
                    }
                    const primaryRes = villa.residents[0] || {
                      id: villa.primaryResidentId || villa.id,
                      name: villa.primaryResidentName || 'Primary Resident',
                    };
                    onSelectVilla(villa.id, villa.name, primaryRes.id, `${primaryRes.name} (${villa.name})`);
                    onClose();
                  }}
                  disabled={isDisabledByCap}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isVillaSelected, disabled: isDisabledByCap }}
                  className={`min-h-[3.5rem] flex-row items-center justify-between gap-3 px-4 py-3 ${
                    isVillaSelected ? 'bg-primary/5' : ''
                  }`}
                >
                  <View className="flex-1 min-w-0 flex-row items-center gap-3">
                    {isMulti && (
                      <Checkbox
                        checked={isVillaSelected}
                        disabled={isDisabledByCap}
                        onCheckedChange={() => toggleVillaDefault(villa)}
                      />
                    )}
                    <View className="flex-1 min-w-0">
                      <Text className="text-sm font-bold text-foreground" numberOfLines={1}>{villa.name}</Text>
                      {isMulti && draftsForVilla.some((d) => Boolean(d.residentName)) ? (
                        <Text className="mt-0.5 text-2xs font-semibold text-primary-ink" numberOfLines={1}>
                          {t('gate_specific_host', 'Specific host: {name}', { name: draftsForVilla.filter((d) => d.residentName).map((d) => d.residentName).join(', ') })}
                        </Text>
                      ) : villa.residents.length > 0 ? (
                        <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                          {villa.residents.length === 1
                            ? t('gate_one_occupant', '1 Resident occupant tied to unit')
                            : t('gate_many_occupants', '{count} Resident occupants tied to unit', { count: villa.residents.length })}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <View className="flex-row items-center gap-2">
                    {!isMulti && isVillaSelected && <Icon as={Check} size={18} className="text-primary" />}
                    {villa.residents.length > 0 ? (
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation();
                          setExpandedVillaId(expandedVillaId === villa.id ? null : villa.id);
                        }}
                        activeOpacity={0.7}
                        hitSlop={6}
                        className="h-9 w-9 items-center justify-center rounded-lg bg-muted"
                        accessibilityRole="button"
                        accessibilityLabel="Toggle resident hosts"
                        accessibilityState={{ expanded: isExpanded }}
                      >
                        <Icon as={ChevronRight}
                          size={18}
                          className={`text-muted-foreground ${isExpanded ? 'rotate-90' : ''}`}
                        />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </TouchableOpacity>

                {/* Residents Sub-List */}
                {isExpanded && villa.residents.length > 0 && (
                  <View className="gap-2 border-t border-border bg-muted p-3">
                    <Text className="px-2 pt-0.5 text-micro font-bold uppercase tracking-widest text-muted-foreground">
                      {isMulti ? 'Override Host (Optional):' : 'Select Specific Resident Host:'}
                    </Text>
                    {villa.residents.map((resident) => {
                      const isResSelected = isMulti
                        ? draftsForVilla.some((d) => d.residentId === resident.id)
                        : selectedResidentId === resident.id;
                      const isResDisabledByCap = isMulti && !isResSelected && isLimitReached && !draftsForVilla.some((d) => !d.residentId);
                      return (
                        <TouchableOpacity
                          key={resident.id}
                          onPress={() => {
                            if (isMulti) {
                              toggleSpecificResident(villa, resident);
                              return;
                            }
                            onSelectVilla(
                              villa.id,
                              villa.name,
                              resident.id,
                              `${resident.name} (${villa.name})`
                            );
                            onClose();
                          }}
                          disabled={isResDisabledByCap}
                          activeOpacity={0.8}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isResSelected, disabled: isResDisabledByCap }}
                          className={`min-h-[3rem] flex-row items-center justify-between gap-2 rounded-xl px-3 py-2 ${
                            isResSelected ? 'bg-primary/10' : 'bg-card'
                          } ${isResDisabledByCap ? 'opacity-50' : ''}`}
                        >
                          <View className="flex-1 min-w-0 flex-row items-center gap-3">
                            <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                              <Icon as={User} size={16} className="text-primary" />
                            </View>
                            <View className="flex-1 min-w-0">
                              <Text
                                className={`text-xs font-semibold ${isResSelected ? 'text-primary-ink' : 'text-foreground'}`}
                                numberOfLines={1}
                              >
                                {resident.name}
                              </Text>
                              <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={2}>
                                {resident.type} {resident.phone ? `• ${isGuard ? maskPhone(resident.phone) : resident.phone}` : ''}
                              </Text>
                            </View>
                          </View>
                          {isResSelected ? (
                            <Icon as={Check} size={16} className="text-primary" />
                          ) : (
                            <Text className="text-2xs font-bold text-primary-ink">Select Host</Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>

        {isMulti ? (
          <View className="flex-row gap-3">
            <Button variant="outline" className="flex-1" onPress={onClose}>
              <Text className="text-sm font-semibold text-foreground">Cancel</Text>
            </Button>
            <Button
              variant="default"
              className="flex-1"
              onPress={handleConfirmMulti}
              disabled={!allowEmptyConfirm && draftDestinations.length === 0}
            >
              <Text className="text-sm font-bold text-primary-foreground">
                {draftDestinations.length === 0 && allowEmptyConfirm
                  ? t('show_all', 'Show All')
                  : `${t('confirm', 'Confirm')} (${draftDestinations.length})`}
              </Text>
            </Button>
          </View>
        ) : (
          <Button variant="outline" onPress={onClose}>
            <Text className="text-sm font-semibold text-foreground">Cancel</Text>
          </Button>
        )}
      </View>
    </BottomSheet>
  );
};

export default AdminVillaFilterSheet;

