import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import path from 'path';
import { DEFAULT_ROLE_PERMISSIONS, TENANT_FORBIDDEN_PERMISSIONS } from '../src/features/organization/defaultRolePermissions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test('permissions.json registers directory:read and directory:notes', async () => {
  const permissionsPath = path.resolve(__dirname, '../src/config/permissions.json');
  const fileData = await readFile(permissionsPath, 'utf8');
  const catalog = JSON.parse(fileData.replace(/^\uFEFF/, ''));
  const directoryFeature = catalog.find((f) => f.feature === 'directory');

  assert.ok(directoryFeature, 'directory feature must be registered in permissions.json');
  assert.ok(directoryFeature.actions.includes('read'), 'directory feature must support read action');
  assert.ok(directoryFeature.actions.includes('notes'), 'directory feature must support notes action');
});

test('DEFAULT_ROLE_PERMISSIONS contains exact permissions for Community Admin', () => {
  const perms = DEFAULT_ROLE_PERMISSIONS['Community Admin'];
  assert.ok(perms, 'Community Admin must be defined');

  assert.ok(perms.includes('visitor:admin'), 'Community Admin must have visitor:admin');
  assert.ok(perms.includes('directory:read'), 'Community Admin must have directory:read');
  assert.ok(perms.includes('directory:notes'), 'Community Admin must have directory:notes');
});

test('DEFAULT_ROLE_PERMISSIONS contains exact permissions for Resident Owner', () => {
  const perms = DEFAULT_ROLE_PERMISSIONS['Resident Owner'];
  assert.ok(perms, 'Resident Owner must be defined');

  // Visitor Management
  assert.ok(perms.includes('visitor:resident'), 'Resident Owner must have visitor:resident');
  // Amenities
  assert.ok(perms.includes('amenities:discover'), 'Resident Owner must have amenities:discover');
  assert.ok(perms.includes('amenities:my_booking'), 'Resident Owner must have amenities:my_booking');
  // Complaints & Helpdesk
  assert.ok(perms.includes('complaints:raise_ticket'), 'Resident Owner must have complaints:raise_ticket');
  assert.ok(perms.includes('complaints:track_requests'), 'Resident Owner must have complaints:track_requests');
  // Notice boards & Polls
  assert.ok(perms.includes('notices:active_board'), 'Resident Owner must have notices:active_board (Resident Feed)');
  assert.ok(perms.includes('notices:manage_notices'), 'Resident Owner must have notices:manage_notices (Manage Engagement)');
  // Notice board community enhancement (notices:polls) & user management (users:read) must NOT be selected by default
  assert.ok(!perms.includes('notices:polls'), 'Resident Owner must NOT have notices:polls by default');
  assert.ok(!perms.includes('users:read'), 'Resident Owner must NOT have users:read by default');
  // Finance & billing
  assert.ok(perms.includes('billing:my_invoices'), 'Resident Owner must have billing:my_invoices');
  // Staff management
  assert.ok(perms.includes('staff:assign_unit'), 'Resident Owner must have staff:assign_unit (Unit Allocation)');
  // Community directory & notes
  assert.ok(perms.includes('directory:read'), 'Resident Owner must have directory:read (Community Directory)');
  assert.ok(perms.includes('directory:notes'), 'Resident Owner must have directory:notes (Community Notes)');
});

test('DEFAULT_ROLE_PERMISSIONS contains exact permissions for Resident Tenant', () => {
  const perms = DEFAULT_ROLE_PERMISSIONS['Resident Tenant'];
  assert.ok(perms, 'Resident Tenant must be defined');

  assert.ok(perms.includes('visitor:resident'));
  assert.ok(perms.includes('amenities:discover'));
  assert.ok(perms.includes('amenities:my_booking'));
  assert.ok(perms.includes('complaints:raise_ticket'));
  assert.ok(perms.includes('complaints:track_requests'));
  assert.ok(perms.includes('notices:active_board'));
  assert.ok(perms.includes('notices:manage_notices'));
  assert.ok(!perms.includes('notices:polls'), 'Resident Tenant must NOT have notices:polls by default');
  assert.ok(!perms.includes('users:read'), 'Resident Tenant must NOT have users:read by default');
  assert.ok(perms.includes('billing:my_invoices'));
  assert.ok(perms.includes('staff:assign_unit'));
  assert.ok(perms.includes('directory:read'));
  assert.ok(perms.includes('directory:notes'));
});

test('DEFAULT_ROLE_PERMISSIONS contains exact permissions for Family Member', () => {
  const perms = DEFAULT_ROLE_PERMISSIONS['Family Member'];
  assert.ok(perms, 'Family Member must be defined');

  assert.ok(perms.includes('visitor:resident'));
  assert.ok(perms.includes('amenities:discover'));
  assert.ok(perms.includes('amenities:my_booking'));
  assert.ok(perms.includes('complaints:raise_ticket'));
  assert.ok(perms.includes('complaints:track_requests'));
  assert.ok(perms.includes('notices:active_board'));
  assert.ok(perms.includes('notices:manage_notices'));
  assert.ok(!perms.includes('notices:polls'), 'Family Member must NOT have notices:polls by default');
  assert.ok(!perms.includes('users:read'), 'Family Member must NOT have users:read by default');
  assert.ok(!perms.includes('billing:dashboard'), 'Family Member must NOT have billing:dashboard (Community Finance)');
  assert.ok(perms.includes('billing:my_invoices'));
  assert.ok(perms.includes('staff:assign_unit'));
  assert.ok(perms.includes('directory:read'));
  assert.ok(perms.includes('directory:notes'));
});

test('DEFAULT_ROLE_PERMISSIONS contains exact permissions for Security Guard', () => {
  const perms = DEFAULT_ROLE_PERMISSIONS['Security Guard'];
  assert.ok(perms, 'Security Guard must be defined');

  assert.ok(perms.includes('visitor:guard'), 'Security Guard must have visitor:guard scanner');
  assert.ok(perms.includes('amenities:scanner'), 'Security Guard must have amenities:scanner');
  assert.ok(perms.includes('amenities:security_logs'), 'Security Guard must have amenities:security_logs');
  // Security Guard unit management and user management read removed
  assert.ok(!perms.includes('villas:read'), 'Security Guard must NOT have villas:read by default');
  assert.ok(!perms.includes('users:read'), 'Security Guard must NOT have users:read by default');

  // Security Guard HAS community directory and notes
  assert.ok(perms.includes('directory:read'), 'Security Guard must have directory:read');
  assert.ok(perms.includes('directory:notes'), 'Security Guard must have directory:notes');
  assert.ok(!perms.includes('visitor:resident'), 'Security Guard must NOT have visitor:resident');
});

test('DEFAULT_ROLE_PERMISSIONS contains exact permissions for Community Staff', () => {
  const perms = DEFAULT_ROLE_PERMISSIONS['Community Staff'];
  assert.ok(perms, 'Community Staff must be defined');

  assert.ok(perms.includes('complaints:assignee'), 'Community Staff must have complaints:assignee');
  assert.ok(perms.includes('directory:read'), 'Community Staff must have directory:read');
  assert.ok(perms.includes('directory:notes'), 'Community Staff must have directory:notes');
});

test('DEFAULT_ROLE_PERMISSIONS contains exact permissions for Household Staff', () => {
  const perms = DEFAULT_ROLE_PERMISSIONS['Household Staff'];
  assert.ok(perms, 'Household Staff must be defined');

  assert.ok(perms.includes('staff:view_own'), 'Household Staff must have staff:view_own (Staff Portal & Pass)');
  assert.ok(perms.includes('directory:read'), 'Household Staff must have directory:read');
  assert.ok(perms.includes('directory:notes'), 'Household Staff must have directory:notes');
});

test('TENANT_FORBIDDEN_PERMISSIONS prevents tenant roles from holding admin amenity permissions', () => {
  assert.ok(TENANT_FORBIDDEN_PERMISSIONS.includes('amenities:amenities'));
});
