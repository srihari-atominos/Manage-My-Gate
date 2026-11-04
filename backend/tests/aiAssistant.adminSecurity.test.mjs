import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectDirectIntent,
  analyzeConversationTurn,
  INTENTS,
} from '../src/features/aiAssistant/aiAssistant.conversation.js';
import aiAssistantService from '../src/features/aiAssistant/aiAssistant.service.js';
import { setTestServices, resetTestServices } from '../src/features/aiAssistant/aiAssistant.tools.js';

test.describe('NAHOM AI Assistant — Administration & Security Fine-Tuning Suite', () => {
  const adminUser = {
    _id: 'admin_test_1',
    id: 'admin_test_1',
    role: 'Community Admin',
    permissions: ['*'],
    orgId: 'org_comm_1',
  };

  const guardUser = {
    _id: 'guard_test_1',
    id: 'guard_test_1',
    role: 'Security Guard',
    permissions: ['visitor:guard', 'visitor:admin'],
    orgId: 'org_comm_1',
  };

  const residentUser = {
    _id: 'resident_test_1',
    id: 'resident_test_1',
    role: 'Resident',
    permissions: ['amenities:discover', 'billing:my_invoices', 'visitor:resident'],
    orgId: 'org_comm_1',
  };

  const mockTenant = {
    _id: 'org_comm_1',
    orgId: 'org_comm_1',
    name: 'Greenwood Society',
  };

  test.beforeEach(() => {
    setTestServices({
      userManagementService: {
        getAllUsersInOrg: async () => ({
          total: 45,
          users: [
            { id: 'u1', name: 'Naveen PV', email: 'naveen@example.com', role: 'Community Admin' },
            { id: 'u2', name: 'John Doe', email: 'john@example.com', role: 'Resident' },
          ],
        }),
      },
      villaServices: {
        getVillaStats: async () => ({
          totalVillas: 120,
          occupiedVillas: 95,
          vacantVillas: 25,
        }),
      },
      roleManagementService: {
        getAllRoles: async () => ({
          total: 6,
          roles: [
            { _id: 'r1', name: 'Community Admin', isTenantRole: false },
            { _id: 'r2', name: 'Security Guard', isTenantRole: true },
          ],
        }),
      },
      visitorLogService: {
        getActiveLogsInside: async () => [
          { _id: 'log1', visitorName: 'Delivery Agent' },
          { _id: 'log2', visitorName: 'Guest' },
        ],
        getWalkInBoard: async () => [{ _id: 'w1' }, { _id: 'w2' }, { _id: 'w3' }],
      },
      blacklistService: {
        getBlacklistByOrg: async () => ({
          total: 2,
          data: [{ _id: 'b1', name: 'Banned Person', severity: 'HIGH' }],
        }),
      },
      auditLogService: {
        getLogs: async () => ({
          total: 18,
          logs: [{ _id: 'a1', action: 'ROLE_MODIFIED', actorName: 'Admin' }],
        }),
      },
      workspaceService: {
        getCurrentWorkspaceModules: async () => ({
          modules: [
            { id: 'amenities', name: 'Amenities', enabled: true },
            { id: 'billing', name: 'Billing', enabled: true },
            { id: 'visitor', name: 'Visitor Management', enabled: true },
          ],
        }),
      },
    });
  });

  test.afterEach(() => {
    resetTestServices();
  });

  test('1. NLU accurately detects Administration & Security Hub queries', () => {
    assert.equal(detectDirectIntent('Administration and Security'), INTENTS.ADMIN_SECURITY_OVERVIEW);
    assert.equal(detectDirectIntent('open admin console'), INTENTS.ADMIN_SECURITY_OVERVIEW);
    assert.equal(detectDirectIntent('security hub'), INTENTS.ADMIN_SECURITY_OVERVIEW);
    assert.equal(detectDirectIntent('manage community'), INTENTS.ADMIN_SECURITY_OVERVIEW);
  });

  test('2. NLU detects User, Unit, and Role Builder administration queries', () => {
    assert.equal(detectDirectIntent('Open User Management'), INTENTS.ADMIN_USER_MANAGEMENT);
    assert.equal(detectDirectIntent('Show member roster'), INTENTS.ADMIN_USER_MANAGEMENT);
    assert.equal(detectDirectIntent('Unit Management'), INTENTS.ADMIN_UNIT_MANAGEMENT);
    assert.equal(detectDirectIntent('show community villas'), INTENTS.ADMIN_UNIT_MANAGEMENT);
    assert.equal(detectDirectIntent('Role Builder'), INTENTS.ADMIN_ROLE_BUILDER);
    assert.equal(detectDirectIntent('manage custom roles'), INTENTS.ADMIN_ROLE_BUILDER);
  });

  test('3. NLU detects Security Gate, Logs, Blacklist, Audit Logs, and Workspace Settings', () => {
    assert.equal(detectDirectIntent('Security Gate Console'), INTENTS.SECURITY_GATE_CONSOLE);
    assert.equal(detectDirectIntent('Gate Activity Logs'), INTENTS.SECURITY_GATE_LOGS);
    assert.equal(detectDirectIntent('Visitor Blacklist'), INTENTS.SECURITY_BLACKLIST);
    assert.equal(detectDirectIntent('Security Audit Logs'), INTENTS.ADMIN_AUDIT_LOGS);
    assert.equal(detectDirectIntent('Workspace Settings'), INTENTS.ADMIN_WORKSPACE_SETTINGS);
  });

  test('4. Administrator generates telemetry and module cards for Administration Hub', async () => {
    const res = await aiAssistantService.generateChatResponse(
      adminUser,
      mockTenant,
      { message: 'Administration and Security', history: [] }
    );

    assert.equal(res.status, 'success');
    assert.match(res.reply, /Administration & Security Suite/);
    assert.match(res.reply, /Registered Members: 45/);
    assert.match(res.reply, /Community Units: 120/);
    assert.match(res.reply, /Active Visitors Inside: 2/);
    assert.ok(Array.isArray(res.options) && res.options.length >= 5);
    assert.equal(res.actions?.[0]?.route, '/(resident)/admin/users');
  });

  test('5. Administrator receives direct routing for User Management', async () => {
    const res = await aiAssistantService.generateChatResponse(
      adminUser,
      mockTenant,
      { message: 'Open User Management', history: [] }
    );

    assert.equal(res.status, 'success');
    assert.match(res.reply, /Total Community Members: 45/);
    assert.equal(res.actions?.[0]?.route, '/(resident)/admin/users');
  });

  test('6. Administrator receives direct routing and occupancy stats for Unit Management', async () => {
    const res = await aiAssistantService.generateChatResponse(
      adminUser,
      mockTenant,
      { message: 'Show Unit Management', history: [] }
    );

    assert.equal(res.status, 'success');
    assert.match(res.reply, /Total Units: 120/);
    assert.match(res.reply, /Occupied Units: 95/);
    assert.equal(res.actions?.[0]?.route, '/(resident)/admin/villas');
  });

  test('7. Guard receives access to Gate Console and Blacklist', async () => {
    const gateRes = await aiAssistantService.generateChatResponse(
      guardUser,
      mockTenant,
      { message: 'Security Gate Console', history: [] }
    );
    assert.equal(gateRes.status, 'success');
    assert.match(gateRes.reply, /Visitors Currently Inside: 2/);
    assert.equal(gateRes.actions?.[0]?.route, '/(resident)/visitor/gate-console');

    const blRes = await aiAssistantService.generateChatResponse(
      guardUser,
      mockTenant,
      { message: 'Show Visitor Blacklist', history: [] }
    );
    assert.equal(blRes.status, 'success');
    assert.match(blRes.reply, /Security Visitor Blacklist/);
    assert.equal(blRes.actions?.[0]?.route, '/(resident)/visitor/admin/blacklist');
  });

  test('8. Resident without admin role is cleanly denied with alternatives', async () => {
    const res = await aiAssistantService.generateChatResponse(
      residentUser,
      mockTenant,
      { message: 'Administration and Security', history: [] }
    );

    assert.equal(res.status, 'permission_denied');
    assert.match(res.reply, /Administration & Security console access requires administrative/);
    assert.ok(Array.isArray(res.data?.permittedAlternatives));
    assert.ok(res.data.permittedAlternatives.includes('discover_amenities'));

    const userRes = await aiAssistantService.generateChatResponse(
      residentUser,
      mockTenant,
      { message: 'Open User Management', history: [] }
    );
    assert.equal(userRes.status, 'permission_denied');
    assert.match(userRes.reply, /User and member management is restricted to community administrators/);

    const gateRes = await aiAssistantService.generateChatResponse(
      residentUser,
      mockTenant,
      { message: 'Security Gate Console', history: [] }
    );
    assert.equal(gateRes.status, 'permission_denied');
    assert.match(gateRes.reply, /Security Gate Console and QR\/NFC gate check-in systems are designated for on-duty security guards/);
  });
});
