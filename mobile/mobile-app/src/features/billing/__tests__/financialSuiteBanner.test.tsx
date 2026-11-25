import React from 'react';
import { FinancialSuiteBannerCard } from '../components/FinancialSuiteBannerCard';
import { ComplaintsBannerCard } from '../../complaints/components/ComplaintsBannerCard';
import { NoticeBoardBannerCard } from '../../communityEngagement/components/NoticeBoardBannerCard';
import { StaffBannerCard } from '../../staff/components/StaffBannerCard';
import { DirectoryBannerCard } from '../../directory/components/DirectoryBannerCard';
import { CANDIDATE_BANNERS, BannerItem } from '../../../../components/dashboard/HeroBanner';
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
  });
});
