import React, { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Building2, DoorOpen, House, Plus, TriangleAlert, Users } from 'lucide-react'
import apiClient from '../../../services/apiClient'
import DashboardButton from '../../../components/dashboard/DashboardButton'
import DashboardStatCard from '../../../components/dashboard/DashboardStatCard'
import ToolDeck from '../../../components/dashboard/ToolDeck'
import PlatformHeroBanner from '../../../components/common/PlatformHeroBanner'
import OccupancyRing from './OccupancyRing'

const actionDescriptions = {
  'user-management': 'Manage residents and access.',
  'unit-management': 'View and organize every villa.',
  'role-builder': 'Set roles and permissions.',
  'integration-hub': 'Connect your workspace tools.',
  'visitor-management': 'Review visitor activity.',
  'amenities-bookings': 'Manage amenities and bookings.',
  'notice-board': 'Publish community updates.',
  'complaints-maintenance': 'Track service requests.',
  'billing-invoices': 'Review billing and invoices.',
  'community-manager': 'Manage community workspaces.',
  'audit-logs': 'Review platform activity.',
  'issue-reports': 'Review reported issues.',
  'workspace-settings': 'Choose modules and workspace details.',
  invitations: 'Follow up on sent invitations.',
  'staff-management': 'Manage staff and vendors.',
}

export const AdminDashboard = ({ groups, userName }) => {
  const { t } = useTranslation()
  const [stats, setStats] = useState({ total: 0, vacant: 0, occupied: 0, residents: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [statsError, setStatsError] = useState(false)

  const loadStats = useCallback(async () => {
    setStatsLoading(true)
    setStatsError(false)

    const [villaResult, userResult] = await Promise.allSettled([
      apiClient.get('/villas/stats'),
      apiClient.get('/users?limit=1'),
    ])

    const updates = {}

    if (villaResult.status === 'fulfilled') {
      const summary = villaResult.value.data || {}
      updates.total = summary.total || 0
      updates.vacant = summary.vacant || 0
      updates.occupied = (summary.ownerOccupied || 0) + (summary.tenantOccupied || 0)
    }

    if (userResult.status === 'fulfilled') {
      updates.residents = userResult.value.data?.pagination?.totalRecords || 0
    }

    setStats((currentStats) => ({ ...currentStats, ...updates }))
    setStatsError(villaResult.status === 'rejected' || userResult.status === 'rejected')
    setStatsLoading(false)
  }, [])

  useEffect(() => {
    const requestId = window.setTimeout(() => {
      void loadStats()
    }, 0)

    return () => window.clearTimeout(requestId)
  }, [loadStats])

  const villaPath = groups
    .flatMap((category) => category.cards)
    .find((card) => card.to === '/villas')?.to

  return (
    <div className="admin-portal-dashboard" data-refresh={statsLoading ? 'busy' : 'done'}>
      <PlatformHeroBanner
        photo
        titlePrefix={t('dashboard.welcomeBack', {
          defaultValue: 'Welcome back, {{userName}}',
          userName,
        })}
        subtitle="Monitor your community at a glance and move straight to the tools your team uses most."
        meta={
          <span className="platform-hero-chip">
            <span className="platform-hero-chip__dot" aria-hidden="true" />
            Live
          </span>
        }
      >
        {villaPath && (
          <Link to={villaPath} className="platform-hero__btn platform-hero__btn--primary">
            <Plus size={16} aria-hidden="true" />
            Add villa
          </Link>
        )}
      </PlatformHeroBanner>

      {statsError && (
        <div className="dashboard-stats-alert" role="alert">
          <TriangleAlert size={18} className="dashboard-stats-alert__icon" aria-hidden="true" />
          <span>
            Some dashboard figures could not be refreshed. Existing figures remain available.
          </span>
          <DashboardButton onClick={loadStats} disabled={statsLoading}>
            Retry
          </DashboardButton>
        </div>
      )}

      {/* Quick Stats Grid */}
      <div className="dash-stats dash-stats--ring" aria-busy={statsLoading}>
        <OccupancyRing occupied={stats.occupied} total={stats.total} loading={statsLoading} />
        <DashboardStatCard
          label="Villas"
          icon={<Building2 size={17} />}
          value={stats.total}
          helper={stats.total ? `${stats.total} villas configured` : 'No villas added yet'}
          loading={statsLoading}
        />
        <DashboardStatCard
          label="Occupied"
          icon={<House size={17} />}
          value={stats.occupied}
          helper={
            stats.total ? `${stats.occupied} villas currently occupied` : 'No occupied villas yet'
          }
          loading={statsLoading}
        />
        <DashboardStatCard
          label="Vacant"
          icon={<DoorOpen size={17} />}
          value={stats.vacant}
          helper={stats.total ? `${stats.vacant} villas available` : 'No vacant villas yet'}
          loading={statsLoading}
        />
        <DashboardStatCard
          label="Total Residents"
          icon={<Users size={17} />}
          value={stats.residents}
          helper={stats.residents ? 'Residents in this community' : 'No residents added yet'}
          loading={statsLoading}
        />
      </div>

      {!statsLoading && !statsError && stats.total === 0 && villaPath && (
        <section className="dashboard-setup-card" aria-labelledby="dashboard-setup-title">
          <div>
            <span className="dashboard-setup-card__eyebrow">GET STARTED</span>
            <h2 id="dashboard-setup-title">Get your community set up</h2>
            <p>Add your first villa to begin organizing residents, units, and services.</p>
            <div
              className="dashboard-setup-progress"
              role="progressbar"
              aria-label="Community setup progress"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow="0"
            >
              <span />
            </div>
          </div>
          <DashboardButton as={Link} to={villaPath} variant="primary">
            Continue setup
          </DashboardButton>
        </section>
      )}

      <ToolDeck
        label="Community tools"
        groups={groups.map((category) => ({
          id: category.id,
          title: t(category.titleKey, { defaultValue: category.title }),
          tools: category.cards.map((card) => ({
            id: card.id,
            to: card.to,
            icon: card.icon,
            title: t(card.titleKey, { defaultValue: card.name }),
            description: actionDescriptions[card.id] || 'Open this workspace tool.',
          })),
        }))}
      />
    </div>
  )
}

AdminDashboard.propTypes = {
  groups: PropTypes.array.isRequired,
  userName: PropTypes.string.isRequired,
}

export default AdminDashboard
