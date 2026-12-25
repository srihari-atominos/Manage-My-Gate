import { Icon } from '@/components/ui/icon';
import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { Building2, Check, User, ChevronRight } from 'lucide-react-native';

import {
  useVillaResidentOptions,
  VillaOption,
  VillaResidentOption,
} from '../../../villa/hooks/useVillaResidentOptions';

export type { VillaOption, VillaResidentOption };

export interface AdminVillaFilterSheetProps {
  visible: boolean;
  selectedVillaId?: string;
  selectedResidentId?: string;
  onClose: () => void;
  onSelectVilla: (
    villaId: string | undefined,
    villaName?: string,
    residentId?: string,
    residentName?: string
  ) => void;
}

export const AdminVillaFilterSheet: React.FC<AdminVillaFilterSheetProps> = ({
  visible,
  selectedVillaId,
  selectedResidentId,
  onClose,
  onSelectVilla,
}) => {
  const [search, setSearch] = useState('');
  const [expandedVillaId, setExpandedVillaId] = useState<string | null>(null);

  const { options: villaOptions } = useVillaResidentOptions(visible);

  const filteredVillas = villaOptions.filter((v) =>
    v.name.toLowerCase().includes(search.toLowerCase()) ||
    v.residents.some((r) => r.name.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      snapPoints={['80%']}
      scrollable={false}
      title="Select Villa & Resident Host"
    >
      <View style={{ flex: 1, minHeight: 0 }} className="gap-3 pb-4">
        {/* Search */}
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search villa number or resident name..."
          variant="bordered"
        />

        {/* Options */}
        <ScrollView className="max-h-[55vh]" contentContainerClassName="gap-3 pb-2" showsVerticalScrollIndicator={false}>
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

          {filteredVillas.map((villa) => {
            const isVillaSelected = selectedVillaId === villa.id;
            const isExpanded = expandedVillaId === villa.id || search.trim().length > 0;

            return (
              <View
                key={villa.id}
                className={`overflow-hidden rounded-2xl border bg-card ${
                  isVillaSelected ? 'border-primary' : 'border-border'
                }`}
              >
                {/* Villa Header Row */}
                <TouchableOpacity
                  onPress={() => {
                    const primaryRes = villa.residents[0] || {
                      id: villa.primaryResidentId || villa.id,
                      name: villa.primaryResidentName || 'Primary Resident',
                    };
                    onSelectVilla(villa.id, villa.name, primaryRes.id, `${primaryRes.name} (${villa.name})`);
                    onClose();
                  }}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isVillaSelected }}
                  className={`min-h-[3.5rem] flex-row items-center justify-between gap-3 px-4 py-3 ${
                    isVillaSelected ? 'bg-primary/5' : ''
                  }`}
                >
                  <View className="flex-1 min-w-0">
                    <Text className="text-sm font-bold text-foreground" numberOfLines={1}>{villa.name}</Text>
                    {villa.residents.length > 0 && (
                      <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={2}>
                        {villa.residents.length} Resident occupant{villa.residents.length > 1 ? 's' : ''} tied to unit
                      </Text>
                    )}
                  </View>
                  <View className="flex-row items-center gap-2">
                    {isVillaSelected && <Icon as={Check} size={18} className="text-primary" />}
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
                      Select Specific Resident Host:
                    </Text>
                    {villa.residents.map((resident) => {
                      const isResSelected = selectedResidentId === resident.id;
                      return (
                        <TouchableOpacity
                          key={resident.id}
                          onPress={() => {
                            onSelectVilla(
                              villa.id,
                              villa.name,
                              resident.id,
                              `${resident.name} (${villa.name})`
                            );
                            onClose();
                          }}
                          activeOpacity={0.8}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isResSelected }}
                          className={`min-h-[3rem] flex-row items-center justify-between gap-2 rounded-xl px-3 py-2 ${
                            isResSelected ? 'bg-primary/10' : 'bg-card'
                          }`}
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
                                {resident.type} {resident.phone ? `• ${resident.phone}` : ''}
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

        <Button variant="outline" onPress={onClose}>
          <Text className="text-sm font-semibold text-foreground">Cancel</Text>
        </Button>
      </View>
    </BottomSheet>
  );
};

export default AdminVillaFilterSheet;

