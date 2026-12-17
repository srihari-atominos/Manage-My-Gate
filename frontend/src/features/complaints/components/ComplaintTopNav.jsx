import React from 'react'
import { Briefcase, Gauge, Plus, ScrollText, Search, TriangleAlert, Users } from 'lucide-react'
import FeatureTabs from '../../../components/common/FeatureTabs'
import { useAuth } from '../../auth/hooks/useAuth'

const navItems = [
  {
    name: 'Dashboard',
    to: '/admin/complaints/dashboard',
    icon: Gauge,
    requiredPermission: 'complaints:dashboard',
  },
  {
    name: 'Raise Ticket',
    to: '/admin/complaints/create',
    icon: Plus,
    requiredPermission: 'complaints:raise_ticket',
  },
  {
    name: 'Track',
    to: '/admin/complaints/my-tickets',
    icon: Search,
    requiredPermission: 'complaints:track_requests',
  },
  {
    name: 'Management',
    to: '/admin/complaints/manage',
    icon: ScrollText,
    requiredPermission: 'complaints:complaint_management',
  },
  {
    name: 'Staff',
    to: '/admin/complaints/staff',
    icon: Users,
    requiredPermission: [
      'complaints:staff',
      'staff:view',
      'staff:manage',
      'staff:attendance',
      'staff:assign_unit',
      'staff:view_own',
    ],
  },
  {
    name: 'Attendance',
    to: '/admin/complaints/staff-attendance',
    icon: Users,
    requiredPermission: [
      'complaints:staff',
      'staff:attendance',
      'staff:manage',
      'staff:view',
      'staff:view_own',
    ],
  },
  {
    name: 'Assignee',
    to: '/admin/complaints/assignee',
    icon: Briefcase,
    requiredPermission: 'complaints:assignee',
  },
  {
    name: 'Issue Reports',
    to: '/admin/complaints/issue-reports',
    icon: TriangleAlert,
    requiredPermission: 'complaints:complaint_management',
  },
]

const ComplaintTopNav = () => {
  const { checkPermission } = useAuth()

  const filteredNavItems = navItems.filter((item) => checkPermission(item.requiredPermission))

  return <FeatureTabs items={filteredNavItems} label="Complaints" />
}

export default ComplaintTopNav
