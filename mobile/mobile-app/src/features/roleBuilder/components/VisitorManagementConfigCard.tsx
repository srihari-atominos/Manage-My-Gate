import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Users, CheckCircle2, Circle, Settings2 } from 'lucide-react-native';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { VisitorProviderConfigSheet } from './VisitorProviderConfigSheet';

const PASS_OPTIONS = [
  { key: 'guestPass', label: 'Guest Pass', perm: 'visitor:guest_pass' },
  { key: 'groupVisit', label: 'Group Visit', perm: 'visitor:group_visit' },
  { key: 'cabAuto', label: 'Cab / Auto', perm: 'visitor:cab_auto', hasProviders: true },
  { key: 'delivery', label: 'Delivery', perm: 'visitor:delivery', hasProviders: true },
  { key: 'serviceStaff', label: 'Service / Staff', perm: 'visitor:service_staff' },
] as const;

/** What an admin sees after Create pass, over the ticks that decide it. */
const COMMUNITY_HEADINGS: Record<string, string> = {
  guestPass: 'Community pass and Resident pass',
  cabAuto: 'Outside pass',
};

// One switch per screen. `perm` is what the app checks to show the tile; `parent` is the broader grant the
// server enforces on the data behind it, kept in step automatically (see toggleVisitorFeature).
export const VISITOR_FEATURE_SWITCHES = [
  { perm: 'visitor:community_passes', parent: 'visitor:admin', label: 'Create passes for the community' },
  { perm: 'visitor:admin_console', parent: 'visitor:admin', label: 'Admin Console' },
  { perm: 'visitor:blocklist', parent: 'visitor:admin', label: 'Visitor Blocklist' },
  { perm: 'visitor:security_logs', parent: 'visitor:admin', label: 'Gate Security Logs' },
  { perm: 'visitor:gate_console', parent: 'visitor:guard', label: 'Gate Console' },
] as const;

export const DEFAULT_VISITOR_CONFIG = {
  residentPass: {
    enabled: false,
    guestPass: false,
    groupVisit: false,
    cabAuto: { enabled: false, providers: ['Red Taxi', 'Uber', 'Rapido', 'Ola'] },
    delivery: { enabled: false, providers: ['Swiggy', 'Zomato', 'Instamart', 'Amazon', 'Blinkit', 'Zepto'], dropOffOptions: { doorstep: true, leaveAtGate: true } },
    serviceStaff: false,
  },
  communityPass: {
    enabled: false,
    guestPass: false,
    groupVisit: false,
    cabAuto: { enabled: false, providers: ['Red Taxi', 'Uber', 'Rapido', 'Ola'] },
    delivery: { enabled: false, providers: ['Swiggy', 'Zomato', 'Instamart', 'Amazon', 'Blinkit', 'Zepto'], dropOffOptions: { doorstep: true, leaveAtGate: true } },
    serviceStaff: false,
  },
};

interface VisitorManagementConfigCardProps {
  selectedIds: string[];
  visitorConfig?: any;
  onTogglePermission: (perm: string, checked: boolean) => void;
  onSelectAllGroup: (perms: string[], checked: boolean) => void;
  onChangeVisitorConfig: (config: any) => void;
}

export const VisitorManagementConfigCard: React.FC<VisitorManagementConfigCardProps> = ({
  selectedIds = [],
  visitorConfig = DEFAULT_VISITOR_CONFIG,
  onTogglePermission,
  onSelectAllGroup,
  onChangeVisitorConfig,
}) => {
  const [lastTypeWarning, setLastTypeWarning] = useState<'residentPass' | 'communityPass' | null>(null);
  const [sheetState, setSheetState] = useState<{
    visible: boolean;
    passScope: 'residentPass' | 'communityPass';
    providerType: 'cabAuto' | 'delivery';
  }>({
    visible: false,
    passScope: 'residentPass',
    providerType: 'cabAuto',
  });

  const config = {
    residentPass: { ...DEFAULT_VISITOR_CONFIG.residentPass, ...(visitorConfig?.residentPass || {}) },
    communityPass: { ...DEFAULT_VISITOR_CONFIG.communityPass, ...(visitorConfig?.communityPass || {}) },
  };

  // Every switch below is exactly one Role Builder permission: ticked => that screen shows, cleared => hidden.
  // Roles saved before these existed carry only the parent grant, so they read as "all on" until edited.
  const hasAnyFeaturePerm = VISITOR_FEATURE_SWITCHES.some((f) => selectedIds.includes(f.perm));
  const isFeatureOn = (f: (typeof VISITOR_FEATURE_SWITCHES)[number]) =>
    hasAnyFeaturePerm ? selectedIds.includes(f.perm) : selectedIds.includes(f.parent);

  const isResidentEnabled = selectedIds.includes('visitor:resident');
  const isCommunityEnabled = isFeatureOn(VISITOR_FEATURE_SWITCHES[0]);

  const allVisitorPerms = [
    'visitor:resident',
    'visitor:admin',
    'visitor:guard',
    ...VISITOR_FEATURE_SWITCHES.map((f) => f.perm),
    ...PASS_OPTIONS.map((o) => o.perm),
  ];
  const selectedCount = allVisitorPerms.filter((p) => selectedIds.includes(p)).length;
  const isAllSelected = selectedCount === allVisitorPerms.length;

  // The server enforces permissions, not the saved flags. A role that holds some pass-type permissions
  // may only create those types; a role with none (legacy) may create all. The saved flags default to
  // "on" on the server, so showing them alone made every type look granted.
  const hasAnyPassTypePerm = PASS_OPTIONS.some((o) => selectedIds.includes(o.perm));
  const isOptionGranted = (option: (typeof PASS_OPTIONS)[number]) =>
    !hasAnyPassTypePerm || selectedIds.includes(option.perm);

  const toggleVisitorFeature = (item: (typeof VISITOR_FEATURE_SWITCHES)[number], on: boolean) => {
    // A role saved before the switches existed holds only the parent grant: write the per-screen
    // grants it implied first, so clearing one switch leaves the others on instead of hiding all.
    const currentlyOn = VISITOR_FEATURE_SWITCHES.filter(isFeatureOn);
    if (!hasAnyFeaturePerm && currentlyOn.length > 0) {
      onSelectAllGroup(currentlyOn.map((f) => f.perm), true);
    }
    onTogglePermission(item.perm, on);
    const nextOn = VISITOR_FEATURE_SWITCHES.filter((f) => (f.perm === item.perm ? on : currentlyOn.includes(f)));
    // Gate operators can already read gate logs, so logs next to the Gate Console must not add admin.
    const gateOn = nextOn.some((f) => f.parent === 'visitor:guard');
    onTogglePermission(
      'visitor:admin',
      nextOn.some((f) => f.parent === 'visitor:admin' && !(gateOn && f.perm === 'visitor:security_logs'))
    );
    onTogglePermission('visitor:guard', gateOn);
  };

  const handleTogglePassScope = (scopeKey: 'residentPass' | 'communityPass', permCode: string, checked: boolean) => {
    if (permCode === 'visitor:community_passes') toggleVisitorFeature(VISITOR_FEATURE_SWITCHES[0], checked);
    else onTogglePermission(permCode, checked);
    onChangeVisitorConfig({
      ...config,
      [scopeKey]: {
        ...config[scopeKey],
        enabled: checked,
      },
    });
  };

  const handleToggleOption = (
    scopeKey: 'residentPass' | 'communityPass',
    option: (typeof PASS_OPTIONS)[number],
    checked: boolean
  ) => {
    const currentScope = config[scopeKey];
    const updatedScope = { ...currentScope };

    if (!checked) {
      // A scope with no pass type left would fall back to "all types allowed" on the server, so the
      // last ticked type cannot be cleared; turn the whole scope off instead.
      const othersOn = PASS_OPTIONS.filter((o) => o.key !== option.key).filter((o) => {
        const v = currentScope[o.key];
        return 'hasProviders' in o && o.hasProviders ? Boolean((v as any)?.enabled) : Boolean(v);
      });
      if (othersOn.length === 0) {
        setLastTypeWarning(scopeKey);
        return;
      }
      // A legacy role holds no pass-type permissions, which the server reads as "all types". Grant
      // the others explicitly first, otherwise clearing one here would change nothing.
      if (!hasAnyPassTypePerm) {
        onSelectAllGroup(othersOn.map((o) => o.perm), true);
      }
    }
    setLastTypeWarning(null);

    if ('hasProviders' in option && option.hasProviders) {
      updatedScope[option.key] = {
        ...(currentScope[option.key] || { enabled: false, providers: [] }),
        enabled: checked,
      };
    } else {
      updatedScope[option.key] = checked;
    }

    onChangeVisitorConfig({
      ...config,
      [scopeKey]: updatedScope,
    });

    if (checked && !selectedIds.includes(option.perm)) {
      onTogglePermission(option.perm, true);
    } else if (!checked) {
      const otherScopeKey = scopeKey === 'residentPass' ? 'communityPass' : 'residentPass';
      const otherVal = config[otherScopeKey][option.key];
      const otherEnabled = 'hasProviders' in option && option.hasProviders ? Boolean((otherVal as any)?.enabled) : Boolean(otherVal);
      if (!otherEnabled && selectedIds.includes(option.perm)) {
        onTogglePermission(option.perm, false);
      }
    }
  };

  // Select / Deselect All must update the saved pass configuration as well as the permissions, otherwise the
  // pass scopes and pass types below stay unticked even though every permission was granted.
  const handleSelectAllVisitor = (checked: boolean) => {
    onSelectAllGroup(allVisitorPerms, checked);
    const setScope = (scope: any) => ({
      ...scope,
      enabled: checked,
      ...(checked
        ? {
            guestPass: true,
            groupVisit: true,
            cabAuto: { ...(scope.cabAuto || { providers: [] }), enabled: true },
            delivery: { ...(scope.delivery || { providers: [] }), enabled: true },
            serviceStaff: true,
          }
        : {}),
    });
    onChangeVisitorConfig({
      ...config,
      residentPass: setScope(config.residentPass),
      communityPass: setScope(config.communityPass),
    });
    setLastTypeWarning(null);
  };

  // Doorstep delivery / Leave at security gate: which drop-off choices residents get on a Delivery pass.
  // At least one must stay on, otherwise the pass could not be created.
  const handleToggleDropOff = (
    scopeKey: 'residentPass' | 'communityPass',
    key: 'doorstep' | 'leaveAtGate',
    checked: boolean
  ) => {
    const currentScope = config[scopeKey];
    const current = { doorstep: true, leaveAtGate: true, ...((currentScope.delivery as any)?.dropOffOptions || {}) };
    const other = key === 'doorstep' ? current.leaveAtGate : current.doorstep;
    if (!checked && !other) return;
    onChangeVisitorConfig({
      ...config,
      [scopeKey]: {
        ...currentScope,
        delivery: {
          ...(currentScope.delivery || { enabled: true, providers: [] }),
          dropOffOptions: { ...current, [key]: checked },
        },
      },
    });
  };

  const handleSaveProviders = (providers: string[]) => {
    const { passScope, providerType } = sheetState;
    const currentScope = config[passScope];
    const providerOption = PASS_OPTIONS.find((o) => o.key === providerType);
    // Choosing providers switches the pass type on, so its permission has to be granted with it.
    if (providers.length > 0 && providerOption && !selectedIds.includes(providerOption.perm)) {
      onTogglePermission(providerOption.perm, true);
    }
    onChangeVisitorConfig({
      ...config,
      [passScope]: {
        ...currentScope,
        [providerType]: {
          ...(currentScope[providerType] || { enabled: true }),
          enabled: true,
          providers,
        },
      },
    });
  };

  const renderPassScopeSection = (
    scopeKey: 'residentPass' | 'communityPass',
    title: string,
    permCode: string,
    isEnabled: boolean
  ) => {
    const scopeData = config[scopeKey];

    return (
      <View className="bg-muted/50 rounded-2xl p-3 border border-border mb-3">
        <TouchableOpacity
          onPress={() => handleTogglePassScope(scopeKey, permCode, !isEnabled)}
          accessibilityRole="button"
          className="flex-row items-center justify-between mb-2.5"
        >
          <View className="min-w-0 flex-1 flex-row items-center gap-2 pe-2">
            {isEnabled ? (
              <Icon as={CheckCircle2} size={18} className="text-primary" />
            ) : (
              <Circle size={18} color="#9CA3AF" />
            )}
            <Text className="min-w-0 flex-1 text-sm font-bold text-foreground">{title}</Text>
          </View>
          <StatusBadge
            label={isEnabled ? 'Enabled' : 'Disabled'}
            variant={isEnabled ? 'success' : 'neutral'}
          />
        </TouchableOpacity>

        <View className="gap-2 ps-2">
          {PASS_OPTIONS.map((option) => {
            const optionVal = scopeData[option.key];
            const isHasProviders = 'hasProviders' in option && option.hasProviders;
            const isOptChecked =
              isEnabled && isOptionGranted(option) && (isHasProviders ? Boolean(optionVal?.enabled) : Boolean(optionVal));
            const providerCount = isHasProviders ? optionVal?.providers?.length || 0 : 0;

            return (
              <React.Fragment key={`${scopeKey}-${option.key}`}>
              {scopeKey === 'communityPass' && COMMUNITY_HEADINGS[option.key] ? (
                <Text className="px-1 pt-1 text-xs font-semibold text-muted-foreground">{COMMUNITY_HEADINGS[option.key]}</Text>
              ) : null}
              <View className="flex-row items-center justify-between bg-card rounded-xl px-3 py-2 border border-border">
                <TouchableOpacity
                  onPress={() => handleToggleOption(scopeKey, option, !isOptChecked)}
                  disabled={!isEnabled}
                  accessibilityRole="button"
                  className={`flex-row items-center gap-2 flex-1 ${isEnabled ? '' : 'opacity-50'}`}
                >
                  {isOptChecked ? (
                    <Icon as={CheckCircle2} size={16} className="text-primary" />
                  ) : (
                    <Circle size={16} color="#9CA3AF" />
                  )}
                  <Text className="text-xs font-semibold text-foreground">{option.label}</Text>
                </TouchableOpacity>

                {isHasProviders && (
                  <TouchableOpacity
                    disabled={!isOptChecked}
                    onPress={() =>
                      setSheetState({
                        visible: true,
                        passScope: scopeKey,
                        providerType: option.key as 'cabAuto' | 'delivery',
                      })
                    }
                    accessibilityRole="button"
                    className={`flex-row items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 ${isOptChecked ? '' : 'opacity-40'}`}
                  >
                    <Icon as={Settings2} size={13} className="text-primary" />
                    <Text className="text-xs font-semibold text-primary-ink">
                      Configure{providerCount > 0 ? ` (${providerCount})` : ''}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              </React.Fragment>
            );
          })}
          {isEnabled && Boolean((scopeData.delivery as any)?.enabled) && isOptionGranted(PASS_OPTIONS[3]) && (
            <View className="bg-card rounded-xl px-3 py-2 border border-border gap-1.5">
              <Text className="text-xs font-semibold text-foreground">Delivery drop-off options</Text>
              {([
                { key: 'doorstep', label: 'Doorstep Delivery' },
                { key: 'leaveAtGate', label: 'Leave at Security Gate' },
              ] as const).map((opt) => {
                const on = ((scopeData.delivery as any)?.dropOffOptions?.[opt.key]) !== false;
                return (
                  <TouchableOpacity
                    key={`${scopeKey}-drop-${opt.key}`}
                    onPress={() => handleToggleDropOff(scopeKey, opt.key, !on)}
                    accessibilityRole="button"
                    className="flex-row items-center gap-2"
                  >
                    {on ? <Icon as={CheckCircle2} size={16} className="text-primary" /> : <Circle size={16} color="#9CA3AF" />}
                    <Text className="text-xs text-foreground">{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
          {lastTypeWarning === scopeKey && (
            <Text className="text-xs text-warning px-1">
              Keep at least one pass type on, or turn this pass scope off.
            </Text>
          )}
        </View>
      </View>
    );
  };

  const activeProviders =
    config[sheetState.passScope]?.[sheetState.providerType]?.providers || [];

  return (
    <View className="bg-card rounded-2xl p-4 border border-border mb-3">
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center gap-2">
          <View className="w-8 h-8 rounded-xl bg-primary/10 items-center justify-center">
            <Icon as={Users} size={16} className="text-primary" />
          </View>
          <Text className="text-sm font-bold text-foreground">Visitor Management</Text>
          <StatusBadge label={`${selectedCount}/${allVisitorPerms.length}`} variant="warning" />
        </View>

        <TouchableOpacity
          onPress={() => handleSelectAllVisitor(!isAllSelected)}
          accessibilityRole="button"
          className="px-3 py-1 rounded-full bg-primary/10 border border-primary/20"
        >
          <Text className="text-xs font-semibold text-primary">
            {isAllSelected ? 'Deselect All' : 'Select All'}
          </Text>
        </TouchableOpacity>
      </View>

      {renderPassScopeSection('residentPass', 'Passes for their own home', 'visitor:resident', isResidentEnabled)}
      {renderPassScopeSection('communityPass', 'Create passes for the community', 'visitor:community_passes', isCommunityEnabled)}

      <View className="gap-2">
        {VISITOR_FEATURE_SWITCHES.slice(1).map((item) => {
          const enabled = isFeatureOn(item);
          return (
            <TouchableOpacity
              key={item.perm}
              onPress={() => toggleVisitorFeature(item, !enabled)}
              accessibilityRole="button"
              accessibilityState={{ checked: enabled }}
              className="flex-row items-center gap-2 bg-muted/50 rounded-xl px-3 py-2.5 border border-border"
            >
              {enabled ? <Icon as={CheckCircle2} size={16} className="text-primary" /> : <Circle size={16} color="#9CA3AF" />}
              <Text className="text-xs font-semibold text-foreground">{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <VisitorProviderConfigSheet
        visible={sheetState.visible}
        passScope={sheetState.passScope}
        providerType={sheetState.providerType}
        initialProviders={activeProviders}
        onClose={() => setSheetState((prev) => ({ ...prev, visible: false }))}
        onSave={handleSaveProviders}
      />
    </View>
  );
};
