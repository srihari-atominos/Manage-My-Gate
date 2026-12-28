import React from 'react';
import { render, renderHook, act } from '@testing-library/react-native';
import { PermissionMatrixGrid } from '../components/PermissionMatrixGrid';
import { useRoleForm } from '../hooks/useRoleForm';
import { isFeatureAllowedForUser } from '../../../utils/rbac';
import { COMMUNITY_DEFAULT_ROLE_PRESETS, ROLE_SCOPE_OPTIONS } from '../roleScopes';

describe('Role Builder — Community Directory & Notes Dynamic Permissions', () => {
  const mockGroupedPermissions = {
    visitor: [{ name: 'visitor:resident' }, { name: 'visitor:guard' }],
    directory: [
      { name: 'directory:read', description: 'Resident and neighbor directory access' },
      { name: 'directory:notes', description: 'Community notes feed, posting, and reactions' },
    ],
  };

  it('1. Renders "Community Directory" group with Community Directory and Community Notes', async () => {
    const handleToggle = jest.fn();
    const handleSelectAll = jest.fn();

    const { getAllByText, getByText } = await render(
      <PermissionMatrixGrid
        groupedPermissions={mockGroupedPermissions}
        selectedIds={['directory:read']}
        onSelectAllGroup={handleSelectAll}
        onTogglePermission={handleToggle}
      />
    );

    expect(getAllByText('Community Directory').length).toBeGreaterThanOrEqual(1);
    expect(getByText('Community Notes')).toBeTruthy();
    expect(getByText('Resident and neighbor directory access')).toBeTruthy();
    expect(getByText('Community notes feed, posting, and reactions')).toBeTruthy();
  });

  it('2. Dynamically gates community_directory and community_notes via isFeatureAllowedForUser', () => {
    // User with directory:read only
    const userWithDirOnly = {
      role: 'Custom Staff',
      permissions: ['directory:read'],
    };
    expect(
      isFeatureAllowedForUser({ id: 'community_directory', permission: 'directory:read' }, userWithDirOnly)
    ).toBe(true);
    expect(
      isFeatureAllowedForUser({ id: 'community_notes', permission: 'directory:notes' }, userWithDirOnly)
    ).toBe(false);

    // User without directory permissions
    const customGuardNoDir = {
      role: 'Custom Guard',
      permissions: ['visitor:guard', 'amenities:scanner', 'amenities:security_logs'],
    };
    expect(
      isFeatureAllowedForUser({ id: 'community_directory', permission: 'directory:read' }, customGuardNoDir)
    ).toBe(false);
    expect(
      isFeatureAllowedForUser({ id: 'community_notes', permission: 'directory:notes' }, customGuardNoDir)
    ).toBe(false);

    // Security Guard with default permissions (including directory & notes, without villas:read)
    const securityGuard = {
      role: 'Security Guard',
      permissions: ['visitor:guard', 'amenities:scanner', 'amenities:security_logs', 'directory:read', 'directory:notes'],
    };
    expect(
      isFeatureAllowedForUser({ id: 'community_directory', permission: 'directory:read' }, securityGuard)
    ).toBe(true);
    expect(
      isFeatureAllowedForUser({ id: 'community_notes', permission: 'directory:notes' }, securityGuard)
    ).toBe(true);
    expect(
      isFeatureAllowedForUser({ id: 'admin_villas', permission: 'villas:read' }, securityGuard)
    ).toBe(false);

    // User with both (e.g. Resident Owner)
    const residentOwner = {
      role: 'Resident Owner',
      permissions: [
        'visitor:resident',
        'amenities:discover',
        'amenities:my_booking',
        'complaints:raise_ticket',
        'complaints:track_requests',
        'notices:active_board',
        'billing:my_invoices',
        'staff:assign_unit',
        'directory:read',
        'directory:notes',
      ],
    };
    expect(
      isFeatureAllowedForUser({ id: 'community_directory', permission: 'directory:read' }, residentOwner)
    ).toBe(true);
    expect(
      isFeatureAllowedForUser({ id: 'community_notes', permission: 'directory:notes' }, residentOwner)
    ).toBe(true);
  });

  it('3. useRoleForm handleSelectAllGroup correctly selects and deselects directory items', async () => {
    const onSave = jest.fn();
    const { result } = await renderHook(() =>
      useRoleForm({
        role: null,
        visible: true,
        onSave,
      })
    );

    // Select all in directory group
    await act(async () => {
      result.current.handleSelectAllGroup(['directory:read', 'directory:notes'], true);
    });
    expect(result.current.selectedPermissions).toContain('directory:read');
    expect(result.current.selectedPermissions).toContain('directory:notes');

    // Deselect directory:read
    await act(async () => {
      result.current.handleTogglePermission('directory:read', false);
    });
    expect(result.current.selectedPermissions).not.toContain('directory:read');
    expect(result.current.selectedPermissions).toContain('directory:notes');
  });

  it('4. Presets export exact expected default roles', () => {
    const presetNames = COMMUNITY_DEFAULT_ROLE_PRESETS.map((p) => p.name);
    expect(presetNames).toContain('Community Admin');
    expect(presetNames).toContain('Resident Owner');
    expect(presetNames).toContain('Resident Tenant');
    expect(presetNames).toContain('Family Member');
    expect(presetNames).toContain('Security Guard');
    expect(presetNames).toContain('Community Staff');
    expect(presetNames).toContain('Household Staff');

    const guardPreset = COMMUNITY_DEFAULT_ROLE_PRESETS.find((p) => p.name === 'Security Guard');
    expect(guardPreset?.permissions).toEqual([
      'visitor:guard',
      'visitor:gate_console',
      'amenities:scanner',
      'amenities:security_logs',
      'directory:read',
      'directory:notes',
    ]);

    const residentOwnerPreset = COMMUNITY_DEFAULT_ROLE_PRESETS.find((p) => p.name === 'Resident Owner');
    expect(residentOwnerPreset?.permissions).not.toContain('users:read');
    expect(residentOwnerPreset?.permissions).not.toContain('notices:polls');

    const familyPreset = COMMUNITY_DEFAULT_ROLE_PRESETS.find((p) => p.name === 'Family Member');
    expect(familyPreset?.permissions).not.toContain('users:read');
    expect(familyPreset?.permissions).not.toContain('notices:polls');
    expect(familyPreset?.permissions).not.toContain('billing:dashboard');

    const adminPreset = COMMUNITY_DEFAULT_ROLE_PRESETS.find((p) => p.name === 'Community Admin');
    expect(adminPreset?.permissions).toContain('visitor:admin');
    expect(adminPreset?.permissions).toContain('directory:read');
    expect(adminPreset?.permissions).toContain('directory:notes');

    const communityStaffPreset = COMMUNITY_DEFAULT_ROLE_PRESETS.find((p) => p.name === 'Community Staff');
    expect(communityStaffPreset?.roleScope).toBe('COMMUNITY_STAFF');
    expect(communityStaffPreset?.isTenantRole).toBe(false);
    expect(communityStaffPreset?.permissions).toEqual([
      'complaints:assignee',
      'directory:read',
      'directory:notes',
    ]);

    const householdStaffPreset = COMMUNITY_DEFAULT_ROLE_PRESETS.find((p) => p.name === 'Household Staff');
    expect(householdStaffPreset?.roleScope).toBe('STAFF');
    expect(householdStaffPreset?.isTenantRole).toBe(true);
    expect(householdStaffPreset?.permissions).toEqual([
      'staff:view_own',
      'complaints:assignee',
      'directory:read',
      'directory:notes',
    ]);

    const communityStaffScope = ROLE_SCOPE_OPTIONS.find((o) => o.value === 'COMMUNITY_STAFF');
    expect(communityStaffScope?.defaultPermissions).toEqual([
      'complaints:assignee',
      'directory:read',
      'directory:notes',
    ]);

    const unitStaffScope = ROLE_SCOPE_OPTIONS.find((o) => o.value === 'STAFF');
    expect(unitStaffScope?.defaultPermissions).toEqual([
      'staff:view_own',
      'complaints:assignee',
      'directory:read',
      'directory:notes',
    ]);
  });
});
