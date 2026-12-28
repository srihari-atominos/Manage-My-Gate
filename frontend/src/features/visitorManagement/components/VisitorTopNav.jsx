import React from 'react'
import { useSelector } from 'react-redux'
import { Gauge, QrCode, ScrollText, Settings, ShieldCheck, Users } from 'lucide-react'
import FeatureTabs from '../../../components/common/FeatureTabs'
import { getAllowedAdminVisitorTabs } from '../utils/visitorAdminTabs.js'

export const VisitorTopNav = ({ activeTab, onTabChange }) => {
  const user = useSelector((state) => state.auth.user)
  const context = user?.visitorContext || 'None'

  let navItems = []

  // Determine top navigation options based on context view state
  if (context === 'Resident') {
    navItems = [
      { name: 'Create Pass', id: 'create', icon: QrCode },
      { name: 'Walk-in Approval', id: 'walkin', icon: ShieldCheck },
    ]
  } else if (context === 'Admin') {
    navItems = [
      { name: 'Dashboard Overview', id: 'overview', icon: Gauge },
      { name: 'Create Pass', id: 'create', icon: QrCode },
      { name: 'Walk-in Approval', id: 'walkin', icon: ShieldCheck },
      { name: 'Visitor Logs', id: 'logs', icon: ScrollText },
      { name: 'Blacklist Settings', id: 'blacklist', icon: Settings },
      { name: 'Walk-In Settings', id: 'settings', icon: Settings },
    ]
    const allowed = getAllowedAdminVisitorTabs(user)
    navItems = navItems.filter((item) => allowed.includes(item.id))
  } else if (context === 'Guard') {
    navItems = [
      { name: 'Invite visitor', id: 'invite', icon: Users },
      { name: 'Walk-in Queue', id: 'walkin', icon: ShieldCheck },
      { name: 'Scanner', id: 'scanner', icon: QrCode },
      { name: 'Live entries', id: 'live', icon: ScrollText },
      { name: 'Villa Directory', id: 'directory', icon: Users },
    ]
  }

  if (navItems.length === 0) return null

  return (
    <FeatureTabs
      items={navItems}
      activeId={activeTab}
      onSelect={onTabChange}
      label="Visitor management"
    />
  )
}

export default VisitorTopNav
