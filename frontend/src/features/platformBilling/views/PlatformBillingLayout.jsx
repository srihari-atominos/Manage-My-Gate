import React from 'react'
import CIcon from '@coreui/icons-react'
import {
  cilSpeedometer,
  cilMoney,
  cilInbox,
  cilDescription,
  cilCart,
  cilNotes,
  cilLoopCircular,
  cilCalendar,
  cilChatBubble,
} from '@coreui/icons'
import { usePlatformBilling } from '../hooks/usePlatformBilling'
import PlatformHeroBanner from '../../../components/common/PlatformHeroBanner'
import '../styles/_platformBilling.scss'

// Page Components
import DashboardPage from './pages/DashboardPage'
import MasterPricingManagement from '../../pricing/views/MasterPricingManagement'
import EnquiriesPage from './pages/EnquiriesPage'
import OrderDetailsView from './pages/OrderDetailsView.jsx'
import InvoiceLedgerView from './pages/InvoiceLedgerView.jsx'
import SubscriptionManagerView from './pages/SubscriptionManagerView.jsx'
import PlatformQuotesView from './pages/PlatformQuotesView.jsx'
import ProvisioningJobsView from './pages/ProvisioningJobsView.jsx'
import ConversationsView from './pages/ConversationsView.jsx'
import EmptyGridView from './pages/EmptyGridView.jsx'

const navGroups = [
  {
    group: 'Platform',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: cilSpeedometer },
      { id: 'pricing', label: 'Master Pricing', icon: cilMoney },
      { id: 'enquiries', label: 'Enquiries', icon: cilInbox },
      { id: 'quotes', label: 'Quotes', icon: cilDescription },
      { id: 'orders', label: 'Orders', icon: cilCart },
      { id: 'invoices', label: 'Invoices', icon: cilNotes },
      { id: 'subscriptions', label: 'Subscriptions', icon: cilLoopCircular },
    ],
  },
  {
    group: 'CRM',
    items: [
      { id: 'meetings', label: 'Meetings', icon: cilCalendar },
      { id: 'conversations', label: 'Conversations', icon: cilChatBubble },
    ],
  },
]

const PlatformBillingLayout = () => {
  const { activePage, changePage, fetchAllData } = usePlatformBilling()

  React.useEffect(() => {
    fetchAllData()
  }, [])

  const renderContent = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />
      case 'pricing':
        return <MasterPricingManagement />
      case 'enquiries':
        return <EnquiriesPage />
      case 'quotes':
        return <PlatformQuotesView />
      case 'orders':
        return <OrderDetailsView />
      case 'invoices':
        return <InvoiceLedgerView />
      case 'subscriptions':
        return <SubscriptionManagerView />
      case 'provisioning':
        return <ProvisioningJobsView />
      case 'meetings':
        return <EmptyGridView title="Meetings" sub="Calendar Grid" />
      case 'conversations':
        return <ConversationsView />
      default:
        return <DashboardPage />
    }
  }

  return (
    <div className="platform-billing-shell">
      <PlatformHeroBanner
        eyebrow="Revenue & Growth"
        titlePrefix="Sales &"
        titleHighlight="Billing"
        subtitle="Enquiries, quotes, orders, invoices and subscriptions for every community on the platform."
      />
      <div className="platform-billing-module">
        <div className="app">
          {/* ── Top navigation bar (Notice Board style) ── */}
          <nav className="top-nav" aria-label="Platform Billing Navigation">
            {navGroups.map((group, gIdx) => (
              <div className="top-nav-group" key={group.group}>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => changePage(item.id)}
                    className={`nav-item${activePage === item.id ? ' active' : ''}`}
                    aria-current={activePage === item.id ? 'page' : undefined}
                  >
                    <CIcon icon={item.icon} className="nav-item__icon" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                ))}
                {gIdx < navGroups.length - 1 && <div className="nav-divider" />}
              </div>
            ))}
          </nav>

          {/* ── Main content area ── */}
          <main className="main">
            <div className="content">{renderContent()}</div>
          </main>
        </div>
      </div>
    </div>
  )
}

export default PlatformBillingLayout
