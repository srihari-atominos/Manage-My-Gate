import React from 'react'
import { Gauge, ScrollText, Settings } from 'lucide-react'
import FeatureTabs from '../../../components/common/FeatureTabs'
import { useAuth } from '../../auth/hooks/useAuth.js'

const navItems = [
  {
    name: 'Dashboard',
    to: '/admin/notices/dashboard',
    icon: Gauge,
    requiredPermission: 'notices:dashboard',
  },
  {
    name: 'Active Board',
    to: '/notices/board',
    icon: ScrollText,
    requiredPermission: 'notices:active_board',
  },
  {
    name: 'Manage Notices',
    to: '/admin/notices/manage',
    icon: Settings,
    requiredPermission: 'notices:manage_notices',
  },
  {
    name: 'Polls',
    to: '/notices/polls',
    icon: ScrollText,
    requiredPermission: 'notices:polls',
  },
]

const NoticeBoardTopNav = () => {
  const { checkPermission } = useAuth()

  const filteredNavItems = navItems.filter((item) => checkPermission(item.requiredPermission))

  return <FeatureTabs items={filteredNavItems} label="Notice board" />
}

export default NoticeBoardTopNav
