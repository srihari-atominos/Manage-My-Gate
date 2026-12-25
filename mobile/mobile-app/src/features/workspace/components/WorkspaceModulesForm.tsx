import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { AnimatedSwitch } from '@/components/ui/AnimatedSwitch';
import { PressableScale } from '@/lib/theme/motion';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '../hooks/useWorkspace';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import FeatureIcon from '@/components/ui/FeatureIcon';
import { WorkspaceModule } from '../store/workspaceSlice';
import { ALL_AVAILABLE_FEATURES } from '../../dashboard/dashboardCatalog';
import { LoadingState } from '@/components/ds/LoadingState';
import { useTheme } from '@/lib/theme';

export const WorkspaceModulesForm = () => {
  const { loadWorkspaceModules, toggleModuleStatus, allModules, loading, saving, error, clearError } = useWorkspace();
  const { isAuthenticated } = useAuth();
  const { colors } = useTheme();
  
  useEffect(() => {
    if (isAuthenticated) {
      loadWorkspaceModules('current');
    }
  }, [isAuthenticated, loadWorkspaceModules]);

  // Which row is being saved, so only that switch shows the busy pulse.
  const [pendingId, setPendingId] = useState<string | null>(null);

  const handleToggle = async (module: WorkspaceModule, enabled: boolean) => {
    const targetId = module._id || module.moduleKey;
    if (targetId && !saving) {
      setPendingId(targetId);
      try {
        await toggleModuleStatus('current', targetId, enabled);
      } finally {
        setPendingId(null);
      }
    }
  };

  const visibleModules = [...allModules]
    .filter(m => !['villas', 'users', 'roles', 'integrations', 'financial_suit', 'financials'].includes(m.moduleKey))
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  const activeCount = visibleModules.filter((m) => m.enabled).length;

  if (loading && allModules.length === 0) {
    return <LoadingState variant="spinner" label="Loading modules..." className="min-h-[12.5rem]" />;
  }

  return (
    <View className="gap-4 pb-8">
      <View className="flex-row items-end justify-between gap-3 px-1">
        <View className="min-w-0 flex-1">
          <Text className="text-lg font-bold tracking-tight text-foreground" accessibilityRole="header">Active Modules</Text>
          <Text className="mt-1 text-xs font-medium text-muted-foreground">
            Enable or disable high-level features for your community workspace.
          </Text>
        </View>
        {visibleModules.length > 0 ? (
          <View className="rounded-full bg-primary/10 px-3 py-1">
            <Text className="text-2xs font-bold text-primary-ink">
              {activeCount} of {visibleModules.length} on
            </Text>
          </View>
        ) : null}
      </View>

      {error ? (
        <TouchableOpacity
          onPress={clearError}
          activeOpacity={0.8}
          className="min-h-touch flex-row items-center justify-between rounded-xl border border-danger/20 bg-danger-soft p-3"
          accessibilityRole="button"
          accessibilityLabel="Dismiss error"
        >
          <Text className="me-2 flex-1 text-xs font-medium text-danger">{error}</Text>
          <Text className="text-xs font-bold text-danger">Dismiss</Text>
        </TouchableOpacity>
      ) : null}

      <View className="overflow-hidden rounded-3xl bg-card border border-border shadow-sm">
        {allModules.length === 0 && !loading && (
          <View className="items-center p-8">
            <Text className="text-center text-sm font-medium text-muted-foreground">No modules available.</Text>
          </View>
        )}

        {visibleModules.map((module, index) => {
          // Map to catalog item for rich colors & icons
          const key = module.moduleKey;
          const catalogItem = ALL_AVAILABLE_FEATURES.find(
            (f) =>
              f.categoryKey === key ||
              f.id === key ||
              f.id === `admin_${key}` ||
              (key === 'visitor' && f.categoryKey === 'visitor_management') ||
              (key === 'amenities' && f.categoryKey === 'amenities_facilities') ||
              (key === 'complaints' && f.categoryKey === 'complaints_helpdesk') ||
              (key === 'notices' && f.categoryKey === 'notice_board_polls') ||
              (key === 'billing' && f.categoryKey === 'financial_billing') ||
              (key === 'staff' && f.categoryKey === 'staff_management') ||
              (key === 'administration_security' && f.categoryKey === 'administration_security')
          );
          
          const iconName = catalogItem?.iconName || (key === 'staff' ? 'Users' : module.icon || 'Box');
          // The catalogue still carries legacy decorative colours (violet, teal,
          // rose…). Module rows use the app's one glyph treatment instead, so
          // the list reads as a system rather than a colour chart.
          const colorIcon = colors.primaryInk;
          const colorBg = 'bg-primary/10';
          
          return (
            <PressableScale
              scaleTo={0.98}
              onPress={() => handleToggle(module, !module.enabled)}
              key={module._id || module.moduleKey}
              disabled={saving}
              accessibilityRole="switch"
              accessibilityState={{ checked: !!module.enabled, disabled: saving, busy: pendingId === (module._id || module.moduleKey) }}
              accessibilityLabel={module.moduleName}
              className={`min-h-[4rem] flex-row items-center justify-between px-4 py-3 ${
                index > 0 ? 'border-t border-border' : ''
              }`}
            >
              <View className="min-w-0 flex-1 flex-row items-center gap-3 pe-3">
                <View className={`h-11 w-11 shrink-0 items-center justify-center rounded-full ${colorBg}`} style={{ opacity: module.enabled ? 1 : 0.45 }}>
                  <FeatureIcon iconName={iconName} size={20} color={colorIcon} />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className={`text-sm font-bold ${module.enabled ? 'text-foreground' : 'text-muted-foreground'}`} numberOfLines={1}>
                    {module.moduleName}
                  </Text>
                  <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={2}>
                    System path: {module.route}
                  </Text>
                </View>
              </View>
              
              <AnimatedSwitch
                value={!!module.enabled}
                busy={pendingId === (module._id || module.moduleKey)}
                disabled={saving && pendingId !== (module._id || module.moduleKey)}
              />
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
};
