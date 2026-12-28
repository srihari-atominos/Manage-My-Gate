import React, { useState, useEffect, useMemo } from 'react';
import { View, ScrollView } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { Checkbox } from '@/components/forms/Checkbox';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Chip } from '@/components/common/Chip';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { AuthorizedUnit } from '../services/staffService';

export interface UnitMultiSelectSheetProps {
  visible: boolean;
  units: AuthorizedUnit[];
  selectedUnitIds: string[];
  linkedStatusByUnitId: Map<string, 'Active' | 'Pending'>;
  onClose: () => void;
  onConfirm: (unitIds: string[]) => void;
}

export const UnitMultiSelectSheet: React.FC<UnitMultiSelectSheetProps> = ({
  visible,
  units,
  selectedUnitIds,
  linkedStatusByUnitId,
  onClose,
  onConfirm,
}) => {
  const [search, setSearch] = useState('');
  const [activeBlock, setActiveBlock] = useState<string>('ALL');
  const [draftIds, setDraftIds] = useState<string[]>([]);

  useEffect(() => {
    if (visible) {
      setDraftIds(selectedUnitIds);
      setSearch('');
      setActiveBlock('ALL');
    }
  }, [visible, selectedUnitIds]);

  const blocks = useMemo(() => {
    const set = new Set<string>();
    for (const u of units) {
      const b = (u.blockOrBuilding || '').trim();
      if (b) set.add(b);
    }
    return Array.from(set).sort();
  }, [units]);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      if (activeBlock !== 'ALL' && (u.blockOrBuilding || '').trim() !== activeBlock) {
        return false;
      }
      if (!q) return true;
      return (
        (u.unitNumber || '').toLowerCase().includes(q) ||
        (u.blockOrBuilding || '').toLowerCase().includes(q) ||
        (u.type || '').toLowerCase().includes(q)
      );
    });
  }, [units, search, activeBlock]);

  const selectableFiltered = useMemo(
    () => filteredUnits.filter((u) => !linkedStatusByUnitId.has(String(u._id))),
    [filteredUnits, linkedStatusByUnitId]
  );

  const allFilteredSelected =
    selectableFiltered.length > 0 &&
    selectableFiltered.every((u) => draftIds.includes(u._id));

  const toggleUnit = (unitId: string) => {
    if (linkedStatusByUnitId.has(String(unitId))) return;
    setDraftIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
  };

  const toggleSelectAllFiltered = () => {
    const ids = selectableFiltered.map((u) => u._id);
    if (ids.length === 0) return;
    if (allFilteredSelected) {
      setDraftIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setDraftIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handleConfirm = () => {
    onConfirm(draftIds);
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      snapPoints={['80%']}
      scrollable={false}
      title="Select Authorized Units"
    >
      <View style={{ flex: 1, minHeight: 0 }} className="gap-3 px-4 pb-4">
        {/* Search */}
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search unit number, block, or type..."
          variant="bordered"
        />

        {/* Block filter chips (shown when 2+ blocks exist) */}
        {blocks.length > 1 && (
          <View className="shrink-0">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0 }}
              contentContainerClassName="flex-row items-center gap-2 py-0.5"
              keyboardShouldPersistTaps="handled"
            >
              <Chip
                label="All Blocks"
                selected={activeBlock === 'ALL'}
                className="h-9 min-h-0 px-3.5 py-1.5"
                onPress={() => setActiveBlock('ALL')}
              />
              {blocks.map((block) => (
                <Chip
                  key={block}
                  label={block}
                  selected={activeBlock === block}
                  className="h-9 min-h-0 px-3.5 py-1.5"
                  onPress={() => setActiveBlock(block)}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Summary + Select All filtered */}
        <View className="flex-row items-center justify-between gap-2 px-0.5">
          <Text className="text-2xs font-medium text-muted-foreground">
            {filteredUnits.length} unit{filteredUnits.length === 1 ? '' : 's'} shown ·{' '}
            <Text className="text-2xs font-bold text-primary-ink">
              {draftIds.length} selected
            </Text>
          </Text>
          {selectableFiltered.length > 0 && (
            <Button
              variant="link"
              size="sm"
              className="h-auto px-1 py-0"
              onPress={toggleSelectAllFiltered}
            >
              <Text className="text-xs font-bold text-primary-ink">
                {allFilteredSelected
                  ? 'Clear'
                  : activeBlock !== 'ALL' || search.trim()
                  ? 'Select Shown'
                  : 'Select All'}
              </Text>
            </Button>
          )}
        </View>

        {/* Scrollable unit checklist */}
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-2 pb-2"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {filteredUnits.length === 0 ? (
            <View className="items-center rounded-xl border border-dashed border-border py-8 px-4">
              <Text className="text-sm font-semibold text-foreground">No matching units</Text>
              <Text className="mt-1 text-xs text-muted-foreground">
                Try clearing your search or block filter.
              </Text>
            </View>
          ) : (
            filteredUnits.map((unit) => {
              const linkedStatus = linkedStatusByUnitId.get(String(unit._id));
              const isChecked = draftIds.includes(unit._id);
              const unitLabel = `${unit.unitNumber}${unit.blockOrBuilding ? ` (${unit.blockOrBuilding})` : ''}`;
              const unitDesc = [unit.type || 'Unit', unit.floor ? `Floor ${unit.floor}` : '']
                .filter(Boolean)
                .join(' · ');

              return (
                <View
                  key={unit._id}
                  className={`flex-row items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                    isChecked
                      ? 'border-primary bg-primary/5'
                      : 'border-border/60 bg-card'
                  }`}
                >
                  <Checkbox
                    className="flex-1"
                    checked={isChecked}
                    disabled={Boolean(linkedStatus)}
                    onCheckedChange={() => toggleUnit(unit._id)}
                    label={unitLabel}
                    description={unitDesc}
                  />
                  {linkedStatus ? (
                    <StatusBadge
                      label={linkedStatus === 'Active' ? 'Assigned' : 'Pending'}
                      variant={linkedStatus === 'Active' ? 'success' : 'warning'}
                      size="sm"
                    />
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>

        {/* Sticky footer actions */}
        <View className="flex-row gap-3 pt-1">
          <Button variant="outline" className="flex-1" onPress={onClose}>
            <Text className="text-sm font-semibold text-foreground">Cancel</Text>
          </Button>
          <Button
            variant="default"
            className="flex-1"
            onPress={handleConfirm}
            disabled={draftIds.length === 0}
          >
            <Text className="text-sm font-bold text-primary-foreground">
              Confirm ({draftIds.length})
            </Text>
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
};

export default UnitMultiSelectSheet;
