import React, { useEffect, useState } from 'react'
import apiClient from '../../../../services/apiClient'
import { usePlatformBilling } from '../../hooks/usePlatformBilling'

const numberFormat = new Intl.NumberFormat()

const KPI_CARDS = [
  {
    key: 'openEnquiries',
    label: 'Open Enquiries',
    foot: 'New, qualified or demo scheduled',
    page: 'enquiries',
  },
  {
    key: 'pendingApprovals',
    label: 'Quotes Awaiting Action',
    foot: 'Draft quotes not yet sent',
    page: 'quotes',
  },
  {
    key: 'activeTrials',
    label: 'Active Free Trials',
    foot: 'Communities currently on trial',
    page: 'subscriptions',
  },
  {
    key: 'activeSubscriptions',
    label: 'Active Subscriptions',
    foot: 'Paying or renewed plans',
    page: 'subscriptions',
  },
]

const DashboardPage = () => {
  const { changePage } = usePlatformBilling()
  const [stats, setStats] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let mounted = true
    apiClient
      .get('/admin-analytics/dashboard')
      .then((res) => {
        if (mounted) setStats(res.data?.data || res.data || {})
      })
      .catch(() => mounted && setFailed(true))
    return () => {
      mounted = false
    }
  }, [])

  const valueFor = (key) => {
    if (failed) return '—'
    if (!stats) return '…'
    return numberFormat.format(Number(stats[key]) || 0)
  }

  return (
    <section id="page-dashboard" className="page">
      <div className="page-head">
        <div>
          <h1>Platform Overview</h1>
          <div className="sub">Sales, pricing, billing and provisioning at a glance.</div>
        </div>
        <div className="actions">
          <button className="btn primary" onClick={() => changePage('enquiries')}>
            Open CRM Workspace
          </button>
        </div>
      </div>

      {failed && (
        <div className="alert alert-warning">
          Live figures could not be loaded. Please refresh the page to try again.
        </div>
      )}

      <div className="cards">
        {KPI_CARDS.map((card) => (
          <button
            key={card.key}
            type="button"
            className="card kpi-card-link"
            onClick={() => changePage(card.page)}
          >
            <div className="kpi-label">{card.label}</div>
            <div className="kpi-value">{valueFor(card.key)}</div>
            <div className="kpi-foot">{card.foot}</div>
          </button>
        ))}
      </div>
    </section>
  )
}

export default DashboardPage
