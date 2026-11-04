import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectDirectIntent,
  INTENTS,
} from '../src/features/aiAssistant/aiAssistant.conversation.js';
import aiAssistantService from '../src/features/aiAssistant/aiAssistant.service.js';
import { setTestServices, resetTestServices } from '../src/features/aiAssistant/aiAssistant.tools.js';

test.describe('NAHOM AI Assistant — Notice Board, Billing & Invoice, and Staff Management Suite', () => {
  const adminUser = {
    _id: 'admin_test_1',
    id: 'admin_test_1',
    role: 'Community Admin',
    permissions: ['*'],
    orgId: 'org_comm_1',
  };

  const residentUser = {
    _id: 'resident_test_1',
    id: 'resident_test_1',
    role: 'Resident',
    permissions: [
      'amenities:discover',
      'billing:my_invoices',
      'billing:my_dues',
      'notices:active_board',
      'notices:read',
      'staff:assign_unit',
      'visitor:resident',
    ],
    orgId: 'org_comm_1',
  };

  const mockTenant = {
    _id: 'org_comm_1',
    orgId: 'org_comm_1',
    name: 'Greenwood Society',
  };

  test.beforeEach(() => {
    setTestServices({
      noticeBoardService: {
        getAllNotices: async () => ({
          totalRecords: 3,
          data: [
            {
              _id: 'notice_1',
              title: 'Water Supply Maintenance Shutdown',
              description: 'Routine maintenance of overhead tanks tomorrow between 10 AM and 2 PM.',
              category: 'Maintenance',
              priority: 'High',
              isCritical: true,
              isPinned: true,
              createdAt: new Date().toISOString(),
              createdBy: { name: 'Admin Office' },
            },
            {
              _id: 'notice_2',
              title: 'Annual General Meeting 2026',
              description: 'AGM will be conducted at the Clubhouse Banquet Hall.',
              category: 'General',
              priority: 'Normal',
              isCritical: false,
              isPinned: false,
              createdAt: new Date().toISOString(),
              createdBy: { name: 'Secretary' },
            },
          ],
        }),
      },
      communityFinanceService: {
        getFinanceSummary: async () => ({
          period: '2026-11',
          totalCommunityExpenses: 145000,
          totalCollections: 220000,
          netSurplusOrDeficit: 75000,
          topExpenseCategories: [
            { category: 'Security & Guarding', amount: 65000 },
            { category: 'Electricity & Lift Maintenance', amount: 48000 },
          ],
          recentCommunityExpenses: [
            { name: 'Diesel for DG Genset', category: 'Utilities', amount: 15000 },
          ],
        }),
      },
      invoiceServices: {
        getUserDuesOverview: async () => ({
          totalOutstandingDues: 4500,
          overdueAmount: 0,
          unpaidInvoices: [
            {
              invoiceNumber: 'INV-2026-11-001',
              billingPeriodString: 'November 2026 Maintenance',
              totalDue: 4500,
              outstandingAmount: 4500,
              dueDate: new Date(Date.now() + 86400000 * 5).toISOString(),
              status: 'UNPAID',
            },
          ],
          recentInvoices: [],
        }),
      },
      staffUnitAssociationService: {
        getAssociations: async () => [
          {
            _id: 'assoc_1',
            technicianId: {
              name: 'Lakshmi Devi',
              department: 'Housekeeping',
              designation: 'Maid',
            },
            villaId: { unitNumber: 'Villa 104' },
            serviceType: 'Daily Maid & Cleaning',
            accessSchedule: { timeWindow: { start: '07:00 AM', end: '11:00 AM' } },
            status: 'Active',
          },
          {
            _id: 'assoc_2',
            technicianId: {
              name: 'Ramesh Kumar',
              department: 'Transport',
              designation: 'Driver',
            },
            villaId: { unitNumber: 'Villa 104' },
            serviceType: 'Personal Driver',
            accessSchedule: { timeWindow: { start: '08:00 AM', end: '08:00 PM' } },
            status: 'Active',
          },
        ],
        getEligibleStaff: async () => [
          {
            _id: 'staff_1',
            name: 'Sunil Verma',
            department: 'Security',
            designation: 'Head Guard',
          },
          {
            _id: 'staff_2',
            name: 'Manoj Sharma',
            department: 'Maintenance',
            designation: 'Electrician',
          },
        ],
      },
      staffAttendanceService: {
        getActiveStaffForMyUnits: async () => [
          {
            name: 'Lakshmi Devi',
            department: 'Housekeeping',
            designation: 'Maid',
            checkInTime: new Date().toISOString(),
            checkInGate: 'Gate 2 (Service Gate)',
            unitNumbers: ['Villa 104'],
          },
        ],
      },
    });
  });

  test.afterEach(() => {
    resetTestServices();
  });

  test('1. NLU accurately detects Notice Board, Billing & Invoice, and Staff Management intents', () => {
    // Notice Board variants
    assert.equal(detectDirectIntent('Notice Board'), INTENTS.COMMUNITY_NOTICES);
    assert.equal(detectDirectIntent('Active Board'), INTENTS.COMMUNITY_NOTICES);
    assert.equal(detectDirectIntent('Resident Feed'), INTENTS.COMMUNITY_NOTICES);
    assert.equal(detectDirectIntent('Community Notices'), INTENTS.COMMUNITY_NOTICES);
    assert.equal(detectDirectIntent('Show active notices'), INTENTS.COMMUNITY_NOTICES);

    // Billing & Invoice variants
    assert.equal(detectDirectIntent('Billing and Invoice'), INTENTS.BILLING_OVERVIEW);
    assert.equal(detectDirectIntent('Billing & Invoice'), INTENTS.BILLING_OVERVIEW);
    assert.equal(detectDirectIntent('Billing Hub'), INTENTS.BILLING_OVERVIEW);
    assert.equal(detectDirectIntent('Billing'), INTENTS.BILLING_OVERVIEW);
    assert.equal(detectDirectIntent('Invoices'), INTENTS.BILLING_OVERVIEW);
    assert.equal(detectDirectIntent('Society Billing'), INTENTS.BILLING_OVERVIEW);

    // Staff Management variants
    assert.equal(detectDirectIntent('Staff Management'), INTENTS.STAFF_MANAGEMENT_OVERVIEW);
    assert.equal(detectDirectIntent('Manage Staff'), INTENTS.STAFF_MANAGEMENT_OVERVIEW);
    assert.equal(detectDirectIntent('Community Staff'), INTENTS.STAFF_MANAGEMENT_OVERVIEW);
    assert.equal(detectDirectIntent('My Staff'), INTENTS.MY_UNIT_STAFF);
    assert.equal(detectDirectIntent('My Domestic Help'), INTENTS.MY_UNIT_STAFF);
    assert.equal(detectDirectIntent('Staff assigned to my unit'), INTENTS.MY_UNIT_STAFF);
  });

  test('2. Notice Board AI response returns broadcast data and NOTICE_BOARD_MODULES options', async () => {
    const res = await aiAssistantService.generateChatResponse(
      residentUser,
      mockTenant,
      { message: 'Notice Board', history: [] }
    );

    assert.equal(res.status, 'success');
    assert.match(res.reply, /Water Supply Maintenance Shutdown/);
    assert.equal(res.actions?.[0]?.route, '/(resident)/notices/active-board');
    assert.ok(Array.isArray(res.options), 'Options must be attached');
    assert.ok(res.options.length >= 2, 'Must have at least Active Board and All Notices options');
    assert.ok(res.options.some((opt) => opt.id === 'active_board'));
    assert.ok(res.options.some((opt) => opt.id === 'all_notices'));
  });

  test('3. Administrator querying Billing & Invoice receives Community Finance telemetry and Admin modules', async () => {
    const res = await aiAssistantService.generateChatResponse(
      adminUser,
      mockTenant,
      { message: 'Billing and Invoice', history: [] }
    );

    assert.equal(res.status, 'success');
    assert.match(res.reply, /Total Collections: ₹2,20,000/);
    assert.match(res.reply, /Total Incurred Community Expenses: ₹1,45,000/);
    assert.equal(res.actions?.[0]?.route, '/(resident)/admin/billing/community-finance');
    assert.ok(Array.isArray(res.options), 'Options must be attached');
    assert.ok(res.options.some((opt) => opt.id === 'community_finance'));
    assert.ok(res.options.some((opt) => opt.id === 'billing_assessments'));
    assert.ok(res.options.some((opt) => opt.id === 'billing_ledger'));
  });

  test('4. Resident querying Billing & Invoice receives personal dues telemetry and Resident modules without 403', async () => {
    const res = await aiAssistantService.generateChatResponse(
      residentUser,
      mockTenant,
      { message: 'Billing and Invoice', history: [] }
    );

    assert.equal(res.status, 'success');
    assert.match(res.reply, /4,500/);
    assert.match(res.reply, /INV-2026-11-001/);
    assert.equal(res.actions?.[0]?.route, '/(resident)/billing/my-dues');
    assert.ok(Array.isArray(res.options), 'Options must be attached');
    assert.ok(res.options.some((opt) => opt.id === 'billing_my_dues'));
    assert.ok(res.options.some((opt) => opt.id === 'billing_history'));
    assert.ok(res.options.some((opt) => opt.id === 'billing_wallet'));
  });

  test('5. Resident querying "My Staff" receives assigned domestic helpers without 403 permission error', async () => {
    const res = await aiAssistantService.generateChatResponse(
      residentUser,
      mockTenant,
      { message: 'My Staff', history: [] }
    );

    assert.equal(res.status, 'success');
    assert.match(res.reply, /Lakshmi Devi/);
    assert.match(res.reply, /Ramesh Kumar/);
    assert.equal(res.actions?.[0]?.route, '/(resident)/staff/my-staff');
    assert.ok(Array.isArray(res.options), 'Options must be attached');
    assert.ok(res.options.some((opt) => opt.id === 'my_unit_staff'));
    assert.ok(res.options.some((opt) => opt.id === 'staff_portal'));
  });

  test('6. Administrator querying Staff Management receives staff roster and Admin staff modules', async () => {
    const res = await aiAssistantService.generateChatResponse(
      adminUser,
      mockTenant,
      { message: 'Staff Management', history: [] }
    );

    assert.equal(res.status, 'success');
    assert.match(res.reply, /Sunil Verma/);
    assert.equal(res.actions?.[0]?.route, '/(resident)/admin/staff/directory');
    assert.ok(Array.isArray(res.options), 'Options must be attached');
    assert.ok(res.options.some((opt) => opt.id === 'admin_staff_directory'));
    assert.ok(res.options.some((opt) => opt.id === 'admin_staff_attendance'));
  });
});
