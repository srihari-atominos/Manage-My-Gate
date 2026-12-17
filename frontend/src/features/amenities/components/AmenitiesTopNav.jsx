import React from 'react'
import { useSelector } from 'react-redux'
import { CalendarDays, Gauge, Layers, ScrollText, Search, Wallet, Wrench } from 'lucide-react'
import FeatureTabs from '../../../components/common/FeatureTabs'
import { useAuth } from '../../auth/hooks/useAuth'

const navItems = [
  {
    name: 'Dashboard',
    to: '/admin/amenities/dashboard',
    icon: Gauge,
    requiredPermission: 'amenities:dashboard',
  },
  {
    name: 'Admin Calendar',
    to: '/admin/amenities/calendar',
    icon: CalendarDays,
    requiredPermission: 'amenities:admin_calander',
  },
  {
    name: 'Ledgers',
    to: '/admin/amenities/ledgers',
    icon: ScrollText,
    requiredPermission: 'amenities:ledgers',
  },
  {
    name: 'Amenities',
    to: '/admin/amenities/master',
    icon: Layers,
    requiredPermission: 'amenities:amenities',
  },
  {
    name: 'Maintenance',
    to: '/admin/amenities/maintenance',
    icon: Wrench,
    requiredPermission: 'amenities:maintenance',
  },

  {
    name: 'Discover',
    to: '/resident/amenities/discover',
    icon: Search,
    requiredPermission: 'amenities:discover',
  },
  {
    name: 'My Bookings',
    to: '/resident/amenities/calendar',
    icon: CalendarDays,
    requiredPermission: 'amenities:my_booking',
  },
  {
    name: 'Wallet',
    to: '/resident/amenities/wallet',
    icon: Wallet,
    requiredPermission: 'amenities:wallet',
  },
  {
    name: 'Scanner',
    to: '/admin/amenities/scanner',
    icon: Gauge,
    requiredPermission: 'amenities:scanner',
  },
  {
    name: 'Amenity Security Logs',
    to: '/admin/amenities/security-logs',
    icon: ScrollText,
    requiredPermission: 'amenities:security_logs',
  },
]

const AmenitiesTopNav = () => {
  const { checkPermission } = useAuth()
  const allowedFeatures = useSelector((state) => state.workspace?.allowedFeatures || [])
  const isAmenitiesAllowed =
    allowedFeatures.length === 0 ||
    allowedFeatures.some((f) => ['amenities', 'booking', 'amenity', 'amenitiesBooking'].includes(f))

  if (!isAmenitiesAllowed) return null

  const filteredNavItems = navItems.filter((item) => checkPermission(item.requiredPermission))

  return <FeatureTabs items={filteredNavItems} label="Amenities" />
}

export default AmenitiesTopNav
