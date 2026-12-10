import React, { useEffect, useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { CContainer, CRow, CCol, CSpinner, CAlert } from '@coreui/react'
import useOrganizationManager from '../hooks/useOrganizationManager.js'
import apiClient from '../../../services/apiClient'
import PlatformHeroBanner from '../../../components/common/PlatformHeroBanner'
import '../styles/_organization.scss'

const Icon = ({ icon, width = 16, className = '' }) => {
  const size = `${width}px`
  switch (icon) {
    case 'solar:buildings-bold-duotone':
    case 'solar:city-bold-duotone':
    case 'solar:home-bold-duotone':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M3 21h18M5 21V7l7-4 7 4v14M9 18h6" />
        </svg>
      )
    case 'solar:users-group-two-rounded-bold-duotone':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    case 'solar:check-circle-bold-duotone':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      )
    case 'solar:arrow-right-up-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <line x1="7" y1="17" x2="17" y2="7" />
          <polyline points="7 7 17 7 17 17" />
        </svg>
      )
    case 'solar:magnifer-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      )
    case 'solar:add-circle-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="16" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      )
    case 'solar:box-minimalistic-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        </svg>
      )
    case 'solar:map-point-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      )
    case 'solar:folder-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      )
    case 'solar:eye-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )
    case 'solar:ban-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
        </svg>
      )
    case 'solar:pen-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
      )
    case 'solar:menu-dots-bold':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="currentColor"
          className={className}
        >
          <circle cx="12" cy="5" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="12" cy="19" r="2" />
        </svg>
      )
    case 'solar:alt-arrow-left-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <polyline points="15 18 9 12 15 6" />
        </svg>
      )
    case 'solar:alt-arrow-right-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      )
    case 'solar:lock-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      )
    case 'solar:unlock-linear':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 9.9-1" />
        </svg>
      )
    default:
      return null
  }
}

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
          actionIcon={<Icon icon="solar:add-circle-linear" width="16" />}
          onAction={() => navigate('/super-admin/organizations/create')}
        />

        {/* 4 SUMMARY METRIC CARDS STRIP (Reference Image 2) */}
        <CRow className="org-manager-metrics g-4 mb-6">
          <CCol xs={12} sm={6} lg={3}>
            <div className="org-manager-stat-card">
              <div className="org-manager-stat-card__icon">
                <Icon icon="solar:city-bold-duotone" width="28" />
              </div>
              <div className="org-manager-stat-card__content">
                <p>Total Communities</p>
                <h3>{metrics.totalCommunities}</h3>
                <span>Registered on the platform</span>
              </div>
            </div>
          </CCol>

          <CCol xs={12} sm={6} lg={3}>
            <div className="org-manager-stat-card">
              <div className="org-manager-stat-card__icon org-manager-stat-card__icon--accent">
                <Icon icon="solar:home-bold-duotone" width="28" />
              </div>
              <div className="org-manager-stat-card__content">
                <p>Total Villas</p>
                <h3>{metrics.totalVillas}</h3>
                <span>{metrics.scopeLabel}</span>
              </div>
            </div>
          </CCol>

          <CCol xs={12} sm={6} lg={3}>
            <div className="org-manager-stat-card">
              <div className="org-manager-stat-card__icon">
                <Icon icon="solar:users-group-two-rounded-bold-duotone" width="28" />
              </div>
              <div className="org-manager-stat-card__content">
                <p>Total Users</p>
                <h3>{metrics.totalUsers}</h3>
                <span>{metrics.scopeLabel}</span>
              </div>
            </div>
          </CCol>

          <CCol xs={12} sm={6} lg={3}>
            <div className="org-manager-stat-card">
              <div className="org-manager-stat-card__icon org-manager-stat-card__icon--success">
                <Icon icon="solar:check-circle-bold-duotone" width="28" />
              </div>
              <div className="org-manager-stat-card__content">
                <p>Active Communities</p>
                <h3>{metrics.activeCommunities}</h3>
                <span className="org-manager-stat-card__trend">
                  {metrics.activeShare}% of communities
                </span>
              </div>
            </div>
          </CCol>
        </CRow>

        {/* MAIN COMMUNITIES TABLE CARD (Reference Image 2) */}
        <div className="org-manager-table">
          <div className="org-manager-table__header">
            <h3>Communities</h3>

            <div className="org-manager-table__controls">
              <div className="org-manager-table__search">
                <Icon
                  icon="solar:magnifer-linear"
                  width="18"
                  className="org-manager-table__search-icon"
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

              <button
                type="button"
                onClick={() => navigate('/super-admin/organizations/create')}
                className="org-manager-table__create"
              >
                <Icon icon="solar:add-circle-linear" width="16" />
                <span>Add Community</span>
              </button>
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
                          <Icon
                            icon="solar:box-minimalistic-linear"
                            width="40"
                            className="org-manager-table__empty-icon"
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
                                    <Icon icon="solar:map-point-linear" width="12" />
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
                                  <Icon icon="solar:eye-linear" width="16" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => viewDetails(org._id)}
                                  title="Edit Community"
                                  className="org-manager-table__action"
                                >
                                  <Icon icon="solar:pen-linear" width="16" />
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
                                  <Icon
                                    icon={
                                      org.status === 'Active'
                                        ? 'solar:ban-linear'
                                        : 'solar:unlock-linear'
                                    }
                                    width="16"
                                  />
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
                      <Icon icon="solar:alt-arrow-left-linear" width="16" />
                    </button>

                    <button className="org-manager-table__pagination-button org-manager-table__pagination-button--active">
                      {page}
                    </button>

                    <button
                      disabled={page >= totalPages}
                      onClick={() => handlePageChange(page + 1)}
                      className="org-manager-table__pagination-button"
                    >
                      <Icon icon="solar:alt-arrow-right-linear" width="16" />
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
