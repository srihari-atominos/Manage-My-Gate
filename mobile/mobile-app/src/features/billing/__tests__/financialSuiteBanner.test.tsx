import React from 'react';
import { FinancialSuiteBannerCard } from '../components/FinancialSuiteBannerCard';
import { ComplaintsBannerCard } from '../../complaints/components/ComplaintsBannerCard';
import { NoticeBoardBannerCard } from '../../communityEngagement/components/NoticeBoardBannerCard';
import { StaffBannerCard } from '../../staff/components/StaffBannerCard';
import { DirectoryBannerCard } from '../../directory/components/DirectoryBannerCard';
import {
  CANDIDATE_BANNERS,
  BannerItem,
  resolveBannerRoute,
} from '../../../../components/dashboard/HeroBanner';
import { isFeatureAllowedForUser } from '../../../utils/rbac';

describe('Feature Banners Architecture & Image Resolution', () => {
  it('exports FinancialSuiteBannerCard properly', () => {
    expect(FinancialSuiteBannerCard).toBeDefined();
    expect(typeof FinancialSuiteBannerCard).toBe('function');
  });

  it('exports ComplaintsBannerCard properly', () => {
    expect(ComplaintsBannerCard).toBeDefined();
    expect(typeof ComplaintsBannerCard).toBe('function');
  });

  it('exports NoticeBoardBannerCard properly', () => {
    expect(NoticeBoardBannerCard).toBeDefined();
    expect(typeof NoticeBoardBannerCard).toBe('function');
  });

  it('exports StaffBannerCard properly', () => {
    expect(StaffBannerCard).toBeDefined();
    expect(typeof StaffBannerCard).toBe('function');
  });

  it('exports DirectoryBannerCard properly', () => {
    expect(DirectoryBannerCard).toBeDefined();
    expect(typeof DirectoryBannerCard).toBe('function');
  });

  describe('HeroBanner Dynamic RBAC Filtering and Single-Touch Navigation', () => {
    it('defines all 8 candidate feature banners', () => {
      expect(CANDIDATE_BANNERS.length).toBe(8);
      const staffBanner = CANDIDATE_BANNERS.find((b) => b.id === '7');
      const directoryBanner = CANDIDATE_BANNERS.find((b) => b.id === '8');

      expect(staffBanner).toBeDefined();
      expect(staffBanner?.defaultTitle).toBe('Staff Management');
      expect(staffBanner?.roleRoutes.length).toBe(4);

      expect(directoryBanner).toBeDefined();
      expect(directoryBanner?.defaultTitle).toBe('Community Directory');
    });

    it('navigates Admin to Staff Directory page (Role 1)', () => {
      const adminUser = {
        role: 'Community Admin',
        permissions: ['staff:view', 'staff:manage', 'staff:attendance'],
      };
      const staffBanner = CANDIDATE_BANNERS.find((b) => b.id === '7')!;
      const matched = staffBanner.roleRoutes.find((r) => isFeatureAllowedForUser(r, adminUser));

      expect(matched).toBeDefined();
      expect(matched?.id).toBe('admin_staff_directory');
      expect(matched?.route).toBe('/(resident)/admin/staff/directory');
    });

    it('navigates Attendance Manager to Staff Attendance page (Role 2)', () => {
      const attendanceUser = {
        role: 'Staff Attendance Supervisor',
        permissions: ['staff:attendance'],
      };
      const staffBanner = CANDIDATE_BANNERS.find((b) => b.id === '7')!;
      const matched = staffBanner.roleRoutes.find((r) => isFeatureAllowedForUser(r, attendanceUser));

      expect(matched).toBeDefined();
      expect(matched?.id).toBe('admin_staff_attendance');
      expect(matched?.route).toBe('/(resident)/admin/staff/attendance');
    });

    it('navigates Resident to Household Staff Allocation page (Role 3)', () => {
      const residentUser = {
        role: 'Resident Owner',
        permissions: ['staff:assign_unit', 'villas:read', 'users:read', 'notices:read'],
      };
      const staffBanner = CANDIDATE_BANNERS.find((b) => b.id === '7')!;
      const matched = staffBanner.roleRoutes.find((r) => isFeatureAllowedForUser(r, residentUser));

      expect(matched).toBeDefined();
      expect(matched?.id).toBe('admin_staff_allocations');
      expect(matched?.route).toBe('/(resident)/staff/my-staff');
    });

    it('navigates Staff Member to Staff Member Portal & Duty Pass page (Role 4)', () => {
      const staffUser = {
        role: 'Community Staff',
        permissions: ['staff:view_own', 'workspaces:read', 'notices:read', 'complaints:assignee'],
      };
      const staffBanner = CANDIDATE_BANNERS.find((b) => b.id === '7')!;
      const matched = staffBanner.roleRoutes.find((r) => isFeatureAllowedForUser(r, staffUser));

      expect(matched).toBeDefined();
      expect(matched?.id).toBe('admin_staff_portal');
      expect(matched?.route).toBe('/(resident)/staff/dashboard');
    });

    it('hides Staff Management banner when user does not have any staff permissions', () => {
      const unauthorizedUser = {
        role: 'Guest / Restricted',
        permissions: ['notices:read'],
      };
      const staffBanner = CANDIDATE_BANNERS.find((b) => b.id === '7')!;
      const matched = staffBanner.roleRoutes.find((r) => isFeatureAllowedForUser(r, unauthorizedUser));

      expect(matched).toBeUndefined();
    });

    it('allows Residents and Admins to view Community Directory, while restricting non-permitted staff', () => {
      const residentUser = {
        role: 'Resident Owner',
        permissions: ['directory:read', 'users:read', 'villas:read'],
      };
      const directoryBanner = CANDIDATE_BANNERS.find((b) => b.id === '8')!;
      const residentMatch = directoryBanner.roleRoutes.find((r) => isFeatureAllowedForUser(r, residentUser));
      expect(residentMatch).toBeDefined();
      expect(residentMatch?.route).toBe('/(resident)/directory');

      const staffWorker = {
        role: 'Household Staff',
        permissions: ['staff:view_own', 'complaints:assignee'],
      };
      const staffMatch = directoryBanner.roleRoutes.find((r) => isFeatureAllowedForUser(r, staffWorker));
      expect(staffMatch).toBeUndefined();
    });

    it('exports HeroBanner as a function component with interactive scroll support', () => {
      const HeroBannerModule = require('../../../../components/dashboard/HeroBanner');
      expect(HeroBannerModule.HeroBanner).toBeDefined();
      expect(typeof HeroBannerModule.HeroBanner).toBe('function');
    });

    const getBanner = (id: string): BannerItem => CANDIDATE_BANNERS.find((b) => b.id === id)!;

    it('routes Community Admin to each feature dashboard instead of guard or staff consoles', () => {
      const adminUser = {
        role: 'Community Admin',
        permissions: [
          'visitor:admin',
          'visitor:admin_console',
          'visitor:community_passes',
          'visitor:blocklist',
          'visitor:security_logs',
          'visitor:gate_console',
          'visitor:resident',
          'amenities:dashboard',
          'amenities:master',
          'amenities:booking_queue',
          'amenities:admin_calendar',
          'amenities:ledgers',
          'amenities:maintenance',
          'amenities:settings',
          'amenities:scanner',
          'amenities:security_logs',
          'amenities:discover',
          'amenities:my_booking',
          'billing:billing_hub',
          'billing:dashboard',
          'billing:ledger',
          'billing:assessments',
          'billing:view_expense',
          'billing:my_invoices',
          'billing:action_center',
          'complaints:dashboard',
          'complaints:complaint_management',
          'complaints:staff',
          'complaints:assignee',
          'complaints:track_requests',
          'complaints:raise_ticket',
          'notices:polls',
          'notices:active_board',
          'notices:manage_notices',
          'staff:view',
          'staff:attendance',
          'staff:assign_unit',
          'directory:read',
          'directory:notes',
        ],
      };

      expect(resolveBannerRoute(getBanner('1'), adminUser)?.route).toBe('/(resident)/all-features');
      expect(resolveBannerRoute(getBanner('2'), adminUser)?.route).toBe('/(resident)/visitor/admin');
      expect(resolveBannerRoute(getBanner('3'), adminUser)?.route).toBe('/(resident)/amenities/dashboard');
      expect(resolveBannerRoute(getBanner('4'), adminUser)?.route).toBe('/(resident)/admin/billing');
      expect(resolveBannerRoute(getBanner('5'), adminUser)?.route).toBe('/(resident)/complaints/dashboard');
      expect(resolveBannerRoute(getBanner('6'), adminUser)?.route).toBe('/(resident)/community-engagement');
      expect(resolveBannerRoute(getBanner('7'), adminUser)?.route).toBe('/(resident)/admin/staff/directory');
      expect(resolveBannerRoute(getBanner('8'), adminUser)?.route).toBe('/(resident)/directory');
    });

    it('routes Security Guard to gate console and amenity scanner (fixing amenity:verify_pass typo)', () => {
      const guardUser = {
        role: 'Security Guard',
        permissions: [
          'visitor:guard',
          'visitor:gate_console',
          'visitor:security_logs',
          'amenities:scanner',
          'amenities:security_logs',
          'directory:read',
          'directory:notes',
        ],
      };

      expect(resolveBannerRoute(getBanner('2'), guardUser)?.route).toBe('/(resident)/visitor/gate-console');
      expect(resolveBannerRoute(getBanner('3'), guardUser)?.route).toBe('/(resident)/amenities/scanner');
      expect(resolveBannerRoute(getBanner('4'), guardUser)).toBeNull();
      expect(resolveBannerRoute(getBanner('5'), guardUser)).toBeNull();
      expect(resolveBannerRoute(getBanner('7'), guardUser)).toBeNull();
      expect(resolveBannerRoute(getBanner('8'), guardUser)?.route).toBe('/(resident)/directory');
    });

    it('routes Resident Owner to resident views across all banners', () => {
      const residentUser = {
        role: 'Resident Owner',
        permissions: [
          'visitor:resident',
          'amenities:discover',
          'amenities:my_booking',
          'amenities:wallet',
          'billing:action_center',
          'billing:my_invoices',
          'complaints:raise_ticket',
          'complaints:track_requests',
          'notices:active_board',
          'notices:manage_notices',
          'notices:read',
          'staff:assign_unit',
          'directory:read',
          'directory:notes',
        ],
      };

      expect(resolveBannerRoute(getBanner('2'), residentUser)?.route).toBe('/(resident)/visitor');
      expect(resolveBannerRoute(getBanner('3'), residentUser)?.route).toBe('/(resident)/amenities/discover');
      expect(resolveBannerRoute(getBanner('4'), residentUser)?.route).toBe('/(resident)/billing/my-dues');
      expect(resolveBannerRoute(getBanner('5'), residentUser)?.route).toBe('/(resident)/complaints/my-tickets');
      expect(resolveBannerRoute(getBanner('6'), residentUser)?.route).toBe('/(resident)/notices/active-board');
      expect(resolveBannerRoute(getBanner('7'), residentUser)?.route).toBe('/(resident)/staff/my-staff');
      expect(resolveBannerRoute(getBanner('8'), residentUser)?.route).toBe('/(resident)/directory');
    });

    it('routes Community Staff to assignee queue and staff portal', () => {
      const staffUser = {
        role: 'Community Staff',
        permissions: ['complaints:assignee', 'staff:view_own', 'directory:read'],
      };

      expect(resolveBannerRoute(getBanner('5'), staffUser)?.route).toBe('/(resident)/complaints/assignee');
      expect(resolveBannerRoute(getBanner('7'), staffUser)?.route).toBe('/(resident)/staff/dashboard');
      expect(resolveBannerRoute(getBanner('8'), staffUser)?.route).toBe('/(resident)/directory');
    });

    it.each([
      ['2', 'Desk Manager', ['visitor:blocklist'], '/(resident)/visitor/admin/blacklist'],
      ['2', 'Desk Manager', ['visitor:community_passes'], '/(resident)/visitor/admin/community-passes'],
      ['2', 'Security Auditor', ['visitor:security_logs'], '/(resident)/visitor/admin-logs'],
      ['3', 'Maintenance Lead', ['amenities:maintenance'], '/(resident)/amenities/maintenance'],
      ['3', 'Security Auditor', ['amenities:security_logs'], '/(resident)/amenities/security-logs'],
      ['4', 'Accountant', ['billing:assessments'], '/(resident)/admin/billing/assessments'],
      ['4', 'Treasurer', ['billing:view_expense'], '/(resident)/admin/billing/expenses'],
      ['4', 'Wallet Member', ['billing:action_center'], '/(resident)/billing/wallet'],
      ['4', 'Community Admin', ['billing:ledger', 'billing:assessments'], '/(resident)/admin/billing/ledger'],
      ['5', 'Complaint Manager', ['complaints:complaint_management'], '/(resident)/complaints/manage'],
      ['5', 'Vendor Coord', ['complaints:staff'], '/(resident)/complaints/staff'],
      ['5', 'Reporter', ['complaints:raise_ticket'], '/(resident)/complaints/raise-ticket'],
      ['6', 'Editor', ['notices:manage_notices'], '/(resident)/community-engagement/ledger'],
      ['8', 'Notes Reader', ['directory:notes'], '/(resident)/notes'],
    ])(
      'banner %s routes custom role %s (%j) to %s',
      (bannerId, role, permissions, expectedRoute) => {
        const user = { role, permissions };
        expect(resolveBannerRoute(getBanner(bannerId), user)?.route).toBe(expectedRoute);
      }
    );

    it('does not leak Amenities banner to a billing:my_invoices-only user', () => {
      const billingOnlyUser = { role: 'Billing Clerk', permissions: ['billing:my_invoices'] };
      expect(resolveBannerRoute(getBanner('3'), billingOnlyUser)).toBeNull();
    });

    it('preserves legacy grants (visitor:admin, visitor:guard, notes:read)', () => {
      expect(
        resolveBannerRoute(getBanner('2'), { role: 'Legacy Admin', permissions: ['visitor:admin'] })?.route
      ).toBe('/(resident)/visitor/admin');
      expect(
        resolveBannerRoute(getBanner('2'), { role: 'Legacy Guard', permissions: ['visitor:guard'] })?.route
      ).toBe('/(resident)/visitor/gate-console');
      expect(
        resolveBannerRoute(getBanner('8'), { role: 'Legacy Reader', permissions: ['notes:read'] })?.route
      ).toBe('/(resident)/notes');
    });

    it('shows only the Community banner to a zero-permission non-persona user', () => {
      const restrictedUser = { role: 'Guest', permissions: ['unrelated:perm'] };
      const visibleIds = CANDIDATE_BANNERS.filter((b) => Boolean(resolveBannerRoute(b, restrictedUser))).map(
        (b) => b.id
      );
      expect(visibleIds).toEqual(['1']);
    });
  });
});
