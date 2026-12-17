import React from 'react';
import { View, TouchableOpacity, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { DropdownSelect, DropdownOption } from '@/components/forms/DropdownSelect';
import { SearchBar } from '@/components/forms/SearchBar';
import { Chip } from '@/components/common/Chip';
import { Icon } from '@/components/ui/icon';
import { Check, CheckSquare, Square, Filter, Home, Layers } from 'lucide-react-native';

const SCOPE_OPTIONS: DropdownOption[] = [
  { label: 'Entire Community (All Active Residents)', value: 'ALL_COMMUNITY' },
  { label: 'Filter & Select Villa Units (By Block or BHK)', value: 'SPECIFIC_UNITS' },
  { label: 'Specific Resident Users', value: 'SPECIFIC_USERS' },
];

interface ScopeRowItem {
  _id: string;
  label: string;
  sub?: string;
  unitNumber?: string;
  block?: string;
  type?: string;
}

interface RoleItem {
  _id: string;
  id?: string;
  name: string;
  isTenantRole?: boolean;
}

interface AssessmentTargetScopeStepProps {
  scopeType: string;
  onChangeScopeType: (val: string) => void;
  roles: RoleItem[];
  checkedRoles: string[];
  onToggleRole: (roleId: string) => void;
  onSelectAllRoles?: () => void;
  onClearRoles?: () => void;
  scopeRows: ScopeRowItem[];
  selectedIds: string[];
  onToggleId: (id: string) => void;
  onSelectAll: (ids: string[]) => void;
  onDeselectAll: (ids: string[]) => void;
  searchQuery: string;
  onChangeSearchQuery: (text: string) => void;
  availableBlocks?: string[];
  availableUnitTypes?: string[];
  onToggleBlockPreset?: (blockName: string) => void;
  onToggleTypePreset?: (unitType: string) => void;
  isBlockFullySelected?: (blockName: string) => boolean;
  isBlockPartiallySelected?: (blockName: string) => boolean;
  isTypeFullySelected?: (unitType: string) => boolean;
  isTypePartiallySelected?: (unitType: string) => boolean;
  getBlockSelectionState?: (blockName: string) => { total: number; selected: number; isFull: boolean; isPartial: boolean; hasSelection: boolean };
  getTypeSelectionState?: (unitType: string) => { total: number; selected: number; isFull: boolean; isPartial: boolean; hasSelection: boolean };
  totalUnitsCount?: number;
}

export const AssessmentTargetScopeStep: React.FC<AssessmentTargetScopeStepProps> = ({
  scopeType,
  onChangeScopeType,
  roles,
  checkedRoles,
  onToggleRole,
  onSelectAllRoles,
  onClearRoles,
  scopeRows,
  selectedIds,
  onToggleId,
  onSelectAll,
  onDeselectAll,
  searchQuery,
  onChangeSearchQuery,
  availableBlocks = [],
  availableUnitTypes = [],
  onToggleBlockPreset,
  onToggleTypePreset,
  isBlockFullySelected,
  isBlockPartiallySelected,
  isTypeFullySelected,
  isTypePartiallySelected,
  getBlockSelectionState,
  getTypeSelectionState,
  totalUnitsCount,
}) => {
  const isSpecificUnits = scopeType === 'SPECIFIC_UNITS' || scopeType === 'VILLA_BLOCK' || scopeType === 'UNIT_TYPE';
  const isSpecificUsers = scopeType === 'SPECIFIC_USERS';
  const showScopeTable = isSpecificUnits || isSpecificUsers;

  const displayRoles = roles && roles.length > 0 ? roles : [
    { _id: '6ac77acd5a8b365df008a39a', id: '6ac77acd5a8b365df008a39a', name: 'Resident Owner' },
    { _id: '6ac77acd5a8b365df008a3a0', id: '6ac77acd5a8b365df008a3a0', name: 'Resident Tenant' },
  ];

  const allSelected = scopeRows.length > 0 && scopeRows.every((r) => selectedIds.includes(r._id));

  return (
    <View className="gap-4">
      {/* Scope Type Dropdown */}
      <DropdownSelect
        label="Target Scope (Who Gets Billed?) *"
        options={SCOPE_OPTIONS}
        value={scopeType}
        onValueChange={onChangeScopeType}
        placeholder="Select Target Scope"
      />

      {/* ── CHARGE TO RESIDENT ROLES CHECKBOXES ───────────────────────── */}
      <View className="gap-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="min-w-0 flex-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">
            Charge To Resident Roles * ({checkedRoles.length} selected)
          </Text>
          {displayRoles.length > 0 && (
            <TouchableOpacity
              className="min-h-[2.75rem] justify-center"
              onPress={() => {
                const allRoleIds = displayRoles.map((r) => String(r._id || r.id));
                const allChecked = allRoleIds.every((id) => checkedRoles.includes(id));
                if (allChecked) {
                  if (onClearRoles) {
                    onClearRoles();
                  } else {
                    allRoleIds.forEach((id) => {
                      if (checkedRoles.includes(id)) onToggleRole(id);
                    });
                  }
                } else {
                  if (onSelectAllRoles) {
                    onSelectAllRoles();
                  } else {
                    allRoleIds.forEach((id) => {
                      if (!checkedRoles.includes(id)) onToggleRole(id);
                    });
                  }
                }
              }}
              hitSlop={12}
              accessibilityRole="button"
            >
              <Text className="text-xs font-bold text-primary-ink">
                {displayRoles.length > 0 && displayRoles.every((r) => checkedRoles.includes(String(r._id || r.id)))
                  ? 'Deselect All'
                  : 'Select All'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <Text className="text-xs font-medium text-muted-foreground">
          Select which resident role types will receive invoices (e.g. Owner vs Tenant).
        </Text>

        <View className="mt-1 flex-row flex-wrap gap-2">
          {displayRoles.map((role) => {
            const roleId = String(role._id || role.id);
            const isChecked = checkedRoles.includes(roleId);
            return (
              <TouchableOpacity
                key={roleId}
                onPress={() => onToggleRole(roleId)}
                activeOpacity={0.7}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isChecked }}
                className={`min-h-touch flex-row items-center gap-2 rounded-full border px-4 ${
                  isChecked ? 'border-primary bg-primary' : 'border-border bg-card'
                }`}
              >
                <Icon
                  as={isChecked ? CheckSquare : Square}
                  size={16}
                  className={isChecked ? 'text-primary-foreground' : 'text-muted-foreground'}
                />
                <Text
                  className={`text-xs font-semibold ${
                    isChecked ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {role.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {checkedRoles.length === 0 && (
          <View className="mt-1 flex-row items-center justify-between gap-3">
            <Text accessibilityRole="alert" className="min-w-0 flex-1 text-xs font-semibold text-danger">
              Please select at least one resident role.
            </Text>
            <TouchableOpacity
              className="min-h-[2.75rem] justify-center"
              onPress={() => {
                if (onSelectAllRoles) {
                  onSelectAllRoles();
                } else {
                  displayRoles.forEach((r) => {
                    const id = String(r._id || r.id);
                    if (!checkedRoles.includes(id)) onToggleRole(id);
                  });
                }
              }}
              hitSlop={12}
              accessibilityRole="button"
            >
              <Text className="text-xs font-bold text-primary-ink underline">Select All</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* ── ALL COMMUNITY NOTICE ─────────────────────────────────────── */}
      {scopeType === 'ALL_COMMUNITY' && (
        <View className="flex-row items-center gap-3 rounded-2xl bg-success-soft p-3">
          <Icon as={Check} size={16} className="shrink-0 text-success" />
          <Text className="flex-1 text-xs font-medium text-foreground">
            Applies to all active homes across the community matching the selected roles.
          </Text>
        </View>
      )}

      {/* ── SPECIFIC UNITS QUICK FILTER PRESETS & CHECKLIST ─────────────── */}
      {isSpecificUnits && (
        <View className="gap-4 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
          <View className="flex-row items-center justify-between gap-3">
            <View className="min-w-0 flex-1 flex-row items-center gap-2">
              <Icon as={Filter} size={16} className="text-muted-foreground" />
              <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                Quick Select Presets
              </Text>
            </View>
            <View className="rounded-full bg-muted px-3 py-1">
              <Text className="text-2xs font-semibold text-foreground">
                {selectedIds.length} {totalUnitsCount ? `of ${totalUnitsCount}` : ''} Units Selected
              </Text>
            </View>
          </View>

          <Text className="text-xs font-medium text-muted-foreground">
            Tap a Block or Floorplan chip to instantly select all matching homes, then uncheck any specific exemptions below.
          </Text>

          {/* Block Filter Chips */}
          {availableBlocks.length > 0 && (
            <View className="gap-2">
              <View className="flex-row items-center gap-1">
                <Icon as={Layers} size={14} className="text-muted-foreground" />
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                  Select by Block / Tower:
                </Text>
              </View>
              <View className="flex-row flex-wrap gap-2">
                {availableBlocks.map((blockName) => {
                  const state = getBlockSelectionState
                    ? getBlockSelectionState(blockName)
                    : {
                        isFull: isBlockFullySelected ? isBlockFullySelected(blockName) : false,
                        isPartial: isBlockPartiallySelected ? isBlockPartiallySelected(blockName) : false,
                        total: 0,
                        selected: 0,
                        hasSelection: false,
                      };

                  let label = blockName;
                  if (state.isPartial) {
                    label = `${blockName} (${state.selected}/${state.total})`;
                  } else if (state.isFull && state.total > 1) {
                    label = `${blockName} (${state.total})`;
                  }

                  return (
                    <Chip
                      key={blockName}
                      label={label}
                      selected={state.isFull}
                      className={
                        state.isPartial
                          ? 'border-foreground bg-muted'
                          : undefined
                      }
                      labelClassName={
                        state.isPartial
                          ? 'text-foreground font-bold'
                          : undefined
                      }
                      onPress={() => onToggleBlockPreset && onToggleBlockPreset(blockName)}
                    />
                  );
                })}
              </View>
            </View>
          )}

          {/* Unit Type (BHK) Filter Chips */}
          {availableUnitTypes.length > 0 && (
            <View className="gap-2">
              <View className="flex-row items-center gap-1">
                <Icon as={Home} size={14} className="text-muted-foreground" />
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                  Select by Floorplan (BHK):
                </Text>
              </View>
              <View className="flex-row flex-wrap gap-2">
                {availableUnitTypes.map((uType) => {
                  const state = getTypeSelectionState
                    ? getTypeSelectionState(uType)
                    : {
                        isFull: isTypeFullySelected ? isTypeFullySelected(uType) : false,
                        isPartial: isTypePartiallySelected ? isTypePartiallySelected(uType) : false,
                        total: 0,
                        selected: 0,
                        hasSelection: false,
                      };

                  let label = uType;
                  if (state.isPartial) {
                    label = `${uType} (${state.selected}/${state.total})`;
                  } else if (state.isFull && state.total > 1) {
                    label = `${uType} (${state.total})`;
                  }

                  return (
                    <Chip
                      key={uType}
                      label={label}
                      selected={state.isFull}
                      className={
                        state.isPartial
                          ? 'border-foreground bg-muted'
                          : undefined
                      }
                      labelClassName={
                        state.isPartial
                          ? 'text-foreground font-bold'
                          : undefined
                      }
                      onPress={() => onToggleTypePreset && onToggleTypePreset(uType)}
                    />
                  );
                })}
              </View>
            </View>
          )}
        </View>
      )}

      {/* ── SCOPE CHECKLIST SELECTOR TABLE ───────────────────────────── */}
      {showScopeTable && (
        <View className="gap-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
          <View className="flex-row items-center justify-between gap-3">
            <Text className="min-w-0 flex-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">
              {isSpecificUsers ? 'Select Residents' : 'Granular Unit Exclusion'} ({selectedIds.length} active)
            </Text>
            {scopeRows.length > 0 && (
              <TouchableOpacity
                className="min-h-[2.75rem] justify-center"
                onPress={() =>
                  allSelected
                    ? onDeselectAll(scopeRows.map((r) => r._id))
                    : onSelectAll(scopeRows.map((r) => r._id))
                }
                hitSlop={12}
                accessibilityRole="button"
              >
                <Text className="text-xs font-bold text-primary-ink">
                  {allSelected ? 'Deselect All' : 'Select All'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Search Input */}
          <SearchBar
            value={searchQuery}
            onChangeText={onChangeSearchQuery}
            placeholder={
              isSpecificUsers
                ? 'Search resident name or email...'
                : 'Search unit number, block, or BHK...'
            }
          />

          {/* List Rows */}
          <View className="max-h-64 overflow-hidden rounded-xl bg-muted">
            <ScrollView nestedScrollEnabled showsVerticalScrollIndicator keyboardShouldPersistTaps="handled">
              {scopeRows.length === 0 ? (
                <View className="items-center p-4">
                  <Text className="text-xs font-medium text-muted-foreground">
                    No matching items found.
                  </Text>
                </View>
              ) : (
                scopeRows.map((row) => {
                  const isChecked = selectedIds.includes(row._id);
                  return (
                    <TouchableOpacity
                      key={row._id}
                      onPress={() => onToggleId(row._id)}
                      activeOpacity={0.7}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isChecked }}
                      className={`min-h-touch flex-row items-center justify-between gap-3 border-b border-border px-3 py-3 ${
                        isChecked ? 'bg-secondary' : ''
                      }`}
                    >
                      <View className="min-w-0 flex-1">
                        <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
                          {row.label}
                        </Text>
                        {row.sub ? (
                          <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                            {row.sub}
                          </Text>
                        ) : null}
                      </View>
                      <Icon
                        as={isChecked ? CheckSquare : Square}
                        size={20}
                        className={isChecked ? 'text-foreground' : 'text-muted-foreground'}
                      />
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
};

export default AssessmentTargetScopeStep;
