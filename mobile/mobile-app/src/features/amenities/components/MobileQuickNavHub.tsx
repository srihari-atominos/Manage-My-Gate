import React from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../../store/store';
import { ActionGrid, type ActionGridItem } from '@/components/ui/ActionGrid';
export interface QuickNavItem extends ActionGridItem {}
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { useTheme } from '@/lib/theme';

export interface MobileQuickNavHubProps {
  searchQuery?: string;
}

export function MobileQuickNavHub({ searchQuery = '' }: MobileQuickNavHubProps) {
  const { user } = useAuth();
  const { colors } = useTheme();
  // Metrics are loaded once by the parent Amenity dashboard.
  const dashboardStats = useSelector((state: RootState) => (state as any).amenityBookings?.dashboardStats);

  const walletState = useSelector((state: RootState) => (state as any).wallet);
  const myBookingsState = useSelector((state: RootState) => (state as any).amenityBookings);
  const securityLogsState = useSelector((state: RootState) => (state as any).securityLogs);

  // Dynamic real-time metrics extraction from backend store & Socket listeners
  const totalAmenities =
    dashboardStats?.amenityKpis?.activeAmenities ??
    dashboardStats?.amenityKpis?.totalAmenities ??
    dashboardStats?.kpis?.totalAmenities ??
    0;

  const upcomingBookings =
    dashboardStats?.bookingKpis?.upcomingBookings ??
    dashboardStats?.bookingKpis?.todayBookings ??
    0;

  const monthlyRevenue =
    dashboardStats?.revenue?.monthlyRevenue ??
    dashboardStats?.revenue?.dailyRevenue ??
    0;

  const activeMaintenance =
    dashboardStats?.amenityKpis?.underMaintenance ??
    dashboardStats?.kpis?.activeMaintenance ??
    0;

  const myBookingsCount =
    myBookingsState?.myBookings?.length ??
    dashboardStats?.bookingKpis?.totalBookings ??
    0;

  const walletBalance = walletState?.balance ?? 0;

  const securityLogsCount =
    securityLogsState?.totalCount ??
    securityLogsState?.securityLogs?.length ??
    0;

  const formatRevenueBadge = (amount: number): string => {
    if (!amount) return '₹0';
    if (amount >= 1000000) return `₹${(amount / 1000000).toFixed(1)}M`;
    if (amount >= 1000) return `₹${Math.round(amount / 1000)}k`;
    return `₹${amount}`;
  };

  const dynamicNavItems: (ActionGridItem & { permission?: string })[] = [
    {
      id: 'amenities_master',
      name: 'Amenity Master',
      route: '/(resident)/amenities/admin-master',
      iconName: 'SlidersHorizontal',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      badge: totalAmenities > 0 ? String(totalAmenities) : undefined,
      badgeColor: 'bg-navy',
      permission: 'amenities:amenities',
    },
    {
      id: 'amenities_settings',
      name: 'Amenity Settings',
      route: '/(resident)/amenities/settings',
      iconName: 'SlidersHorizontal',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      permission: 'amenities:settings',
    },
    {
      id: 'amenities_admin_bookings',
      name: 'Booking Queue',
      route: '/(resident)/amenities/admin-bookings',
      iconName: 'ClipboardCheck',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      permission: 'amenities:booking_queue',
    },
    {
      id: 'amenities_admin_calendar',
      name: 'Admin Calendar',
      route: '/(resident)/amenities/admin-calendar',
      iconName: 'CalendarCog',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      badge: upcomingBookings > 0 ? String(upcomingBookings) : undefined,
      badgeColor: 'bg-navy',
      permission: 'amenities:admin_calander',
    },
    {
      id: 'amenities_ledgers',
      name: 'Ledgers',
      route: '/(resident)/amenities/ledgers',
      iconName: 'BookOpenCheck',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      badge: monthlyRevenue > 0 ? formatRevenueBadge(monthlyRevenue) : undefined,
      badgeColor: 'bg-navy',
      permission: 'amenities:ledgers',
    },
    {
      id: 'amenities_maintenance',
      name: 'Maintenance',
      route: '/(resident)/amenities/maintenance',
      iconName: 'Wrench',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      badge: activeMaintenance > 0 ? String(activeMaintenance) : undefined,
      badgeColor: 'bg-navy',
      permission: 'amenities:maintenance',
    },
    {
      id: 'amenities_discover',
      name: 'Discover',
      route: '/(resident)/amenities/discover',
      iconName: 'Compass',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      permission: 'amenities:discover',
    },
    {
      id: 'amenities_my_booking',
      name: 'My Bookings',
      route: '/(resident)/amenities/my-bookings',
      iconName: 'CalendarCheck',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      badge: myBookingsCount > 0 ? String(myBookingsCount) : undefined,
      badgeColor: 'bg-navy',
      permission: 'amenities:my_booking',
    },
    {
      id: 'amenities_scanner',
      name: 'Security Scanner',
      route: '/(resident)/amenities/scanner',
      iconName: 'ScanQrCode',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      badge: 'LIVE',
      badgeColor: 'bg-navy',
      permission: 'amenities:scanner',
    },
    {
      id: 'amenities_security_logs',
      name: 'Amenity Security Logs',
      route: '/(resident)/amenities/security-logs',
      iconName: 'ClipboardList',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      badge: securityLogsCount > 0 ? String(securityLogsCount) : undefined,
      badgeColor: 'bg-navy',
      permission: 'amenities:security_logs',
    },
  ];

  const permittedItems = dynamicNavItems.filter((item) =>
    user ? isFeatureAllowedForUser({ id: item.id, permission: item.permission }, user) : true
  );

  return (
    <ActionGrid
      title="Quick Actions"
      items={permittedItems}
      searchQuery={searchQuery}
    />
  );
}

export default MobileQuickNavHub;
