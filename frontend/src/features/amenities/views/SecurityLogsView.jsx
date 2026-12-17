import React, { useState } from 'react'
import AmenitiesTopNav from '../components/AmenitiesTopNav.jsx'
import SecurityLogDetailsDrawer from '../components/admin/SecurityLogDetailsDrawer.jsx'
import useSecurityLogs from '../hooks/useSecurityLogs.js'
import '../styles/_amenities.scss'
import Glyph from '../../../components/common/Glyph'

// ── Helpers ─────────────────────────────────────────────────────────────────

const SCAN_TYPE_META = {
  Entry: { color: 'success', icon: 'fa-door-open', label: 'Entry Granted' },
  Exit: { color: 'info', icon: 'fa-door-closed', label: 'Exit Recorded' },
  Denied: { color: 'danger', icon: 'fa-hand', label: 'Access Denied' },
  'Manual Verification': { color: 'warning', icon: 'fa-user-check', label: 'Manual Verification' },
  Refund: { color: 'purple', icon: 'fa-rotate-left', label: 'Refund' },
  'QR Expired': { color: 'orange', icon: 'fa-qrcode', label: 'QR Expired' },
  'Booking Cancelled': { color: 'secondary', icon: 'fa-ban', label: 'Cancelled' },
}

const ScanTypeBadge = ({ scanType, status }) => {
  const meta = SCAN_TYPE_META[scanType] || {
    color: 'secondary',
    icon: 'fa-circle',
    label: scanType,
  }
  const color = status === 'Denied' ? 'danger' : meta.color
  return (
    <span
      className={`badge rounded-pill px-3 py-2 small fw-semibold`}
      style={{
        background: `var(--${color === 'purple' ? 'bs-purple' : color === 'orange' ? 'bs-orange' : ''})`,
        backgroundColor:
          color === 'purple'
            ? 'var(--nahom-info-light)'
            : color === 'orange'
              ? 'var(--nahom-primary-tint)'
              : undefined,
        color:
          color === 'purple'
            ? 'var(--nahom-primary)'
            : color === 'orange'
              ? 'var(--nahom-primary)'
              : undefined,
      }}
    >
      {!['purple', 'orange'].includes(color) && (
        <span
          className={`badge rounded-pill px-3 py-2 small fw-semibold bg-${color} bg-opacity-10 text-${color}`}
        >
          <Glyph className={`fa-solid ${meta.icon} me-1`} />
          {meta.label}
        </span>
      )}
    </span>
  )
}

// Simplified badge that always works
const StatusBadge = ({ scanType, status }) => {
  const meta = SCAN_TYPE_META[scanType] || { icon: 'fa-circle', label: scanType }
  if (status === 'Denied') {
    return (
      <span className="badge bg-danger bg-opacity-10 text-danger rounded-pill px-3 py-2 small fw-semibold">
        <Glyph className="fa-solid fa-hand me-1" />
        Access Denied
      </span>
    )
  }
  const colors = {
    Entry: 'success',
    Exit: 'info',
    'Manual Verification': 'warning',
    Refund: 'primary',
    'QR Expired': 'secondary',
    'Booking Cancelled': 'secondary',
  }
  const c = colors[scanType] || 'secondary'
  return (
    <span
      className={`badge bg-${c} bg-opacity-10 text-${c} rounded-pill px-3 py-2 small fw-semibold`}
    >
      <Glyph className={`fa-solid ${meta.icon} me-1`} />
      {meta.label}
    </span>
  )
}

// ── Dashboard Stat Card ──────────────────────────────────────────────────────

const StatCard = ({ label, value, icon, tone }) => (
  <div className="col-12 col-sm-6 col-md-4 col-xl-3">
    <div className="card border-0 shadow-sm h-100">
      <div className="card-body mini-stat">
        <span
          className="mini-stat__icon"
          style={{ color: tone, backgroundColor: `color-mix(in srgb, ${tone} 11%, transparent)` }}
        >
          <Glyph className={`fa-solid ${icon}`} />
        </span>
        <div>
          <div className="mini-stat__label">{label}</div>
          <div className="mini-stat__value">{value}</div>
        </div>
      </div>
    </div>
  </div>
)

// ── Main View ────────────────────────────────────────────────────────────────

const SecurityLogsView = () => {
  const {
    logs,
    dashboard,
    pagination,
    filters,
    loading,
    handleFilterChange,
    handlePageChange,
    clearFilters,
    refresh,
  } = useSecurityLogs()

  const [selectedLog, setSelectedLog] = useState(null)

  const handleExport = (format) => {
    if (format === 'csv') {
      const headers = [
        'Log ID',
        'Resident',
        'Amenity',
        'Guard',
        'Scan Type',
        'Status',
        'Reason',
        'Date',
        'Time',
      ]
      const rows = logs.map((log) => [
        log._id,
        log.residentName || 'Unknown',
        log.amenityName || '-',
        log.guardName || 'System',
        log.scanType,
        log.status,
        `"${(log.reason || '').replace(/"/g, "'")}"`,
        new Date(log.scanTime).toLocaleDateString(),
        new Date(log.scanTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ])
      const csv = [headers, ...rows].map((r) => r.join(',')).join('\n')
      const blob = new Blob([csv], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `security-logs-${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } else {
      alert(`${format.toUpperCase()} export requires a server-side render. Use CSV for now.`)
    }
  }

  return (
    <div
      className="amenities-module-wrapper amenity-os-theme"
      style={{ minHeight: '100vh', background: 'var(--surface-bg)' }}
    >
      <AmenitiesTopNav />

      <div className="view-container px-4 pb-5">
        {/* ── Header ── */}
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
          <div>
            <h1 className="fs-2 fw-bold mb-1" style={{ color: 'var(--text-main)' }}>
              <Glyph
                className="fa-solid fa-shield-halved me-3"
                style={{ color: 'var(--primary)' }}
              />
              Amenity Security Logs & Audit Trail
            </h1>
            <p className="text-muted mb-0">
              Real-time monitoring of all amenity access events, entries, and denied attempts.
            </p>
          </div>
          <div className="d-flex gap-2 flex-wrap">
            <button
              className="btn btn-light fw-semibold"
              onClick={refresh}
              disabled={loading}
              style={{ borderRadius: '10px' }}
            >
              <Glyph className={`fa-solid fa-rotate-right me-2 ${loading ? 'fa-spin' : ''}`} />
              Refresh
            </button>
            <button
              className="btn btn-outline-secondary fw-semibold"
              onClick={() => handleExport('csv')}
              style={{ borderRadius: '10px' }}
            >
              <Glyph className="fa-solid fa-file-csv me-2" />
              Export CSV
            </button>
          </div>
        </div>

        {/* ── Stats Cards ── */}
        <div className="row g-3 mb-4">
          <StatCard
            label="Today's Entries"
            value={dashboard.entries}
            icon="fa-door-open"
            tone="var(--nahom-primary)"
          />
          <StatCard
            label="Today's Exits"
            value={dashboard.exits}
            icon="fa-door-closed"
            tone="var(--nahom-success)"
          />
          <StatCard
            label="Denied Access"
            value={dashboard.denied}
            icon="fa-hand"
            tone="var(--nahom-error)"
          />
          <StatCard
            label="Manual Verifications"
            value={dashboard.manualVerifications}
            icon="fa-user-check"
            tone="var(--nahom-warning)"
          />
          <StatCard
            label="Cancelled Bookings"
            value={dashboard.cancelled}
            icon="fa-ban"
            tone="var(--nahom-info)"
          />
          <StatCard
            label="Refunds"
            value={dashboard.refunds}
            icon="fa-rotate-left"
            tone="var(--nahom-primary)"
          />
          <StatCard
            label="QR Expired"
            value={dashboard.qrExpired}
            icon="fa-qrcode"
            tone="var(--nahom-primary)"
          />
          <StatCard
            label="Active Visitors"
            value={
              dashboard.entries - dashboard.exits < 0 ? 0 : dashboard.entries - dashboard.exits
            }
            icon="fa-users"
            tone="var(--nahom-primary)"
          />
        </div>

        {/* ── Filters & Table Card ── */}
        <div className="card border-0 shadow-sm" style={{ borderRadius: '16px' }}>
          {/* Filter Bar */}
          <div
            className="card-header bg-body border-bottom px-4 py-3"
            style={{ borderRadius: '16px 16px 0 0' }}
          >
            <div className="row g-2 align-items-center">
              <div className="col-12 col-md-3">
                <div className="position-relative">
                  <Glyph
                    className="fa-solid fa-search position-absolute text-muted"
                    style={{ left: '16px', top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    type="text"
                    className="form-control bg-body-secondary"
                    placeholder="Search resident, amenity, guard..."
                    value={filters.search || ''}
                    onChange={(e) => handleFilterChange('search', e.target.value)}
                    style={{ borderRadius: '8px', paddingLeft: '38px' }}
                  />
                </div>
              </div>

              <div className="col-6 col-md-2">
                <select
                  className="form-select"
                  value={filters.scanType || ''}
                  onChange={(e) => handleFilterChange('scanType', e.target.value)}
                  style={{ borderRadius: '8px' }}
                >
                  <option value="">All Types</option>
                  <option value="Entry">Entry</option>
                  <option value="Exit">Exit</option>
                  <option value="Denied">Denied</option>
                  <option value="Manual Verification">Manual Verification</option>
                  <option value="Refund">Refund</option>
                  <option value="QR Expired">QR Expired</option>
                  <option value="Booking Cancelled">Booking Cancelled</option>
                </select>
              </div>

              <div className="col-6 col-md-2">
                <select
                  className="form-select"
                  value={filters.status || ''}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                  style={{ borderRadius: '8px' }}
                >
                  <option value="">All Statuses</option>
                  <option value="Success">Success</option>
                  <option value="Denied">Denied</option>
                </select>
              </div>

              <div className="col-6 col-md-3">
                <select
                  className="form-select"
                  value={filters.dateRange || 'today'}
                  onChange={(e) => handleFilterChange('dateRange', e.target.value)}
                  style={{ borderRadius: '8px' }}
                >
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="7days">Last 7 Days</option>
                  <option value="30days">Last 30 Days</option>
                  <option value="all">All Time</option>
                </select>
              </div>

              <div className="col-6 col-md-2">
                <button
                  className="btn btn-light fw-semibold w-100 text-muted"
                  onClick={clearFilters}
                  style={{ borderRadius: '8px' }}
                >
                  <Glyph className="fa-solid fa-eraser me-2" />
                  Clear
                </button>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead style={{ background: 'var(--nahom-surface-muted)' }}>
                  <tr
                    className="small text-muted small fw-semibold"
                    style={{ textTransform: 'none', whiteSpace: 'nowrap' }}
                  >
                    <th className="ps-4 py-3">Resident</th>
                    <th className="py-3">Amenity</th>
                    <th className="py-3">Guard</th>
                    <th className="py-3">Scan type / status</th>
                    <th className="py-3">Reason</th>
                    <th className="py-3">Date & time</th>
                    <th className="pe-4 py-3 text-end">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && logs.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="text-center py-5">
                        <div className="spinner-border text-primary" role="status">
                          <span className="visually-hidden">Loading...</span>
                        </div>
                        <p className="text-muted mt-3 mb-0">Loading security logs...</p>
                      </td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="text-center py-5">
                        <Glyph
                          className="fa-solid fa-shield-halved fa-3x mb-3"
                          style={{ color: 'var(--nahom-border)' }}
                        />
                        <h5 className="text-muted">No security logs found</h5>
                        <p className="text-muted small">Try changing your filters or date range.</p>
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr
                        key={log._id}
                        style={{ cursor: 'pointer', transition: 'background 0.15s' }}
                        onClick={() => setSelectedLog(log)}
                        className="border-bottom"
                      >
                        {/* Resident */}
                        <td className="ps-4 py-3">
                          <div className="d-flex align-items-center gap-3">
                            {log.residentPhoto ? (
                              <img
                                src={log.residentPhoto}
                                alt={log.residentName}
                                className="rounded-circle flex-shrink-0"
                                style={{
                                  width: '42px',
                                  height: '42px',
                                  objectFit: 'cover',
                                  border: '2px solid var(--nahom-border)',
                                }}
                              />
                            ) : (
                              <div
                                className="rounded-circle flex-shrink-0 d-flex align-items-center justify-content-center"
                                style={{
                                  width: '42px',
                                  height: '42px',
                                  background: 'var(--nahom-surface-muted)',
                                  border: '2px solid var(--nahom-border)',
                                }}
                              >
                                <Glyph className="fa-solid fa-user text-muted" />
                              </div>
                            )}
                            <div>
                              <div
                                className="small fw-semibold"
                                style={{ color: 'var(--text-main)' }}
                              >
                                {log.residentName || 'Unknown Resident'}
                              </div>
                              <div className="small text-muted">
                                {log.bookingReference || 'No Ref'}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Amenity */}
                        <td className="py-3">
                          <span className="small fw-semibold">{log.amenityName || '—'}</span>
                        </td>

                        {/* Guard */}
                        <td className="py-3">
                          <span className="text-muted small">
                            <Glyph className="fa-solid fa-user-shield me-1" />
                            {log.guardName || 'System'}
                          </span>
                        </td>

                        {/* Status Badge */}
                        <td className="py-3">
                          <StatusBadge scanType={log.scanType} status={log.status} />
                        </td>

                        {/* Reason */}
                        <td className="py-3" style={{ maxWidth: '220px' }}>
                          <span
                            className="text-muted small d-block text-truncate"
                            title={log.reason || log.remarks || '—'}
                          >
                            {log.reason || log.remarks || '—'}
                          </span>
                        </td>

                        {/* DateTime */}
                        <td className="py-3">
                          <div className="fw-semibold small">
                            {new Date(log.scanTime).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </div>
                          <div className="small text-muted">
                            {new Date(log.scanTime).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </div>
                        </td>

                        {/* Action */}
                        <td className="pe-4 py-3 text-end">
                          <button className="btn btn-sm btn-light rounded-circle shadow-sm">
                            <Glyph className="fa-solid fa-chevron-right text-muted" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div
              className="card-footer bg-body border-top d-flex flex-wrap justify-content-between align-items-center p-3 gap-2"
              style={{ borderRadius: '0 0 16px 16px' }}
            >
              <div className="text-muted small">
                Page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong>{' '}
                &mdash; {pagination.total} total records
              </div>
              <ul className="pagination pagination-sm mb-0">
                <li className={`page-item ${pagination.page === 1 ? 'disabled' : ''}`}>
                  <button
                    className="page-link rounded-start-3"
                    onClick={() => handlePageChange(pagination.page - 1)}
                  >
                    <Glyph className="fa-solid fa-chevron-left" />
                  </button>
                </li>
                {Array.from({ length: Math.min(pagination.totalPages, 7) }, (_, i) => {
                  const p = i + 1
                  return (
                    <li key={p} className={`page-item ${pagination.page === p ? 'active' : ''}`}>
                      <button className="page-link" onClick={() => handlePageChange(p)}>
                        {p}
                      </button>
                    </li>
                  )
                })}
                <li
                  className={`page-item ${pagination.page === pagination.totalPages ? 'disabled' : ''}`}
                >
                  <button
                    className="page-link rounded-end-3"
                    onClick={() => handlePageChange(pagination.page + 1)}
                  >
                    <Glyph className="fa-solid fa-chevron-right" />
                  </button>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Details Drawer */}
      <SecurityLogDetailsDrawer
        show={!!selectedLog}
        log={selectedLog}
        onClose={() => setSelectedLog(null)}
      />
      {selectedLog && (
        <div className="offcanvas-backdrop fade show" onClick={() => setSelectedLog(null)} />
      )}
    </div>
  )
}

export default SecurityLogsView
