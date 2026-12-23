/**
 * Seeds "Mahaveer Community" with naveen12rvb2022@gmail.com as its Community Admin.
 *
 * Additive and safe to run against a database that already holds other communities: it
 * creates only its own organization, roles, workspace, units and membership, and deletes
 * nothing. If the community or the user is already present it stops and reports, rather
 * than overwriting anything.
 *
 * Run from the backend folder:
 *   node src/scripts/seed_mahaveer_community.mjs
 */
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const MONGO_URI = process.env.MONGODB_URI;

import Organization from '../features/organization/organization.model.js';
import Workspace from '../features/workspace/workspace.model.js';
import User from '../features/user/user.model.js';
import Role from '../features/role/role.model.js';
import Villa from '../features/villa/villa.model.js';
import OrgMembership from '../features/orgMembership/orgMembership.model.js';
import Permission from '../features/permission/permission.model.js';
import RolePermission from '../features/rolePermission/rolePermission.model.js';
import { DEFAULT_MODULES } from '../features/workspace/workspace.service.js';

const ORG_NAME = 'Mahaveer Community';
const ADMIN_EMAIL = 'naveen12rvb2022@gmail.com';
const ADMIN_NAME = 'Naveen';
const ADMIN_PHONE = '+919000000101';
const ADMIN_PASSWORD = 'Password@123';

// Resident grants, kept in step with the Role Builder keys the mobile client resolves.
const RESIDENT_PERMISSIONS = [
  'visitor:resident',
  'villas:read',
  'amenities:discover',
  'amenities:my_booking',
  'amenities:wallet',
  'complaints:raise_ticket',
  'complaints:track_requests',
  'notices:active_board',
  'notices:polls',
  'billing:my_dues',
  'billing:my_invoices',
  'billing:action_center',
  'directory:read',
  'directory:notes',
];

const GUARD_PERMISSIONS = [
  'visitor:guard',
  'visitor:gate_console',
  'villas:read',
  'amenities:scanner',
  'amenities:security_logs',
  'complaints:raise_ticket',
  'complaints:track_requests',
  'directory:read',
];

async function seed() {
  if (!MONGO_URI) throw new Error('MONGODB_URI is not set — check backend/.env');
  console.log(`[SEED] Connecting: ${MONGO_URI.replace(/:\/\/([^:]+):[^@]+@/, '://$1:***@')}`);
  await mongoose.connect(MONGO_URI);
  console.log('[SEED] Connected.');

  // --- Guard rails: never overwrite what is already there ---------------------
  const existingOrg = await Organization.findOne({ name: ORG_NAME });
  if (existingOrg) {
    throw new Error(`"${ORG_NAME}" already exists (${existingOrg._id}). Nothing was changed.`);
  }
  const existingUser = await User.findOne({ email: ADMIN_EMAIL });
  if (existingUser) {
    throw new Error(`User ${ADMIN_EMAIL} already exists (${existingUser._id}). Nothing was changed.`);
  }

  // --- 1. Organization --------------------------------------------------------
  const org = await Organization.create({
    name: ORG_NAME,
    status: 'Active',
    organizationType: 'Residential',
    allowedFeatures: ['billing', 'villas', 'visitor', 'complaints', 'amenities', 'notices', 'staff', 'directory'],
    isPlatform: false,
  });
  console.log(`[SEED] Organization: ${org.name} (${org._id})`);

  // --- 2. Roles ---------------------------------------------------------------
  const [roleAdmin, roleOwner, roleTenant, roleGuard] = await Promise.all([
    Role.create({ name: 'Community Admin', orgId: org._id, description: 'Full administrative access to the community', isTenantRole: false, roleScope: 'GLOBAL' }),
    Role.create({ name: 'Resident Owner', orgId: org._id, description: 'Owner residing in the community', isTenantRole: true, roleScope: 'UNIT' }),
    Role.create({ name: 'Resident Tenant', orgId: org._id, description: 'Tenant renting a home in the community', isTenantRole: true, roleScope: 'UNIT' }),
    Role.create({ name: 'Security Guard', orgId: org._id, description: 'Gate security and access control', isTenantRole: false, roleScope: 'GLOBAL' }),
  ]);
  console.log('[SEED] Roles: Community Admin, Resident Owner, Resident Tenant, Security Guard');

  // --- 3. Role permissions ----------------------------------------------------
  const allPermissions = await Permission.find({});
  if (allPermissions.length === 0) {
    throw new Error('No permissions in the database — run the permission seed first, or the admin will see an empty app.');
  }
  const byName = new Map(allPermissions.map((p) => [p.name, p._id]));
  const mappings = [];

  // Community Admin holds every permission in the catalogue.
  for (const perm of allPermissions) mappings.push({ roleId: roleAdmin._id, permissionId: perm._id });

  const grant = (roleId, names) => {
    const missing = [];
    for (const name of names) {
      const id = byName.get(name);
      if (id) mappings.push({ roleId, permissionId: id });
      else missing.push(name);
    }
    return missing;
  };

  const missingResident = grant(roleOwner._id, RESIDENT_PERMISSIONS);
  grant(roleTenant._id, RESIDENT_PERMISSIONS);
  const missingGuard = grant(roleGuard._id, GUARD_PERMISSIONS);

  await RolePermission.insertMany(mappings);
  console.log(`[SEED] Mapped ${mappings.length} role-permission rows (admin holds all ${allPermissions.length}).`);
  if (missingResident.length) console.warn(`[SEED] Resident keys absent from catalogue: ${missingResident.join(', ')}`);
  if (missingGuard.length) console.warn(`[SEED] Guard keys absent from catalogue: ${missingGuard.join(', ')}`);

  // --- 4. Admin user ----------------------------------------------------------
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, await bcrypt.genSalt(10));
  const adminUser = await User.create({
    email: ADMIN_EMAIL,
    username: 'naveen12rvb2022',
    password: passwordHash,
    name: ADMIN_NAME,
    phone: ADMIN_PHONE,
    status: 'Active',
    emailVerified: true,
    roles: [roleAdmin._id],
    residencyType: 'None',
  });
  console.log(`[SEED] Admin user: ${adminUser.email} (${adminUser._id})`);

  // --- 5. A few units, so the community is not empty on first open ------------
  const villas = await Villa.insertMany(
    ['A-101', 'A-102', 'A-103'].map((unitNumber) => ({
      orgId: org._id,
      unitNumber,
      blockOrBuilding: 'Block A',
      type: 'Apartment',
      status: 'Vacant',
      residents: [],
    }))
  );
  console.log(`[SEED] Units: ${villas.map((v) => v.unitNumber).join(', ')}`);

  // --- 6. Membership ----------------------------------------------------------
  await OrgMembership.create({
    userId: adminUser._id,
    orgId: org._id,
    roleId: roleAdmin._id,
    roleIds: [roleAdmin._id],
    villaId: null,
    units: [],
    status: 'Active',
    residentType: 'None',
  });
  console.log('[SEED] Membership: admin -> Mahaveer Community');

  // --- 7. Workspace -----------------------------------------------------------
  const workspace = await Workspace.create({
    workspaceName: `${ORG_NAME} Workspace`,
    name: `${ORG_NAME} Workspace`,
    organizationId: org._id,
    organizationName: org.name,
    status: 'Active',
    createdBy: adminUser._id,
    modules: DEFAULT_MODULES,
  });
  console.log(`[SEED] Workspace: ${workspace.workspaceName} (${workspace._id})`);

  console.log('\n[SEED] Done.');
  console.log(`       Community : ${ORG_NAME}`);
  console.log(`       Admin     : ${ADMIN_EMAIL}`);
  console.log(`       Password  : ${ADMIN_PASSWORD}  (email OTP also works)`);
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error(`[SEED] Failed: ${err.message}`);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
