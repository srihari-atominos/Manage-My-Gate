import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import path from 'path';
import permissionService from '../features/permission/permission.services.js';
import roleService from '../features/role/role.services.js';
import rolePermissionService from '../features/rolePermission/rolePermission.services.js';
import userService from '../features/user/user.services.js';
import logger from './logger.utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Reads permissions.json, syncs all permission entries to MongoDB,
 * maps all permissions to the 'Super Admin' role, and bootstraps a Super Admin user.
 */
export const syncPermissions = async () => {
  try {
    logger.info('Starting permission synchronization and Super Admin bootstrapping...');

    // 1. Read the permissions.json list
    const permissionsPath = path.resolve(__dirname, '../config/permissions.json');
    const fileData = await readFile(permissionsPath, 'utf8');
    // JSON.parse does not accept a UTF-8 BOM. Strip it so a file saved by
    // Windows editors cannot prevent permission synchronization at startup.
    const features = JSON.parse(fileData.replace(/^\uFEFF/, ''));

    // 2. Upsert permissions
    const upsertedPermissions = [];
    for (const item of features) {
      const { feature, actions } = item;
      for (const action of actions) {
        const permission = await permissionService.upsertPermission(feature, action);
        upsertedPermissions.push(permission);
      }
    }
    // 2b. Clean up deleted/obsolete permissions in database
    const PermissionModel = (await import('../features/permission/permission.model.js')).default;
    const RolePermissionModel = (await import('../features/rolePermission/rolePermission.model.js')).default;
    const upsertedIds = upsertedPermissions.map(p => p._id);
    const deletedPermissions = await PermissionModel.find({ _id: { $nin: upsertedIds } });
    if (deletedPermissions.length > 0) {
      const deletedIds = deletedPermissions.map(p => p._id);
      await RolePermissionModel.deleteMany({ permissionId: { $in: deletedIds } });
      await PermissionModel.deleteMany({ _id: { $in: deletedIds } });
      logger.info(`Removed ${deletedPermissions.length} obsolete permissions from database.`);
    }

    logger.info(`Synced ${upsertedPermissions.length} permissions successfully in database.`);

    // 3. Ensure default Platform Organization exists
    const Organization = (await import('../features/organization/organization.model.js')).default;
    let platformOrg = await Organization.findOne({ isPlatform: true });
    if (!platformOrg) {
      platformOrg = await Organization.create({
        name: 'System Platform',
        isPlatform: true,
        status: 'Active',
        organizationType: 'Other',
      });
      logger.info(`Bootstrapped platform Organization: "System Platform" with ID: ${platformOrg._id}`);
    }

    // 4. Ensure Platform Super Admin Role exists for the platform workspace
    let superAdminRole = await roleService.getRoleByName('Platform Super Admin', platformOrg._id);
    if (!superAdminRole) {
      superAdminRole = await roleService.getRoleByName('Super Admin', platformOrg._id);
      if (!superAdminRole) {
        superAdminRole = await roleService.createRole({
          name: 'Platform Super Admin',
          description: 'System-wide Super Administrator role with full access permissions.',
          orgId: platformOrg._id,
        });
        logger.info('Created "Platform Super Admin" role.');
      }
    }

    // 5. Platform Super Admin always holds every system permission, including
    //    permissions added in later releases, so the role builder shows all ON.
    const existingPerms = await rolePermissionService.getPermissionsByRoleId(superAdminRole._id, superAdminRole.orgId);
    const allPermissionIds = upsertedPermissions.map((p) => p._id.toString());
    const heldIds = new Set(
      (existingPerms || []).map((p) => String(p?.permissionId?._id || p?.permissionId || p?._id || p))
    );
    const missing = allPermissionIds.filter((id) => !heldIds.has(id));
    if (missing.length > 0) {
      await rolePermissionService.updateRolePermissions(superAdminRole._id.toString(), allPermissionIds);
      logger.info(`Granted ${missing.length} missing permission(s) to the "Platform Super Admin" role (all permissions ON).`);
    } else {
      logger.info('Platform Super Admin role already holds every system permission.');
    }

    // 6. Bootstrap default Super Admin user using env credentials
    const adminEmail = (process.env.SUPER_ADMIN_EMAIL || 'admin@enterprise.com').trim().toLowerCase();
    const adminUsername = (process.env.SUPER_ADMIN_USERNAME || 'superadmin').trim();
    const adminPassword = process.env.SUPER_ADMIN_PASSWORD || 'SuperAdminPwd@123!';
    const adminPhone = (process.env.SUPER_ADMIN_PHONE || '+919999999999').trim();

    const { hashPassword } = await import('./crypto.utils.js');
    const User = (await import('../features/user/user.model.js')).default;

    let userByEmail = await User.findOne({ email: adminEmail });
    let userByUsername = await User.findOne({ username: adminUsername });

    let targetUser = userByUsername || userByEmail;

    // Remove conflicting second document if email and username belong to two different documents
    if (userByEmail && userByUsername && userByEmail._id.toString() !== userByUsername._id.toString()) {
      await User.deleteOne({ _id: userByEmail._id });
      targetUser = userByUsername;
    }

    if (!targetUser) {
      targetUser = await userService.createUser({
        email: adminEmail,
        username: adminUsername,
        password: adminPassword,
        phone: adminPhone,
        phoneVerified: true,
        status: 'Active',
        roles: [superAdminRole._id],
      });
      logger.info(`Successfully bootstrapped default Super Admin user: email="${adminEmail}", username="${adminUsername}", phone="${adminPhone}"`);
    } else {
      const hashedPassword = await hashPassword(adminPassword);
      await User.updateOne(
        { _id: targetUser._id },
        { 
          email: adminEmail,
          username: adminUsername,
          password: hashedPassword, 
          phone: adminPhone,
          phoneVerified: true,
          status: 'Active', 
          $addToSet: { roles: superAdminRole._id }
        }
      );
      targetUser.status = 'Active';
      targetUser.phone = adminPhone;
      targetUser.phoneVerified = true;
      logger.info(`Updated existing Super Admin user credentials: email="${adminEmail}", username="${adminUsername}", phone="${adminPhone}"`);
    }

    // 7. Link Super Admin user to the Platform organization
    const OrgMembership = (await import('../features/orgMembership/orgMembership.model.js')).default;
    let membership = await OrgMembership.findOne({ userId: targetUser._id, orgId: platformOrg._id });
    if (!membership) {
      await OrgMembership.create({
        userId: targetUser._id,
        orgId: platformOrg._id,
        roleIds: [superAdminRole._id],
        roleId: superAdminRole._id,
        status: 'Active',
      });
      logger.info('Linked Super Admin user to the Platform organization with Platform Super Admin role.');
    } else if (membership.status !== 'Active') {
      membership.status = 'Active';
      await membership.save();
      logger.info('Updated existing Super Admin user membership status to Active.');
    }

    // 6.5 Self-healing: Ensure all existing 'Community Admin' roles get their designated administrative baseline permissions mapped
    const COMMUNITY_ADMIN_BASELINE_PERMISSIONS = [
      'users:create', 'users:read', 'users:update', 'users:delete',
      'roles:create', 'roles:read', 'roles:update', 'roles:delete',
      'villas:create', 'villas:read', 'villas:update', 'villas:delete',
      'integrations:create', 'integrations:read', 'integrations:update', 'integrations:delete',
      'amenities:dashboard', 'amenities:admin_calendar', 'amenities:booking_queue', 'amenities:ledgers',
      'amenities:master', 'amenities:maintenance', 'amenities:settings',
      'amenities:discover', 'amenities:my_booking', 'amenities:wallet',
      'amenities:scanner', 'amenities:security_logs',
      'complaints:view', 'complaints:create', 'complaints:update', 'complaints:delete',
      'complaints:assign', 'complaints:dashboard', 'complaints:reports',
      'complaints:calendar', 'complaints:settings', 'complaints:comments',
      'complaints:timeline', 'complaints:export', 'complaints:analytics',
      'complaints:staff', 'complaints:raise_ticket', 'complaints:track_requests',
      'complaints:complaint_management', 'complaints:assignee',
      'visitor:admin', 'visitor:resident', 'visitor:guard',
      'visitor:admin_console', 'visitor:community_passes', 'visitor:blocklist', 'visitor:security_logs', 'visitor:gate_console',
      'visitor:guest_pass', 'visitor:group_visit', 'visitor:cab_auto', 'visitor:delivery', 'visitor:service_staff',
      'notices:active_board', 'notices:polls', 'notices:manage_notices',
      'polls:read', 'polls:create', 'polls:update', 'polls:delete', 'polls:publish',
      'polls:vote', 'polls:view_voters', 'polls:close', 'polls:export',
      'billing:assessments', 'billing:ledger', 'billing:my_invoices', 'billing:action_center', 'billing:view_expense', 'billing:create_expense', 'billing:record_expense_payment', 'billing:reconcile_expense_payment',
      'workspaces:create', 'workspaces:read', 'workspaces:update', 'workspaces:delete',
      'staff:view', 'staff:manage', 'staff:assign_unit', 'staff:attendance',
      'directory:read', 'directory:notes',
    ];

    const RoleModel = (await import('../features/role/role.model.js')).default;
    const communityAdminRoles = await RoleModel.find({ name: 'Community Admin' });
    const baselinePermissions = await PermissionModel.find({ name: { $in: COMMUNITY_ADMIN_BASELINE_PERMISSIONS } });

    for (const role of communityAdminRoles) {
      const existingMappingsCount = await RolePermissionModel.countDocuments({ roleId: role._id });
      if (existingMappingsCount === 0) {
        for (const perm of baselinePermissions) {
          await RolePermissionModel.create({
            roleId: role._id,
            permissionId: perm._id,
          });
        }
        rolePermissionService.cache.delete(role._id.toString());
        logger.info(`Initialized role "${role.name}" (${role._id}) with baseline permissions.`);
      } else {
        logger.info(`Role "${role.name}" (${role._id}) already has custom permissions (${existingMappingsCount}). Skipping auto-sync to preserve edits.`);
      }
    }

    // 6.5b Ensure all Community Admin roles possess the baseline staff permissions
    const staffBaselinePerms = await PermissionModel.find({
      name: { $in: ['staff:view', 'staff:manage', 'staff:assign_unit', 'staff:attendance'] },
    });
    for (const role of communityAdminRoles) {
      for (const sp of staffBaselinePerms) {
        const hasPerm = await RolePermissionModel.findOne({ roleId: role._id, permissionId: sp._id });
        if (!hasPerm) {
          await RolePermissionModel.create({ roleId: role._id, permissionId: sp._id });
          rolePermissionService.cache.delete(role._id.toString());
          logger.info(`Backfilled "${sp.name}" to Community Admin role (${role._id}).`);
        }
      }
    }

    // 6.5b Self-healing: every community gets the default "Family Member" role.
    // Communities created before it was added to the defaults never received it.
    // Its baseline permissions are seeded by step 6.5c below.
    const communityOrgIds = await RoleModel.distinct('orgId', { name: 'Resident Owner', orgId: { $ne: null } });
    for (const orgId of communityOrgIds) {
      const hasFamily = await RoleModel.exists({ orgId, name: 'Family Member' });
      if (!hasFamily) {
        try {
          await roleService.createRole({
            name: 'Family Member',
            description: 'Family member of a resident.',
            orgId,
            isTenantRole: true,
          });
          logger.info(`Self-healed missing default "Family Member" role for community ${orgId}.`);
        } catch (err) {
          logger.warn(`Could not create default "Family Member" role for community ${orgId}: ${err.message}`);
        }
      }
    }

    // 6.5c Self-healing: Ensure default resident, tenant, family and staff roles possess their baseline permissions
    const { DEFAULT_ROLE_PERMISSIONS } = await import('../features/organization/defaultRolePermissions.js');
    for (const [roleName, defaultPermList] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      const targetRoles = await RoleModel.find({ name: roleName });
      if (!targetRoles.length) continue;
      const permsToEnsure = await PermissionModel.find({ name: { $in: defaultPermList } });
      for (const role of targetRoles) {
        for (const p of permsToEnsure) {
          const hasMapping = await RolePermissionModel.findOne({ roleId: role._id, permissionId: p._id });
          if (!hasMapping) {
            await RolePermissionModel.create({ roleId: role._id, permissionId: p._id });
            rolePermissionService.cache.delete(role._id.toString());
            logger.info(`Self-healed baseline permission "${p.name}" to role "${role.name}" (${role._id}).`);
          }
        }
      }
    }

    // 6.6 Self-healing: tenant (resident) roles must never hold admin-only permissions.
    // Communities created before this fix were seeded with `amenities:amenities` on
    // Resident Owner / Resident Tenant, which unlocked facility and maintenance admin APIs.
    const { TENANT_FORBIDDEN_PERMISSIONS } = await import('../features/organization/defaultRolePermissions.js');
    const forbiddenPerms = await PermissionModel.find({ name: { $in: TENANT_FORBIDDEN_PERMISSIONS } });
    if (forbiddenPerms.length) {
      const tenantRoles = await RoleModel.find({ isTenantRole: true }, { _id: 1, name: 1 });
      const tenantRoleIds = tenantRoles.map((r) => r._id);
      const removal = await RolePermissionModel.deleteMany({
        roleId: { $in: tenantRoleIds },
        permissionId: { $in: forbiddenPerms.map((p) => p._id) },
      });
      if (removal.deletedCount > 0) {
        tenantRoleIds.forEach((id) => rolePermissionService.cache.delete(id.toString()));
        logger.info(`Self-healed ${removal.deletedCount} admin-only permission grant(s) off tenant roles.`);
      }
    }

    // 6.6b Self-healing: Clean up legacy unwanted permissions on default roles from previous seeds
    const guardRoles = await RoleModel.find({ name: 'Security Guard' }, { _id: 1 });
    if (guardRoles.length) {
      const guardUnwantedPerms = await PermissionModel.find({ name: { $in: ['villas:read', 'users:read'] } }, { _id: 1 });
      if (guardUnwantedPerms.length) {
        await RolePermissionModel.deleteMany({
          roleId: { $in: guardRoles.map((r) => r._id) },
          permissionId: { $in: guardUnwantedPerms.map((p) => p._id) },
        });
      }
      const visitorSecurityLogPerm = await PermissionModel.findOne({ name: 'visitor:security_logs' }, { _id: 1 });
      if (visitorSecurityLogPerm) {
        for (const guardRole of guardRoles) {
          await RolePermissionModel.updateOne(
            { roleId: guardRole._id, permissionId: visitorSecurityLogPerm._id },
            { $setOnInsert: { roleId: guardRole._id, permissionId: visitorSecurityLogPerm._id } },
            { upsert: true }
          );
          rolePermissionService.cache.delete(guardRole._id.toString());
        }
      }
    }

    const residentRoles = await RoleModel.find({ name: { $in: ['Resident Owner', 'Resident Tenant', 'Family Member'] } }, { _id: 1 });
    if (residentRoles.length) {
      const residentUnwantedPerms = await PermissionModel.find({ name: { $in: ['users:read', 'notices:polls'] } }, { _id: 1 });
      if (residentUnwantedPerms.length) {
        await RolePermissionModel.deleteMany({
          roleId: { $in: residentRoles.map((r) => r._id) },
          permissionId: { $in: residentUnwantedPerms.map((p) => p._id) },
        });
      }
    }

    const familyRoles = await RoleModel.find({ name: 'Family Member' }, { _id: 1 });
    if (familyRoles.length) {
      const familyUnwantedPerms = await PermissionModel.find({ name: { $in: ['billing:dashboard', 'billing:community_finance'] } }, { _id: 1 });
      if (familyUnwantedPerms.length) {
        await RolePermissionModel.deleteMany({
          roleId: { $in: familyRoles.map((r) => r._id) },
          permissionId: { $in: familyUnwantedPerms.map((p) => p._id) },
        });
      }
    }

    // 6.7 Self-healing: Ensure existing memberships missing a status field get defaulted to 'Active'
    const OrgMembershipModel = (await import('../features/orgMembership/orgMembership.model.js')).default;
    await OrgMembershipModel.updateMany({ $or: [{ status: { $exists: false } }, { status: null }, { status: '' }] }, { $set: { status: 'Active' } });
    logger.info('Self-healed memberships with missing status to "Active".');

    // 6.8 Self-healing: Ensure all existing workspaces have all default modules backfilled
    const WorkspaceModel = (await import('../features/workspace/workspace.model.js')).default;
    const workspacesList = await WorkspaceModel.find({});
    const { DEFAULT_MODULES } = await import('../features/workspace/workspace.service.js');
    
    const LEGACY_MODULE_KEYS = ['villas', 'users', 'roles', 'integrations', 'financial_suit', 'financials'];
    for (const ws of workspacesList) {
      let modified = false;
      if (!ws.modules) {
        ws.modules = [];
      }
      if (ws.modules.some(m => LEGACY_MODULE_KEYS.includes(m.moduleKey))) {
        ws.modules = ws.modules.filter(m => !LEGACY_MODULE_KEYS.includes(m.moduleKey));
        modified = true;
      }
      for (const defaultMod of DEFAULT_MODULES) {
        const hasModule = ws.modules.some(m => m.moduleKey === defaultMod.moduleKey);
        if (!hasModule) {
          ws.modules.push({ ...defaultMod });
          modified = true;
        }
      }
      if (modified) {
        await ws.save({ validateBeforeSave: false });
        logger.info(`Self-healed workspace "${ws.workspaceName}" (${ws._id}) by updating module array.`);
      }
    }

    // 6.9 Self-healing: Ensure platform orgs or unassigned orgs have initial feature keys
    const OrganizationModel = (await import('../features/organization/organization.model.js')).default;
    const orgsList = await OrganizationModel.find({});
    const defaultFeatureKeys = DEFAULT_MODULES.map(m => m.moduleKey);
    
    for (const org of orgsList) {
      org.allowedFeatures = Array.from(new Set([...(org.allowedFeatures || []), ...defaultFeatureKeys, 'staff']));
      await org.save({ validateBeforeSave: false });
      logger.info(`Self-healed organization "${org.name}" (${org._id}) allowedFeatures.`);
    }

    // 6.10 Self-healing: Ensure all occupied units with no residents are marked as 'Vacant'
    const VillaModel = (await import('../features/villa/villa.model.js')).default;
    const occupiedVillasWithNoResidents = await VillaModel.find({
      status: 'Occupied',
      $or: [
        { residents: { $size: 0 } },
        { residents: { $exists: false } }
      ]
    });
    for (const villa of occupiedVillasWithNoResidents) {
      villa.status = 'Vacant';
      villa.primaryResidentId = null;
      villa.ownerId = null;
      await villa.save({ validateBeforeSave: false });
      logger.info(`Self-healed unit "${villa.unitNumber}" (${villa._id}) to "Vacant" since it has no residents.`);
    }

    logger.info('Permission synchronization and Super Admin bootstrapping finished successfully.');
  } catch (error) {
    logger.error('Failed to synchronize permissions and bootstrap Super Admin user:', error);
    throw error;
  }
};

export default syncPermissions;


