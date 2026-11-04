import test from 'node:test';
import assert from 'node:assert/strict';

import aiAssistantService, { filterAuthorizedToolDeclarations } from '../src/features/aiAssistant/aiAssistant.service.js';
import {
  executeAssistantTool,
  setTestServices,
  resetTestServices,
} from '../src/features/aiAssistant/aiAssistant.tools.js';
import {
  isOperationAuthorized,
  getAuthorizedOperations,
} from '../src/features/aiAssistant/aiAssistant.registry.js';
import {
  analyzeConversationTurn,
  canUserBookAmenity,
  canUserDiscoverAmenities,
  canUserCreateVisitorPass,
  canUserViewVisitorPasses,
  canUserRaiseComplaint,
  canUserViewDues,
  canUserAccessWallet,
} from '../src/features/aiAssistant/aiAssistant.conversation.js';

const TEST_ORG_ID = '507f191e810c19729de860ea';
const FIXED_REF_DATE = new Date('2026-10-30T10:00:00.000Z');

test.beforeEach(() => {
  resetTestServices();
});

test.afterEach(() => {
  resetTestServices();
});

test('1. Role Builder Dynamic Adaptation: AI adapts when admin switches role permissions', async () => {
  setTestServices({
    visitorPassService: {
      getActivePasses: async () => ({
        data: [
          { _id: 'vp_1', visitorDetails: { name: 'Dr. Sameer Khan' }, passType: 'GUEST', status: 'ACTIVE', validity: { startDate: '2026-10-30T10:00:00.000Z' } },
        ],
      }),
      getPasses: async () => ({
        data: [
          { _id: 'vp_1', visitorDetails: { name: 'Dr. Sameer Khan' }, passType: 'GUEST', status: 'ACTIVE', validity: { startDate: '2026-10-30T10:00:00.000Z' } },
        ],
      }),
    },
    amenityService: {
      getAllAmenities: async () => [
        { _id: 'am_1', name: 'Tennis Court', category: 'Outdoor Sports', status: 'active' },
      ],
    },
    amenityBookingService: {
      getCatalog: async () => [
        { _id: 'am_1', name: 'Tennis Court', category: 'Outdoor Sports', status: 'active' },
      ],
      checkAvailability: async () => ({
        amenityName: 'Tennis Court',
        date: '2026-10-31',
        availableSlots: [{ startTime: '07:00', endTime: '08:00', available: true }],
      }),
    },
    invoiceServices: {
      getResidentBillingOverview: async () => ({
        totalOutstandingDues: 4500,
        unpaidInvoices: [{ invoiceNumber: 'INV-101', totalDue: 4500 }],
      }),
    },
  });

  // State A: Admin configured role with ONLY Visitor Management permission in Role Builder
  const userWithVisitorRole = {
    _id: 'user_dynamic_1',
    id: 'user_dynamic_1',
    name: 'Tariq Al-Mansoor',
    role: 'Visitor Manager Resident',
    orgId: TEST_ORG_ID,
    permissions: ['visitor:resident'],
  };
  const tenantContext = { orgId: TEST_ORG_ID };

  // Verification A1: Helper functions check permissions strictly
  assert.equal(canUserCreateVisitorPass(userWithVisitorRole), true);
  assert.equal(canUserViewVisitorPasses(userWithVisitorRole), true);
  assert.equal(canUserDiscoverAmenities(userWithVisitorRole), false);
  assert.equal(canUserBookAmenity(userWithVisitorRole), false);
  assert.equal(canUserViewDues(userWithVisitorRole), false);

  // Verification A2: Tool declarations exposed to Gemini include visitor but exclude amenities & dues
  const toolsStateA = filterAuthorizedToolDeclarations(userWithVisitorRole, tenantContext);
  const toolNamesStateA = toolsStateA.map((t) => t.name);
  assert.ok(toolNamesStateA.includes('get_my_visitor_passes'));
  assert.ok(toolNamesStateA.includes('prepare_visitor_pass'));
  assert.ok(!toolNamesStateA.includes('get_amenities_catalog'));
  assert.ok(!toolNamesStateA.includes('get_resident_dues_and_invoices'));

  // Verification A3: User queries visitor passes -> AI responds successfully
  const visitorRes = await aiAssistantService.generateChatResponse(
    userWithVisitorRole,
    tenantContext,
    { message: 'Show my visitor passes' }
  );
  assert.equal(visitorRes.status, 'success');
  assert.ok(visitorRes.message.includes('Dr. Sameer Khan'));

  // Verification A4: User asks to check amenities -> AI declines with permission denial
  const amenityDeniedRes = await aiAssistantService.generateChatResponse(
    userWithVisitorRole,
    tenantContext,
    { message: 'What amenities are available to book?' }
  );
  assert.equal(amenityDeniedRes.status, 'permission_denied');
  assert.ok(amenityDeniedRes.data.permissionDenied);
  assert.ok(/permission.*amenities/i.test(amenityDeniedRes.message));

  // Verification A5: User asks about maintenance dues -> AI declines with permission denial
  const duesDeniedRes = await aiAssistantService.generateChatResponse(
    userWithVisitorRole,
    tenantContext,
    { message: 'How much maintenance do I owe?' }
  );
  assert.equal(duesDeniedRes.status, 'permission_denied');
  assert.ok(duesDeniedRes.data.permissionDenied);
  assert.ok(/permission.*dues|invoices/i.test(duesDeniedRes.message));

  // -------------------------------------------------------------------------
  // State B: Admin updates the user's role in Role Builder:
  // Revokes visitor management, grants Amenities & Booking permissions
  // -------------------------------------------------------------------------
  const userWithAmenitiesRole = {
    ...userWithVisitorRole,
    role: 'Sports Club Member',
    permissions: ['amenities:discover', 'amenities:my_booking'],
  };

  // Verification B1: Helper functions adapt dynamically
  assert.equal(canUserDiscoverAmenities(userWithAmenitiesRole), true);
  assert.equal(canUserBookAmenity(userWithAmenitiesRole), true);
  assert.equal(canUserCreateVisitorPass(userWithAmenitiesRole), false);
  assert.equal(canUserViewVisitorPasses(userWithAmenitiesRole), false);

  // Verification B2: Tool declarations dynamically adapt
  const toolsStateB = filterAuthorizedToolDeclarations(userWithAmenitiesRole, tenantContext);
  const toolNamesStateB = toolsStateB.map((t) => t.name);
  assert.ok(toolNamesStateB.includes('get_amenities_catalog'));
  assert.ok(toolNamesStateB.includes('check_amenity_availability'));
  assert.ok(!toolNamesStateB.includes('get_my_visitor_passes'));
  assert.ok(!toolNamesStateB.includes('prepare_visitor_pass'));

  // Verification B3: User now queries amenities -> AI succeeds
  const amenityAllowedRes = await aiAssistantService.generateChatResponse(
    userWithAmenitiesRole,
    tenantContext,
    { message: 'What amenities are available to book?' }
  );
  assert.ok(amenityAllowedRes.status === 'success' || amenityAllowedRes.status === 'answering');
  assert.ok(amenityAllowedRes.message.includes('Tennis Court'));

  // Verification B4: User now queries visitor passes -> AI politely denies
  const visitorDeniedRes = await aiAssistantService.generateChatResponse(
    userWithAmenitiesRole,
    tenantContext,
    { message: 'Show my visitor passes' }
  );
  assert.equal(visitorDeniedRes.status, 'permission_denied');
  assert.ok(visitorDeniedRes.data.permissionDenied);
  assert.ok(/permission.*visitor/i.test(visitorDeniedRes.message));
});

test('2. Complaints-Only Role: Can manage tickets but cannot access financial dues or amenities', async () => {
  setTestServices({
    complaintService: {
      getComplaints: async () => [
        { _id: 'cmp_10', title: 'Leaking bathroom pipe', status: 'In Progress', complaintNumber: 'CMP-2026-000010' },
      ],
      createComplaint: async () => ({
        _id: 'cmp_11',
        complaintNumber: 'CMP-2026-000011',
        title: 'Broken Lobby Lamp',
        status: 'Open',
      }),
    },
  });

  const complaintUser = {
    _id: 'user_complaint_only',
    id: 'user_complaint_only',
    name: 'Fatima Zahra',
    role: 'Maintenance Coordinator',
    orgId: TEST_ORG_ID,
    permissions: ['complaints:raise_ticket', 'complaints:my_tickets'],
  };
  const tenantContext = { orgId: TEST_ORG_ID };

  assert.equal(canUserRaiseComplaint(complaintUser), true);
  assert.equal(canUserViewDues(complaintUser), false);
  assert.equal(canUserAccessWallet(complaintUser), false);

  // Can view complaints
  const compRes = await aiAssistantService.generateChatResponse(
    complaintUser,
    tenantContext,
    { message: 'Check the status of my complaints' }
  );
  assert.equal(compRes.status, 'success');
  assert.ok(compRes.message.includes('Leaking bathroom pipe'));

  // Dues inquiry is rejected
  const duesRes = await aiAssistantService.generateChatResponse(
    complaintUser,
    tenantContext,
    { message: 'Show my pending bills' }
  );
  assert.equal(duesRes.status, 'permission_denied');
  assert.ok(duesRes.data.permissionDenied);

  // Wallet inquiry is rejected
  const walletRes = await aiAssistantService.generateChatResponse(
    complaintUser,
    tenantContext,
    { message: 'What is my wallet balance?' }
  );
  assert.equal(walletRes.status, 'permission_denied');
  assert.ok(walletRes.data.permissionDenied);
});

test('3. Zero-Permissions Role (All checkboxes unticked in Role Builder): All domain tools denied', async () => {
  const zeroPermUser = {
    _id: 'user_restricted',
    id: 'user_restricted',
    name: 'Restricted User',
    role: 'Restricted Member',
    orgId: TEST_ORG_ID,
    permissions: [], // Admin unselected all 12 modules in Role Builder
  };
  const tenantContext = { orgId: TEST_ORG_ID };

  // All domain operation checks return false
  assert.equal(isOperationAuthorized('get_my_visitor_passes', zeroPermUser, tenantContext), false);
  assert.equal(isOperationAuthorized('get_amenities_catalog', zeroPermUser, tenantContext), false);
  assert.equal(isOperationAuthorized('get_resident_dues_and_invoices', zeroPermUser, tenantContext), false);
  assert.equal(isOperationAuthorized('get_my_complaints', zeroPermUser, tenantContext), false);
  assert.equal(isOperationAuthorized('get_wallet_balance', zeroPermUser, tenantContext), false);

  // Inquiries for any domain module are denied
  const visitorTurn = analyzeConversationTurn('Show my visitors', null, [], FIXED_REF_DATE, { user: zeroPermUser });
  assert.equal(visitorTurn.interactionType, 'permission_denied');

  const amenityTurn = analyzeConversationTurn('Book swimming pool', null, [], FIXED_REF_DATE, { user: zeroPermUser });
  assert.equal(amenityTurn.interactionType, 'permission_denied');

  const duesTurn = analyzeConversationTurn('Show my dues', null, [], FIXED_REF_DATE, { user: zeroPermUser });
  assert.equal(duesTurn.interactionType, 'permission_denied');

  // However, user identity grounding works without leaking data
  const identityRes = await aiAssistantService.generateChatResponse(
    zeroPermUser,
    tenantContext,
    { message: 'Who am I?' }
  );
  assert.equal(identityRes.status, 'success');
  assert.ok(identityRes.message.includes('Restricted User'));
  assert.ok(identityRes.message.includes('Restricted Member'));
});

test('4. Elevated Administrator Roles: Retain full system access across all tools', async () => {
  const adminUser = {
    _id: 'admin_user_1',
    id: 'admin_user_1',
    name: 'Super Admin Sarah',
    role: 'Community Admin',
    orgId: TEST_ORG_ID,
    permissions: ['*'],
  };
  const tenantContext = { orgId: TEST_ORG_ID };

  assert.equal(isOperationAuthorized('get_community_finance_summary', adminUser, tenantContext), true);
  assert.equal(isOperationAuthorized('prepare_amenity_creation', adminUser, tenantContext), true);
  assert.equal(isOperationAuthorized('prepare_assessment_creation', adminUser, tenantContext), true);
  assert.equal(isOperationAuthorized('get_my_visitor_passes', adminUser, tenantContext), true);
  assert.equal(isOperationAuthorized('get_amenities_catalog', adminUser, tenantContext), true);

  const adminTools = filterAuthorizedToolDeclarations(adminUser, tenantContext);
  assert.ok(adminTools.some((t) => t.name === 'get_community_finance_summary'));
  assert.ok(adminTools.some((t) => t.name === 'prepare_amenity_creation'));
  assert.ok(adminTools.some((t) => t.name === 'prepare_assessment_creation'));
});

test('5. Security Guard Role (`visitor:guard`): Has gate approvals but restricted from dues and wallet', async () => {
  const guardUser = {
    _id: 'guard_1',
    id: 'guard_1',
    name: 'Guard Bahadur',
    role: 'Security Guard',
    orgId: TEST_ORG_ID,
    permissions: ['visitor:guard', 'amenities:scanner', 'amenities:security_logs'],
  };
  const tenantContext = { orgId: TEST_ORG_ID };

  // Guard has visitor pass and gate check-in permissions
  assert.equal(isOperationAuthorized('get_visitor_history', guardUser, tenantContext), true);
  assert.equal(isOperationAuthorized('get_pending_gate_approvals', guardUser, tenantContext), true);

  // Guard does NOT have personal dues or digital wallet access
  assert.equal(isOperationAuthorized('get_resident_dues_and_invoices', guardUser, tenantContext), false);
  assert.equal(isOperationAuthorized('get_wallet_balance', guardUser, tenantContext), false);

  // Guard query for dues is denied
  const duesRes = await aiAssistantService.generateChatResponse(
    guardUser,
    tenantContext,
    { message: 'Show my maintenance dues' }
  );
  assert.equal(duesRes.status, 'permission_denied');
  assert.ok(duesRes.data.permissionDenied);
});

test('6. Community Admin role with 0/12 Amenities permissions: Asking "Check Amenities" must be denied and get_amenities_catalog must be unauthorized', async () => {
  setTestServices({
    amenityBookingService: {
      getCatalog: async () => [
        { _id: 'am_1', name: 'Basket Ball', category: 'Sports', status: 'active' },
      ],
    },
  });

  // User with Community Admin role, but Role Builder has 0/12 Amenities & Booking permissions
  const adminWithoutAmenities = {
    _id: 'user_admin_no_amenities',
    id: 'user_admin_no_amenities',
    name: 'Naveen PV',
    role: 'Community Admin',
    orgId: TEST_ORG_ID,
    // Explicit permissions from Role Builder: complaints, visitor, billing, but ZERO amenities:* permissions
    permissions: [
      'users:create',
      'users:read',
      'visitor:admin',
      'complaints:complaint_management',
      'billing:view_expense',
      'billing:my_invoices',
    ],
  };
  const tenantContext = { orgId: TEST_ORG_ID };

  // 1. Permission helper functions must strictly return false for amenities
  assert.equal(canUserDiscoverAmenities(adminWithoutAmenities), false);
  assert.equal(canUserBookAmenity(adminWithoutAmenities), false);

  // 2. Tool authorization must deny get_amenities_catalog
  assert.equal(isOperationAuthorized('get_amenities_catalog', adminWithoutAmenities, tenantContext), false);
  assert.equal(isOperationAuthorized('check_amenity_availability', adminWithoutAmenities, tenantContext), false);
  assert.equal(isOperationAuthorized('get_my_bookings', adminWithoutAmenities, tenantContext), false);

  // 3. Authorized tool declarations exposed to Gemini must NOT include amenity tools
  const tools = filterAuthorizedToolDeclarations(adminWithoutAmenities, tenantContext);
  const toolNames = tools.map((t) => t.name);
  assert.ok(!toolNames.includes('get_amenities_catalog'), 'get_amenities_catalog should not be exposed');
  assert.ok(!toolNames.includes('check_amenity_availability'), 'check_amenity_availability should not be exposed');

  // 4. Authorized navigation features must NOT include Discover Amenities
  const navFeatures = aiAssistantService.filterAuthorizedFeatures(adminWithoutAmenities, tenantContext);
  const navIds = navFeatures.map((f) => f.id);
  assert.ok(!navIds.includes('amenities_discover'), 'amenities_discover should not be in authorized navigation features');
  assert.ok(!navIds.includes('amenities_my_booking'), 'amenities_my_booking should not be in authorized navigation features');

  // 5. User sends "Check Amenities" -> AI Assistant must return permission_denied rejection
  const chatRes = await aiAssistantService.generateChatResponse(
    adminWithoutAmenities,
    tenantContext,
    { message: 'Check Amenities' }
  );
  assert.equal(chatRes.status, 'permission_denied');
  assert.equal(chatRes.data?.permissionDenied, true);
  assert.ok(
    chatRes.message.includes('permission to access Amenities') ||
    chatRes.message.includes('role permissions'),
    `Expected permission denial message, got: ${chatRes.message}`
  );
});
