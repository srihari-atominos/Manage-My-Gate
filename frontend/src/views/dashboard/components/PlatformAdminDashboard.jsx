import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { useTranslation } from 'react-i18next'
import CIcon from '@coreui/icons-react'
import {
  cilArrowRight,
  cilBuilding,
  cilChartLine,
  cilCreditCard,
  cilList,
  cilPeople,
  cilReload,
  cilSettings,
  cilWarning,
} from '@coreui/icons'
import apiClient from '../../../services/apiClient'
import PlatformHeroBanner from '../../../components/common/PlatformHeroBanner'
import ServerHealthDials from '../../../features/serverHealth/components/ServerHealthDials'
import './_platformAdminDashboard.scss'

const EMPTY_STATS = {
  totalOrganizations: 0,
  totalMembers: 0,
  totalIssues: 0,
  openIssues: 0,
  activeSubscriptions: 0,
  activeTrials: 0,
  openEnquiries: 0,
  pendingApprovals: 0,
}

const numberFormat = new Intl.NumberFormat()
const formatCount = (value) => numberFormat.format(Number(value) || 0)

// Curated platform tools. Routes match routes.js / _nav.jsx.
const PLATFORM_TOOLS = [
  {
    key: 'communities',
    title: 'Community Manager',
    description: 'Onboard, configure and monitor every community workspace.',
    to: '/super-admin/organizations',
    icon: cilBuilding,
  },
  {
    key: 'crm',
    title: 'Sales & CRM',
    description: 'Follow enquiries, demos, quotes and trial conversions.',
    to: '/super-admin/crm',
    icon: cilChartLine,
  },
  {
    key: 'issues',
    title: 'Issue Reports',
    description: 'Triage problems reported by communities and residents.',
    to: '/super-admin/issue-reports',
    icon: cilWarning,
  },
  {
    key: 'audit',
    title: 'Audit Logs',
    description: 'Review governance events and container logs.',
    to: '/super-admin/audit-logs',
    icon: cilList,
  },
  {
    key: 'settings',
    title: 'Workspace Settings',
    description: 'Platform workspace profile and configuration.',
    to: '/workspace/settings',
    icon: cilSettings,
  },
]

const greetingFor = (date) => {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

const StatSkeleton = () => (
  <div className="pad-kpi pad-kpi--skeleton" aria-hidden="true">
    <div className="pad-skeleton pad-skeleton--chip" />
    <div className="pad-skeleton pad-skeleton--label" />
    <div className="pad-skeleton pad-skeleton--value" />
    <div className="pad-skeleton pad-skeleton--meta" />
  </div>
)

const PlatformAdminDashboard = ({ groups = [], userName = 'Admin' }) => {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [stats, setStats] = useState(EMPTY_STATS)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const diskAlert = useSelector((state) => Boolean(state.serverHealth?.disk?.isEarlyAlert))
  const healthError = useSelector((state) => Boolean(state.serverHealth?.error))

  const loadStats = useCallback(async () => {
    const res = await apiClient.get('/admin-analytics/dashboard')
    const data = res.data?.data || res.data || {}
    return Object.keys(EMPTY_STATS).reduce((acc, key) => {
      acc[key] = Number(data[key]) || 0
      return acc
    }, {})
  }, [])

  const refresh = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true)
      try {
        const next = await loadStats()
        setStats(next)
        setLoadError(false)
      } catch {
        setLoadError(true)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [loadStats],
  )

  useEffect(() => {
    let mounted = true
    loadStats()
      .then((next) => {
        if (!mounted) return
        setStats(next)
        setLoadError(false)
      })
      .catch(() => mounted && setLoadError(true))
      .finally(() => mounted && setLoading(false))
    return () => {
      mounted = false
    }
  }, [loadStats])

  // Workspace Settings is permission-gated in the sidebar; mirror that here.
  // All other tools are platform-only routes every platform admin can open.
  const tools = useMemo(() => {
    const permittedPaths = new Set(
      groups.flatMap((g) => (g.cards || g.items || []).map((card) => card.to)).filter(Boolean),
    )
    return PLATFORM_TOOLS.filter(
      (tool) => tool.key !== 'settings' || permittedPaths.size === 0 || permittedPaths.has(tool.to),
    )
  }, [groups])

  const show = (value) => (loadError ? '—' : formatCount(value))

  const kpis = [
    {
      key: 'orgs',
      label: 'Communities',
      value: show(stats.totalOrganizations),
      meta: 'Registered on the platform',
      icon: cilBuilding,
      tone: 'primary',
      to: '/super-admin/organizations',
    },
    {
      key: 'members',
      label: 'Members',
      value: show(stats.totalMembers),
      meta: 'Active user accounts',
      icon: cilPeople,
      tone: 'info',
    },
    {
      key: 'subs',
      label: 'Active Subscriptions',
      value: show(stats.activeSubscriptions),
      meta: loadError ? 'Unavailable' : `${formatCount(stats.activeTrials)} on trial`,
      icon: cilCreditCard,
      tone: 'success',
      to: '/super-admin/crm',
    },
    {
      key: 'issues',
      label: 'Open Issues',
      value: show(stats.openIssues),
      meta: loadError ? 'Unavailable' : `${formatCount(stats.totalIssues)} reported in total`,
      icon: cilWarning,
      tone: stats.openIssues > 0 && !loadError ? 'danger' : 'neutral',
      to: '/super-admin/issue-reports',
    },
  ]

  const pipeline = [
    { key: 'enq', label: 'Open enquiries', value: stats.openEnquiries },
    { key: 'quotes', label: 'Draft quotes', value: stats.pendingApprovals },
    { key: 'trials', label: 'Active trials', value: stats.activeTrials },
  ]

  const now = new Date()
  const today = now.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  let statusChip = { tone: '', text: 'All systems operational' }
  if (healthError) statusChip = { tone: 'danger', text: 'Server telemetry unavailable' }
  else if (diskAlert) statusChip = { tone: 'warn', text: 'Disk space needs attention' }

  return (
    <div className="platform-admin-dashboard">
      <PlatformHeroBanner
        eyebrow="Platform Administration"
        titlePrefix={`${greetingFor(now)},`}
        titleHighlight={userName}
        subtitle="A live view of every community, member, subscription and server on the Nahom platform."
        meta={
          <>
            <span className="platform-hero-chip">
              <span
                className={`platform-hero-chip__dot${statusChip.tone ? ` platform-hero-chip__dot--${statusChip.tone}` : ''}`}
              />
              {statusChip.text}
            </span>
            <span className="platform-hero-chip">{today}</span>
          </>
        }
        secondaryActionLabel={refreshing ? 'Refreshing…' : 'Refresh'}
        onSecondaryAction={() => !refreshing && refresh(true)}
        actionLabel="Manage Communities"
        actionIcon={<CIcon icon={cilBuilding} />}
        onAction={() => navigate('/super-admin/organizations')}
      />

      {/* KPI row */}
      <div className="pad-kpi-grid">
        {loading
          ? kpis.map((k) => <StatSkeleton key={k.key} />)
          : kpis.map((k) => {
              const Tag = k.to ? 'button' : 'div'
              return (
                <Tag
                  key={k.key}
                  type={k.to ? 'button' : undefined}
                  className={`pad-kpi pad-kpi--${k.tone}${k.to ? ' pad-kpi--link' : ''}`}
                  onClick={k.to ? () => navigate(k.to) : undefined}
                >
                  <div className="pad-kpi__head">
                    <span className="pad-kpi__icon">
                      <CIcon icon={k.icon} />
                    </span>
                    {k.to && <CIcon icon={cilArrowRight} className="pad-kpi__arrow" />}
                  </div>
                  <div className="pad-kpi__label">{k.label}</div>
                  <div className="pad-kpi__value">{k.value}</div>
                  <div className="pad-kpi__meta">{k.meta}</div>
                </Tag>
              )
            })}
      </div>

      {/* Sales pipeline strip */}
      {!loading && !loadError && (
        <div className="pad-pipeline">
          <div className="pad-pipeline__title">
            <CIcon icon={cilChartLine} />
            Sales pipeline
          </div>
          <div className="pad-pipeline__items">
            {pipeline.map((p) => (
              <div key={p.key} className="pad-pipeline__item">
                <span className="pad-pipeline__value">{formatCount(p.value)}</span>
                <span className="pad-pipeline__label">{p.label}</span>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="pad-link-btn"
            onClick={() => navigate('/super-admin/crm')}
          >
            Open CRM
            <CIcon icon={cilArrowRight} />
          </button>
        </div>
      )}

      {/* Server health */}
      <section className="pad-section">
        <header className="pad-section__header">
          <div>
            <h2 className="pad-section__title">Server health</h2>
            <p className="pad-section__subtitle">
              Live CPU, memory and disk usage of the production server.
            </p>
          </div>
        </header>
        <ServerHealthDials />
      </section>

      {/* Platform tools */}
      {tools.length > 0 && (
        <section className="pad-section">
          <header className="pad-section__header">
            <div>
              <h2 className="pad-section__title">
                {t('dashboard.categories.platformManagement', 'Platform management')}
              </h2>
              <p className="pad-section__subtitle">Jump straight into the tools you use most.</p>
            </div>
          </header>
          <div className="pad-tools-grid">
            {tools.map((tool) => (
              <button
                key={tool.key}
                type="button"
                className="pad-tool"
                onClick={() => navigate(tool.to)}
              >
                <span className="pad-tool__icon">
                  <CIcon icon={tool.icon} />
                </span>
                <span className="pad-tool__body">
                  <span className="pad-tool__title">{tool.title}</span>
                  <span className="pad-tool__desc">{tool.description}</span>
                </span>
                <CIcon icon={cilArrowRight} className="pad-tool__arrow" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export default PlatformAdminDashboard
