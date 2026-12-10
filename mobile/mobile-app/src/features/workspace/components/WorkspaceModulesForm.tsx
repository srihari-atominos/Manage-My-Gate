import React, { useEffect } from 'react';
import { View, Switch, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '../hooks/useWorkspace';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import FeatureIcon from '@/components/ui/FeatureIcon';
import { WorkspaceModule } from '../store/workspaceSlice';
import { ALL_AVAILABLE_FEATURES } from '../../dashboard/dashboardCatalog';
import { LoadingState } from '@/components/ds/LoadingState';
import { brand, useTheme } from '@/lib/theme';

export const WorkspaceModulesForm = () => {
  const { loadWorkspaceModules, toggleModuleStatus, allModules, loading, saving, error, clearError } = useWorkspace();
  const { isAuthenticated } = useAuth();
  const { colors } = useTheme();
  
  useEffect(() => {
    if (isAuthenticated) {
      loadWorkspaceModules('current');
    }
  }, [isAuthenticated, loadWorkspaceModules]);

  const handleToggle = (module: WorkspaceModule, enabled: boolean) => {
    const targetId = module._id || module.moduleKey;
    if (targetId && !saving) {
      toggleModuleStatus('current', targetId, enabled);
    }
  };

  if (loading && allModules.length === 0) {
    return <LoadingState variant="spinner" label="Loading modules..." className="min-h-[200px]" />;
  }

  return (
    <View className="gap-4 pb-8">
      <View className="px-1">
        <Text className="text-lg font-bold tracking-tight text-foreground" accessibilityRole="header">Active Modules</Text>
        <Text className="mt-1 text-xs font-medium text-muted-foreground">
          Enable or disable high-level features for your community workspace.
        </Text>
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

      <View className="overflow-hidden rounded-3xl bg-card border border-border/60 shadow-sm">
        {allModules.length === 0 && !loading && (
          <View className="items-center p-8">
            <Text className="text-center text-sm font-medium text-muted-foreground">No modules available.</Text>
          </View>
        )}

        {[...allModules]
          .filter(m => !['villas', 'users', 'roles', 'integrations', 'financial_suit', 'financials'].includes(m.moduleKey))
          .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
          .map((module, index) => {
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
          const colorIcon = catalogItem?.colorIcon || colors.info;
          const colorBg = catalogItem?.colorBg || 'bg-info-soft';
          
          return (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleToggle(module, !module.enabled)}
              key={module._id || module.moduleKey} 
              accessibilityRole="switch"
              accessibilityState={{ checked: !!module.enabled, disabled: saving }}
              accessibilityLabel={module.moduleName}
              className={`min-h-[64px] flex-row items-center justify-between px-4 py-3 ${
                index > 0 ? 'border-t border-border/60' : ''
              }`}
            >
              <View className="min-w-0 flex-1 flex-row items-center gap-3 pe-3">
                <View className={`h-11 w-11 shrink-0 items-center justify-center rounded-full ${colorBg}`}>
                  <FeatureIcon iconName={iconName} size={20} color={colorIcon} />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className={`text-sm font-bold ${module.enabled ? 'text-foreground' : 'text-muted-foreground'}`} numberOfLines={1}>
                    {module.moduleName}
                  </Text>
                  <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                    System path: {module.route}
                  </Text>
                </View>
              </View>
              
              <View style={{ pointerEvents: 'none' }}>
                <Switch
                  accessible={false}
                  importantForAccessibility="no-hide-descendants"
                  trackColor={{ false: colors.input, true: colors.primary }}
                  thumbColor={brand.white}
                  ios_backgroundColor={colors.input}
                  value={module.enabled}
                />
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};
