import React, { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { View, TouchableOpacity, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '../../../../components/ui/BottomSheet';
import { Button } from '../../../../components/ui/button';
import { Icon } from '../../../../components/ui/icon';
import { TextInput } from '../../../../components/forms/TextInput';
import { ToggleSwitch } from '@/components/forms/ToggleSwitch';
import { ChevronDown, ChevronUp, Plug } from 'lucide-react-native';
import { RoleData } from '../services/roleService';
import { useRoleForm } from '../hooks/useRoleForm';
import PermissionMatrixGrid from './PermissionMatrixGrid';
import RoleIntegrationConfigurator from './RoleIntegrationConfigurator';
import { AppLoader } from '@/components/ui/AppLoader';
import { ROLE_SCOPE_OPTIONS, COMMUNITY_DEFAULT_ROLE_PRESETS, CommunityRolePreset } from '../roleScopes';

interface RoleFormSheetModalProps {
  visible: boolean;
  role: RoleData | null;
  permissionsList: any;
  isPermissionsLoading: boolean;
  onClose: () => void;
  onSave: (data: RoleData) => Promise<any>;
  onLoadPermissions: () => void;
}

export const RoleFormSheetModal: React.FC<RoleFormSheetModalProps> = ({
  visible,
  role,
  permissionsList,
  isPermissionsLoading,
  onClose,
  onSave,
  onLoadPermissions,
}) => {
  const allowedPermissions = useSelector((state: any) => state.auth?.user?.permissions || []);
  const {
    handleSubmit,
    errors,
    isSubmitting,
    selectedPermissions,
    isTenantRole,
    roleScope,
    communityOnly,
    handleSelectScope,
    integrationMappings,
    visitorConfig,
    isIntegrationDrawerOpen,
    toggleIntegrationDrawer,
    setValue,
    handleSelectAllGroup,
    handleTogglePermission,
    handleApplyIntegrationMappings,
    handleChangeVisitorConfig,
  } = useRoleForm({ role, visible, onSave, allowedPermissions });

  useEffect(() => {
    if (visible && (!permissionsList || Object.keys(permissionsList).length === 0) && !isPermissionsLoading) {
      onLoadPermissions();
    }
  }, [visible, permissionsList, isPermissionsLoading, onLoadPermissions]);

  const mappedCount = Object.keys(integrationMappings || {}).length;

  const applyPreset = (preset: CommunityRolePreset) => {
    setValue('name', preset.name, { shouldValidate: true, shouldDirty: true });
    setValue('description', preset.description, { shouldValidate: true, shouldDirty: true });
    handleSelectScope(preset.roleScope);
    setValue('isTenantRole', preset.isTenantRole, { shouldValidate: true, shouldDirty: true });
    if (preset.allPermissions) {
      const allPerms: string[] = [];
      Object.values(permissionsList || {}).forEach((group: any) => {
        if (Array.isArray(group)) {
          group.forEach((p: any) => {
            const code = p.name || p.code || p._id;
            if (code) allPerms.push(code);
          });
        }
      });
      setValue('permissions', allPerms, { shouldValidate: true, shouldDirty: true });
    } else if (preset.permissions) {
      setValue('permissions', preset.permissions, { shouldValidate: true, shouldDirty: true });
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={role ? `Edit ${role.name}` : 'New Security Role'}
      footer={
        <View className="gap-2 pt-1">
          {errors.permissions?.message ? (
            <Text accessibilityRole="alert" className="px-1 text-xs font-medium text-danger">{errors.permissions.message}</Text>
          ) : null}
          <View className="flex-row gap-3">
            <Button variant="outline" onPress={onClose} className="flex-1" disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              variant="default"
              onPress={() => void handleSubmit()}
              className="flex-1"
              disabled={isSubmitting}
              loading={isSubmitting}
            >
              Save Changes
            </Button>
          </View>
        </View>
      }
    >
      <View className="gap-4 pb-6">
        {/* Preset Archetypes (when creating new role) */}
        {!role && (
          <View className="gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
            <Text className="text-sm font-bold tracking-tight text-foreground">Community Default Templates</Text>
            <Text className="text-2xs font-medium text-muted-foreground">
              Tap a preset to load its recommended baseline permissions, then customize freely:
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {COMMUNITY_DEFAULT_ROLE_PRESETS.map((preset) => (
                <TouchableOpacity
                  key={preset.name}
                  onPress={() => applyPreset(preset)}
                  accessibilityRole="button"
                  hitSlop={{ top: 4, bottom: 4 }}
                  className="min-h-[2.25rem] justify-center rounded-full bg-secondary px-4 active:opacity-70"
                >
                  <Text className="text-xs font-semibold text-secondary-foreground">{preset.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Role Name */}
          <TextInput
            label="Role Name"
            required
            placeholder="e.g. Branch Manager"
            defaultValue={role?.name || ''}
            error={errors.name?.message}
            onChangeText={(text) => setValue('name', text, { shouldValidate: true })}
          />

          {/* Description */}
          <TextInput
            label="Description"
            placeholder="Enter role description..."
            multiline
            numberOfLines={2}
            defaultValue={role?.description || ''}
            error={errors.description?.message}
            onChangeText={(text) => setValue('description', text, { shouldValidate: true })}
          />

          {/* Scope Archetype Selector: Global, Unit, Community Staff, Unit Staff */}
          <View className="rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
            <Text className="mb-1 text-sm font-bold tracking-tight text-foreground">Role Scope & Tenancy Archetype</Text>
            <Text className="mb-3 text-2xs font-medium text-muted-foreground">
              Choose how this role behaves across community facilities and residential units:
            </Text>

            <View className="gap-2">
              {ROLE_SCOPE_OPTIONS.map((option) => {
                const isSelected = roleScope === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => handleSelectScope(option.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    className={`min-h-[3.25rem] flex-row items-center justify-between rounded-xl border p-3 cursor-pointer ${
                      isSelected ? option.selectedCardClass : 'border-transparent bg-muted active:opacity-80'
                    }`}
                  >
                    <View className="min-w-0 flex-1 me-3 pointer-events-none">
                      <View className="flex-row items-center gap-2 flex-wrap">
                        <Text className={`text-xs font-bold ${isSelected ? option.titleClass : 'text-foreground'}`}>
                          {option.label}
                        </Text>
                        <View className={`${option.tagClass} rounded-md px-2 py-0.5`}>
                          <Text className={`text-micro font-bold ${option.tagTextClass}`}>{option.tag}</Text>
                        </View>
                      </View>
                      <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">{option.description}</Text>
                    </View>
                    <View
                      className={`h-5 w-5 items-center justify-center rounded-full border-[1.5px] pointer-events-none ${
                        isSelected ? option.radioClass : 'border-input bg-card'
                      }`}
                    >
                      {isSelected ? <View className="h-2 w-2 rounded-full bg-card" /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {roleScope === 'COMMUNITY_STAFF' ? (
            <ToggleSwitch
              label="Community only"
              description={
                communityOnly
                  ? 'This role works only for community operations. Residents cannot assign staff with this role to their units.'
                  : 'This role supports both community operations and resident-assigned unit work.'
              }
              value={communityOnly}
              onValueChange={(value) => setValue('communityOnly', value, { shouldValidate: true, shouldDirty: true })}
              disabled={isSubmitting}
            />
          ) : null}

          {/* Integration Hub Drawer Card */}
          <View className="rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
            <TouchableOpacity
              onPress={toggleIntegrationDrawer}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityState={{ expanded: isIntegrationDrawerOpen }}
              className="min-h-touch flex-row items-center justify-between gap-2"
            >
              <View className="min-w-0 flex-1 flex-row items-center gap-3">
                <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                  <Icon as={Plug} size={20} className="text-primary" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="text-sm font-bold tracking-tight text-foreground">
                    Integration Hub Connections
                  </Text>
                  <Text className="text-2xs font-medium text-muted-foreground">
                    Bind provider credentials (SMTP, Twilio, Razorpay)
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-2">
                <View className="rounded-full bg-secondary px-3 py-1">
                  <Text className="text-2xs font-bold text-secondary-foreground">
                    {mappedCount} Mapped
                  </Text>
                </View>
                {isIntegrationDrawerOpen ? (
                  <Icon as={ChevronUp} size={16} className="text-muted-foreground" />
                ) : (
                  <Icon as={ChevronDown} size={16} className="text-muted-foreground" />
                )}
              </View>
            </TouchableOpacity>

            {/* Embedded Integration Configurator */}
            {isIntegrationDrawerOpen && (
              <RoleIntegrationConfigurator
                isOpen={isIntegrationDrawerOpen}
                onClose={toggleIntegrationDrawer}
                mappings={integrationMappings}
                onApply={handleApplyIntegrationMappings}
              />
            )}
          </View>

          {/* Granular Permissions Section */}
          <View className="mt-1">
            {isPermissionsLoading ? (
              <View className="items-center justify-center rounded-2xl border border-border/60 bg-card py-6">
                <AppLoader variant="inline" />
                <Text className="mt-2 text-xs font-medium text-muted-foreground">Loading permissions matrix...</Text>
              </View>
            ) : (
              <PermissionMatrixGrid
                groupedPermissions={permissionsList}
                selectedIds={selectedPermissions}
                onSelectAllGroup={handleSelectAllGroup}
                onTogglePermission={handleTogglePermission}
                visitorConfig={visitorConfig}
                onChangeVisitorConfig={handleChangeVisitorConfig}
              />
            )}
            {errors.permissions?.message ? (
              <Text accessibilityRole="alert" className="mt-2 text-xs font-medium text-danger">{errors.permissions.message}</Text>
            ) : null}
          </View>

        </View>
    </BottomSheet>
  );
};

export default RoleFormSheetModal;
