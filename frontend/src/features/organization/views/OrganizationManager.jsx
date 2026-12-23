import React, { useEffect, useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { CContainer, CSpinner, CAlert } from '@coreui/react'
import {
  Ban,
  Building2,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Eye,
  House,
  LockOpen,
  MapPin,
  PackageOpen,
  Plus,
  Search,
  Users,
} from 'lucide-react'
import useOrganizationManager from '../hooks/useOrganizationManager.js'
import apiClient from '../../../services/apiClient'
import StatBand from '../../../components/common/StatBand'
import PlatformHeroBanner from '../../../components/common/PlatformHeroBanner'
import '../styles/_organization.scss'

/**
 * Super Admin View container listing system organizations with Block/Unblock toggle triggers.
 * Redesigned with NAHOM Dark Navy & Primary Orange SaaS visual style matching Reference Image 2.
 */
export const OrganizationManager = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    organizations,
    total,
    totalPages,
    page,
    loading,
    error,
    fetchOrgs,
    toggleStatus,
    viewDetails,
  } = useOrganizationManager()

  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [pageSize, setPageSize] = useState(10)
  const [platformTotals, setPlatformTotals] = useState(null)

  useEffect(() => {
    fetchOrgs(1, pageSize)
  }, [fetchOrgs, pageSize])

  // Platform-wide totals (not just the communities on the current page).
  useEffect(() => {
    let mounted = true
    apiClient
      .get('/admin-analytics/dashboard')
      .then((res) => {
        if (mounted) setPlatformTotals(res.data?.data || res.data || null)
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [])

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      fetchOrgs(newPage, pageSize)
    }
  }

  const metrics = useMemo(() => {
    const fmt = (n) => new Intl.NumberFormat().format(Number(n) || 0)
    const totalCount = platformTotals?.totalOrganizations ?? (total || organizations.length)
    const hasTotals = platformTotals != null
    const totalVillas = hasTotals
      ? platformTotals.totalVillas
      : organizations.reduce((sum, org) => sum + (org.villaCount || 0), 0)
    const totalUsers = hasTotals
      ? platformTotals.totalMembers
      : organizations.reduce((sum, org) => sum + (org.userCount || 0), 0)
    const activeCount = hasTotals
      ? platformTotals.activeOrganizations
      : organizations.filter((o) => o.status === 'Active').length
    const activeShare = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0

    return {
      totalCommunities: fmt(totalCount),
      totalVillas: fmt(totalVillas),
      totalUsers: fmt(totalUsers),
      activeCommunities: fmt(activeCount),
      activeShare,
      scopeLabel: hasTotals ? 'Across all communities' : 'On this page',
    }
  }, [organizations, total, platformTotals])

  const summary = [
    {
      key: 'communities',
      icon: Building2,
      label: 'Total Communities',
      value: metrics.totalCommunities,
      note: 'Registered on the platform',
    },
    {
      key: 'villas',
      icon: House,
      label: 'Total Villas',
      value: metrics.totalVillas,
      note: metrics.scopeLabel,
    },
    {
      key: 'users',
      icon: Users,
      label: 'Total Users',
      value: metrics.totalUsers,
      note: metrics.scopeLabel,
    },
    {
      key: 'active',
      icon: CircleCheck,
      label: 'Active Communities',
      value: metrics.activeCommunities,
      note: `${metrics.activeShare}% of communities`,
    },
  ]

  const filteredOrganizations = useMemo(() => {
    return organizations.filter((org) => {
      const matchesSearch = org.name?.toLowerCase().includes(searchTerm.toLowerCase()) || false
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'Active' && org.status === 'Active') ||
        (statusFilter === 'Pending' && org.status === 'Pending') ||
        (statusFilter === 'Blocked' && (org.status === 'Rejected' || org.status === 'Blocked'))
      return matchesSearch && matchesStatus
    })
  }, [organizations, searchTerm, statusFilter])

  return (
    <div className="org-manager-page">
      <CContainer fluid className="px-0">
        <PlatformHeroBanner
          eyebrow="Community Operations"
          titlePrefix="Community"
          titleHighlight="Manager"
          subtitle={t('superAdmin.orgManager.subtitle', {
            defaultValue: 'Manage all system communities, view status, and block/unblock access.',
          })}
          actionLabel="Add Community"
          actionIcon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
          onAction={() => navigate('/super-admin/organizations/create')}
        />

        <StatBand items={summary} />

        {/* MAIN COMMUNITIES TABLE CARD (Reference Image 2) */}
        <div className="org-manager-table">
          <div className="org-manager-table__header">
            <h3>Communities</h3>

            <div className="org-manager-table__controls">
              <div className="org-manager-table__search">
                <Search
                  size={18}
                  strokeWidth={1.75}
                  className="org-manager-table__search-icon"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  placeholder="Search communities..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="org-manager-table__input"
                />
              </div>

              <label className="org-manager-table__filter">
                <span>Status</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="org-manager-table__select"
                >
                  <option value="ALL">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Pending">Pending</option>
                  <option value="Blocked">Blocked</option>
                </select>
              </label>
            </div>
          </div>

          {error && (
            <div className="p-4">
              <CAlert color="danger" dismissible>
                {error}
              </CAlert>
            </div>
          )}

          {loading && organizations.length === 0 ? (
            <div className="org-manager-table__loading">
              <CSpinner color="warning" className="me-2" />
              <span>Loading communities...</span>
            </div>
          ) : (
            <>
              <div className="org-manager-table__scroll">
                <table className="org-manager-table__data">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Name</th>
                      <th>Villas</th>
                      <th>Users</th>
                      <th>Status</th>
                      <th>Created on</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrganizations.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="org-manager-table__empty">
                          <PackageOpen
                            size={40}
                            strokeWidth={1.75}
                            className="org-manager-table__empty-icon"
                            aria-hidden="true"
                          />
                          No communities found.
                        </td>
                      </tr>
                    ) : (
                      filteredOrganizations.map((org, idx) => {
                        const dateStr = org.createdAt
                          ? new Date(org.createdAt).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'N/A'
                        const timeStr = org.createdAt
                          ? new Date(org.createdAt).toLocaleTimeString('en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''
                        const locationParts = []
                        if (org.city) locationParts.push(org.city)
                        if (org.state) locationParts.push(org.state)
                        const locationString = locationParts.join(', ') || 'Location not specified'

                        return (
                          <tr key={org._id}>
                            <td className="org-manager-table__number">
                              {(page - 1) * pageSize + idx + 1}
                            </td>

                            <td>
                              <div className="org-manager-table__community">
                                {org.logo ? (
                                  <img
                                    src={org.logo}
                                    alt={org.name}
                                    className="org-manager-table__thumbnail"
                                  />
                                ) : (
                                  <div className="org-manager-table__thumbnail org-manager-table__thumbnail--initial">
                                    {org.name ? org.name.charAt(0).toUpperCase() : 'C'}
                                  </div>
                                )}
                                <div>
                                  <h4
                                    className="org-manager-table__community-name"
                                    onClick={() => viewDetails(org._id)}
                                  >
                                    {org.name}
                                  </h4>
                                  <span className="org-manager-table__location">
                                    <MapPin size={12} strokeWidth={1.75} aria-hidden="true" />
                                    {locationString}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td>
                              <span className="org-manager-table__count">
                                {org.villaCount ?? 0} Villas
                              </span>
                            </td>

                            <td>
                              <span className="org-manager-table__count">
                                {org.userCount ?? 0} Users
                              </span>
                            </td>

                            <td>
                              {org.status === 'Active' ? (
                                <span className="org-manager-table__status org-manager-table__status--active">
                                  <span></span>
                                  ACTIVE
                                </span>
                              ) : org.status === 'Pending' ? (
                                <span className="org-manager-table__status org-manager-table__status--pending">
                                  <span></span>
                                  PENDING
                                </span>
                              ) : (
                                <span className="org-manager-table__status org-manager-table__status--blocked">
                                  <span></span>
                                  BLOCKED
                                </span>
                              )}
                            </td>

                            <td>
                              <div className="org-manager-table__date">{dateStr}</div>
                              <div className="org-manager-table__time">{timeStr}</div>
                            </td>

                            <td>
                              <div className="org-manager-table__actions">
                                <button
                                  type="button"
                                  onClick={() => viewDetails(org._id)}
                                  title="View Details"
                                  className="org-manager-table__action"
                                >
                                  <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => toggleStatus(org._id, org.status)}
                                  title={
                                    org.status === 'Active'
                                      ? 'Block Community'
                                      : 'Unblock Community'
                                  }
                                  className="org-manager-table__action"
                                >
                                  {org.status === 'Active' ? (
                                    <Ban size={16} strokeWidth={1.75} />
                                  ) : (
                                    <LockOpen size={16} strokeWidth={1.75} />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="org-manager-table__footer">
                <div>
                  {filteredOrganizations.length === 0
                    ? 'No communities to show'
                    : `Showing ${(page - 1) * pageSize + 1} to ${
                        (page - 1) * pageSize + filteredOrganizations.length
                      } of ${total || filteredOrganizations.length} communities`}
                </div>

                <div className="org-manager-table__pagination-area">
                  <label className="org-manager-table__rows-per-page">
                    <span>Rows per page</span>
                    <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
                      <option value="10">10</option>
                      <option value="20">20</option>
                      <option value="50">50</option>
                    </select>
                  </label>

                  <div className="org-manager-table__pagination">
                    <button
                      disabled={page === 1}
                      onClick={() => handlePageChange(page - 1)}
                      className="org-manager-table__pagination-button"
                    >
                      <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                    </button>

                    <button className="org-manager-table__pagination-button org-manager-table__pagination-button--active">
                      {page}
                    </button>

                    <button
                      disabled={page >= totalPages}
                      onClick={() => handlePageChange(page + 1)}
                      className="org-manager-table__pagination-button"
                    >
                      <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </CContainer>
    </div>
  )
}

export default OrganizationManager
