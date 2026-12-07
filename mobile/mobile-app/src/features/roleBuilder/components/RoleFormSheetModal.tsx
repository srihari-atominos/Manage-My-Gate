import React, { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { View, ActivityIndicator, TouchableOpacity, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '../../../../components/ui/BottomSheet';
import { Button } from '../../../../components/ui/button';
import { Icon } from '../../../../components/ui/icon';
import { TextInput } from '../../../../components/forms/TextInput';
import { Checkbox } from '../../../../components/forms/Checkbox';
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
            <Text className="text-xs text-destructive px-1">{errors.permissions.message}</Text>
          ) : null}
          <View className="flex-row gap-3">
          <Button
            variant="outline"
            onPress={onClose}
            className="flex-1 h-12 rounded-xl border border-border bg-background"
            disabled={isSubmitting}
          >
            <Text className="text-sm font-bold text-foreground">Cancel</Text>
          </Button>
          <Button
            variant="default"
            onPress={() => { void handleSubmit(); }}
            className="flex-1 h-12 rounded-xl bg-primary shadow-sm shadow-orange-500/20"
            disabled={isSubmitting}
            loading={isSubmitting}
          >
            <Text className="text-sm font-bold text-white">Save Changes</Text>
          </Button>
          </View>
        </View>
      }
    >
      <View className="gap-3.5 pb-6">
        {/* Preset Archetypes (when creating new role) */}
        {!role && (
          <View className="bg-card border border-border/80 rounded-2xl p-3 shadow-xs gap-2">
            <Text className="text-xs font-bold text-foreground">Community Default Templates</Text>
            <Text className="text-[11px] text-muted-foreground">
              Tap a preset to load its recommended baseline permissions, then customize freely:
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              {COMMUNITY_DEFAULT_ROLE_PRESETS.map((preset) => (
                <TouchableOpacity
                  key={preset.name}
                  onPress={() => applyPreset(preset)}
                  className="px-2.5 py-1 rounded-lg border border-primary/25 bg-primary/10 active:opacity-70"
                >
                  <Text className="text-xs font-semibold text-primary">{preset.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Role Name */}
          <TextInput
            label="Role Name"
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
          <View className="bg-card border border-border/80 rounded-2xl p-3 shadow-xs">
            <Text className="text-xs font-bold text-foreground mb-1">Role Scope & Tenancy Archetype</Text>
            <Text className="text-[11px] text-muted-foreground mb-2.5">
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
                    className={`p-2.5 rounded-xl border flex-row items-center justify-between cursor-pointer ${
                      isSelected ? option.selectedCardClass : 'bg-muted/20 border-border/60 active:bg-muted/40'
                    }`}
                  >
                    <View className="flex-1 me-2 pointer-events-none">
                      <View className="flex-row items-center gap-1.5 flex-wrap">
                        <Text className={`text-xs font-bold ${isSelected ? option.titleClass : 'text-foreground'}`}>
                          {option.label}
                        </Text>
                        <View className={`${option.tagClass} px-1.5 py-0.2 rounded-md`}>
                          <Text className={`text-[9px] font-bold ${option.tagTextClass}`}>{option.tag}</Text>
                        </View>
                      </View>
                      <Text className="text-[10px] text-muted-foreground mt-0.5">{option.description}</Text>
                    </View>
                    <View
                      className={`w-4 h-4 rounded-full border items-center justify-center pointer-events-none ${
                        isSelected ? option.radioClass : 'border-muted-foreground/40'
                      }`}
                    >
                      {isSelected ? <View className="w-1.5 h-1.5 rounded-full bg-white" /> : null}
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
          <View className="border border-border/80 rounded-2xl bg-card p-3 shadow-xs">
            <TouchableOpacity
              onPress={toggleIntegrationDrawer}
              activeOpacity={0.7}
              className="flex-row items-center justify-between"
            >
              <View className="flex-row items-center gap-2.5">
                <View className="p-2 rounded-xl bg-primary/10 border border-primary/20">
                  <Icon as={Plug} size={16} className="text-primary" />
                </View>
                <View>
                  <Text className="text-xs font-bold text-foreground">
                    Integration Hub Connections
                  </Text>
                  <Text className="text-[10px] text-muted-foreground">
                    Bind provider credentials (SMTP, Twilio, Razorpay)
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-1.5">
                <View className="px-2.5 py-0.5 rounded-full bg-primary/15 border border-primary/30">
                  <Text className="text-[10px] font-bold text-primary">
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
              <View className="py-6 items-center justify-center bg-card rounded-2xl border border-border">
                <AppLoader variant="inline" />
                <Text className="text-xs text-muted-foreground mt-2">Loading permissions matrix...</Text>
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
              <Text className="text-xs text-destructive mt-2">{errors.permissions.message}</Text>
            ) : null}
          </View>

        </View>
    </BottomSheet>
  );
};

export default RoleFormSheetModal;
