import React from 'react'
import PropTypes from 'prop-types'
import { Gauge, Settings, Wallet } from 'lucide-react'
import FeatureTabs from '../../../components/common/FeatureTabs'
import usePermission from '../../../hooks/usePermission'

/**
 * BillingTopNav
 *
 * Top navigation bar for the Billing module.
 * Matches the same visual pattern used by VisitorTopNav.
 */
export const BillingTopNav = ({ activeTab, onTabChange }) => {
  const hasDashboard = usePermission('billing', 'dashboard')
  const hasActionCenter = usePermission('billing', 'action_center')
  const hasAssessmentManager = usePermission('billing', 'assessment_manager')

  const navItems = [
    { id: 'dashboard', name: 'Dashboard', icon: Gauge, show: hasDashboard },
    { id: 'action-center', name: 'Action Center', icon: Wallet, show: hasActionCenter },
    {
      id: 'assessment-manager',
      name: 'Assessment Manager',
      icon: Settings,
      show: hasAssessmentManager,
    },
  ].filter((item) => item.show)

  return (
    <FeatureTabs items={navItems} activeId={activeTab} onSelect={onTabChange} label="Billing" />
  )
}

BillingTopNav.propTypes = {
  activeTab: PropTypes.string.isRequired,
  onTabChange: PropTypes.func.isRequired,
}

export default BillingTopNav
