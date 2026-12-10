import React, { useEffect, useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CContainer,
  CRow,
  CCol,
  CCard,
  CCardHeader,
  CCardBody,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CAlert,
  CPagination,
  CPaginationItem,
  CBadge,
  CButton,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CFormInput,
  CFormCheck,
  CFormSelect,
  CSpinner,
} from '@coreui/react'
import useAuditLog from '../hooks/useAuditLog.js'
import '../styles/_auditLog.scss'
import AppLoader from '../../../components/common/AppLoader'
import ServerHealthDials from '../../serverHealth/components/ServerHealthDials.jsx'
import PlatformHeroBanner from '../../../components/common/PlatformHeroBanner'

/**
 * Super Admin View container rendering system-wide event logs in a clean, modern layout.
 * Strictly displays important Community Admin and Platform Admin governance events.
 * Enforces dynamic retention policy controlled by the Platform Admin.
 * Provides a dedicated, decoupled Docker Container Log Monitor console.
 */
export const AuditLogViewer = () => {
  const { t } = useTranslation()
  const {
    logs,
    total,
    totalPages,
    page,
    limit,
    loading,
    error,
    settings,
    savingSettings,
    purging,
    purgeMessage,
    dockerContainers,
    dockerLogs,
    dockerLogsLoading,
    dockerLogsError,
    fetchLogs,
    fetchSettings,
    updateSettings,
    purgeLogs,
    clearPurgeMsg,
    fetchDockerContainersList,
    fetchContainerLogs,
    setActiveContainer,
  } = useAuditLog()

  // Retention Settings Modal State
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [tempDays, setTempDays] = useState(30)
  const [tempAutoDelete, setTempAutoDelete] = useState(true)
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('')

  // Docker Container Log Monitor State (Decoupled from Audit Log)
  const [showDockerModal, setShowDockerModal] = useState(false)
  const [selectedContainer, setSelectedContainer] = useState('nahom-backend')
  const [dockerLines, setDockerLines] = useState(100)
  const [dockerSearchQuery, setDockerSearchQuery] = useState('')
  const [autoRefreshSecs, setAutoRefreshSecs] = useState(0)
  const [copiedLogs, setCopiedLogs] = useState(false)
  const terminalEndRef = useRef(null)

  useEffect(() => {
    fetchLogs(1, 10)
    fetchSettings()
  }, [])

  useEffect(() => {
    if (settings) {
      setTempDays(settings.retentionDays || 30)
      setTempAutoDelete(settings.autoDeleteEnabled !== undefined ? settings.autoDeleteEnabled : true)
    }
  }, [settings])

  // Handle live auto-refresh for Docker container logs
  useEffect(() => {
    if (!showDockerModal || autoRefreshSecs <= 0) return

    const timer = setInterval(() => {
      fetchContainerLogs(selectedContainer, dockerLines)
    }, autoRefreshSecs * 1000)

    return () => clearInterval(timer)
  }, [showDockerModal, autoRefreshSecs, selectedContainer, dockerLines])

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      fetchLogs(newPage, 10)
    }
  }

  const handleSaveSettings = async () => {
    const daysNum = parseInt(tempDays, 10)
    if (isNaN(daysNum) || daysNum < 1 || daysNum > 3650) {
      return
    }

    const result = await updateSettings({
      retentionDays: daysNum,
      autoDeleteEnabled: tempAutoDelete,
    })

    if (!result.error) {
      setSaveSuccessMsg(`Retention policy updated to ${daysNum} days.`)
      setTimeout(() => {
        setSaveSuccessMsg('')
        setShowSettingsModal(false)
      }, 1200)
    }
  }

  const handlePurgeNow = async () => {
    if (
      window.confirm(
        `Are you sure you want to permanently delete all audit logs older than ${settings?.retentionDays || 30} days right now? This cannot be undone.`,
      )
    ) {
      await purgeLogs()
    }
  }

  const handleOpenDockerMonitor = () => {
    setShowDockerModal(true)
    fetchDockerContainersList()
    fetchContainerLogs(selectedContainer, dockerLines)
  }

  const handleContainerChange = (e) => {
    const container = e.target.value
    setSelectedContainer(container)
    setActiveContainer(container)
    fetchContainerLogs(container, dockerLines)
  }

  const handleLinesChange = (e) => {
    const lines = parseInt(e.target.value, 10) || 100
    setDockerLines(lines)
    fetchContainerLogs(selectedContainer, lines)
  }

  const handleCopyLogs = () => {
    if (!dockerLogs || dockerLogs.length === 0) return
    const text = dockerLogs.join('\n')
    navigator.clipboard.writeText(text).then(() => {
      setCopiedLogs(true)
      setTimeout(() => setCopiedLogs(false), 2000)
    })
  }

  const handleDownloadLogs = () => {
    if (!dockerLogs || dockerLogs.length === 0) return
    const text = dockerLogs.join('\n')
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${selectedContainer}-logs-${new Date().toISOString().replace(/[:.]/g, '-')}.log`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const formatTimestamp = (dateString) => {
    try {
      const d = new Date(dateString)
      const datePart = d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
      const timePart = d.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
      return { datePart, timePart }
    } catch {
      return { datePart: dateString, timePart: '' }
    }
  }

  const formatActionLabel = (action) => {
    if (!action) return 'Unknown Action'
    return action
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
  }

  const getActionBadgeColor = (action = '') => {
    const act = action.toUpperCase()
    if (
      act.includes('CREATED') ||
      act.includes('COMPLETED') ||
      act.includes('RECONCILED') ||
      act.includes('ACTIVATED') ||
      act.includes('CONNECTED')
    ) {
      return 'success'
    }
    if (
      act.includes('DELETED') ||
      act.includes('FAILED') ||
      act.includes('CANCELLED') ||
      act.includes('VOIDED') ||
      act.includes('DISCONNECTED')
    ) {
      return 'danger'
    }
    if (act.includes('UPDATED') || act.includes('CHANGED') || act.includes('TOGGLED')) {
      return 'warning'
    }
    return 'info'
  }

  /**
   * Formats raw audit log metadata into clean, simple English sentences.
   */
  const formatMetadataSentence = (metadata, action = '') => {
    if (!metadata || typeof metadata !== 'object' || Object.keys(metadata).length === 0) {
      return null
    }

    const actionLower = action.toLowerCase()

    // 1. Integration Hub Events
    if (actionLower.includes('integration') || metadata.provider) {
      const providerMap = {
        gemini: 'Google Gemini AI',
        smtp: 'SMTP Email Service',
        twilio: 'Twilio SMS Gateway',
        stripe: 'Stripe Payment Gateway',
        razorpay: 'Razorpay Gateway',
        aws_s3: 'AWS S3 Cloud Storage',
        firebase: 'Firebase Cloud Messaging',
      }
      const rawProv = (metadata.provider || '').toLowerCase()
      const providerLabel = providerMap[rawProv] || (rawProv ? rawProv.toUpperCase() : 'Integration')
      const accountText = metadata.accountLabel ? ` for "${metadata.accountLabel}" account` : ''

      if (actionLower.includes('connected') || actionLower.includes('upsert')) {
        return `Connected ${providerLabel} integration${accountText}.`
      }
      if (actionLower.includes('disconnected') || actionLower.includes('removed')) {
        return `Disconnected ${providerLabel} integration${accountText}.`
      }
      if (actionLower.includes('verified') || actionLower.includes('test')) {
        return `Verified connection credentials for ${providerLabel}.`
      }
      return `Updated ${providerLabel} integration settings${accountText}.`
    }

    // 2. Organization Status Changes
    if (metadata.oldStatus && metadata.newStatus) {
      return `Changed community operational status from "${metadata.oldStatus}" to "${metadata.newStatus}".`
    }

    // 3. Organization Creation & Provisioning
    if (metadata.organizationName) {
      return `Registered new community organization "${metadata.organizationName}".`
    }
    if (actionLower.includes('provisioning_started')) {
      return 'Initiated automated workspace provisioning workflow.'
    }
    if (actionLower.includes('provisioning_completed')) {
      return 'Completed automated community workspace provisioning.'
    }
    if (actionLower.includes('provisioning_failed') || metadata.errorReason) {
      return `Workspace provisioning failed: ${metadata.errorReason || 'Operational error'}.`
    }

    // 4. Contract Owner Assignment
    if (actionLower.includes('contract_owner') || metadata.newOwnerId) {
      return 'Assigned contract owner for the community organization.'
    }

    // 5. Retention Settings Changes
    if (metadata.previousDays && metadata.newDays) {
      return `Updated log retention policy from ${metadata.previousDays} days to ${metadata.newDays} days.`
    }

    // 6. Notices
    if (metadata.noticeTitle || metadata.title) {
      const title = metadata.noticeTitle || metadata.title
      if (actionLower.includes('created') || actionLower.includes('published')) {
        return `Published community notice "${title}".`
      }
      if (actionLower.includes('updated')) {
        return `Updated community notice "${title}".`
      }
      if (actionLower.includes('deleted')) {
        return `Removed community notice "${title}".`
      }
      return `Notice: "${title}".`
    }

    // 7. Polls
    if (metadata.pollQuestion) {
      if (actionLower.includes('closed') || actionLower.includes('finalized')) {
        return `Closed community poll "${metadata.pollQuestion}".`
      }
      return `Created community poll "${metadata.pollQuestion}".`
    }

    // 8. Expenses & Financial Operations
    if (metadata.expenseId) {
      const expSnippet = String(metadata.expenseId).slice(-6)
      if (actionLower.includes('reconciled')) {
        return `Reconciled expense payment for expense #${expSnippet}.`
      }
      if (actionLower.includes('voided') || actionLower.includes('cancelled')) {
        return `Voided expense transaction #${expSnippet}.`
      }
      return `Updated expense record #${expSnippet} ${
        metadata.newStatus ? `(Status: ${metadata.newStatus})` : ''
      }.`
    }

    // 9. Module Toggles
    if (actionLower.includes('module') && (metadata.module || metadata.moduleName)) {
      const mod = metadata.module || metadata.moduleName
      const state = actionLower.includes('enabled') || actionLower.includes('activated') ? 'Enabled' : 'Disabled'
      return `${state} module "${mod}" in community workspace.`
    }

    // 10. Amenity / Complaint Settings
    if (actionLower.includes('settings_updated')) {
      return 'Updated operational governance policies and settings.'
    }

    // 11. General Human-Readable Fallback (eliminating raw key-values and hex IDs)
    if (metadata.reason || metadata.description || metadata.message) {
      return metadata.reason || metadata.description || metadata.message
    }

    const filteredKeys = Object.entries(metadata)
      .filter(([k, v]) => {
        const isHexId = typeof v === 'string' && /^[0-9a-fA-F]{24}$/.test(v)
        const isIdKey = k.toLowerCase().includes('id')
        return !isHexId && !isIdKey && v !== undefined && v !== null && typeof v !== 'object'
      })
      .map(([k, v]) => `${k} is "${v}"`)

    if (filteredKeys.length > 0) {
      return `Configuration update: ${filteredKeys.join(', ')}.`
    }

    return 'Administrative action completed successfully.'
  }

  // 6 balanced presets in a neat 3x2 grid
  const PRESET_DAYS = [
    { label: '7 Days', value: 7 },
    { label: '15 Days', value: 15 },
    { label: '30 Days (1 Month)', value: 30 },
    { label: '90 Days (Quarter)', value: 90 },
    { label: '180 Days (Half Year)', value: 180 },
    { label: '365 Days (1 Year)', value: 365 },
  ]

  const activeDays = settings?.retentionDays || 30

  // Filter container logs in real time based on search query
  const filteredDockerLogs = (dockerLogs || []).filter((line) => {
    if (!dockerSearchQuery) return true
    return line.toLowerCase().includes(dockerSearchQuery.toLowerCase())
  })

  const getLogLineClass = (line = '') => {
    const l = line.toUpperCase()
    if (l.includes('ERROR') || l.includes('FAIL') || l.includes('EXCEPTION')) return 'error'
    if (l.includes('WARN')) return 'warn'
    if (l.includes('SYSTEM')) return 'system'
    if (l.includes('READY') || l.includes('SUCCESS') || l.includes('HEALTHY')) return 'success'
    return 'info'
  }

  return (
    <div className="audit-log-container">
      <CContainer fluid>
        <PlatformHeroBanner
          eyebrow="GOVERNANCE & TELEMETRY"
          titlePrefix="Audit"
          titleHighlight="Logs"
          subtitle="Monitor system-wide governance events, container logs, and real-time server health."
        />
        <ServerHealthDials />
        <CRow>
          <CCol xs={12}>
            <CCard className="audit-log-card">
              <CCardHeader className="card-header py-3 px-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
                <div>
                  <h4 className="mb-0 fw-bold">Audit Logs</h4>
                  <p className="mb-0 text-muted small">
                    System governance trail and administrative security events.
                  </p>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <span className="badge bg-light text-dark border px-3 py-2 fw-normal d-none d-sm-inline-flex align-items-center gap-1">
                    <span className="text-muted">Retention:</span>
                    <span className="fw-semibold text-primary">{activeDays} Days</span>
                  </span>
                  <CButton
                    color="primary"
                    variant="outline"
                    size="sm"
                    className="d-flex align-items-center gap-1"
                    onClick={() => setShowSettingsModal(true)}
                  >
                    <span></span> Retention Policy
                  </CButton>
                  <CButton
                    color="dark"
                    variant="outline"
                    size="sm"
                    className="d-flex align-items-center gap-1"
                    onClick={handleOpenDockerMonitor}
                  >
                    <span></span> Container Logs
                  </CButton>
                </div>
              </CCardHeader>

              <CCardBody className="p-0">
                {error && (
                  <div className="p-3 pb-0">
                    <CAlert color="danger" dismissible className="mb-0">
                      {error}
                    </CAlert>
                  </div>
                )}

                {purgeMessage && (
                  <div className="p-3 pb-0">
                    <CAlert color="success" dismissible onClose={clearPurgeMsg} className="mb-0">
                      {purgeMessage}
                    </CAlert>
                  </div>
                )}

                {loading && logs.length === 0 ? (
                  <div className="text-center py-5">
                    <AppLoader variant="block" />
                    <span className="text-muted small mt-2 d-block">
                      Loading audit logs...
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="table-responsive">
                      <CTable hover align="middle" className="mb-0">
                        <CTableHead>
                          <CTableRow>
                            <CTableHeaderCell scope="col" style={{ width: '150px' }}>
                              TIMESTAMP
                            </CTableHeaderCell>
                            <CTableHeaderCell scope="col" style={{ width: '180px' }}>
                              PERFORMED BY
                            </CTableHeaderCell>
                            <CTableHeaderCell scope="col" style={{ width: '170px' }}>
                              ACTION
                            </CTableHeaderCell>
                            <CTableHeaderCell scope="col" style={{ width: '180px' }}>
                              COMMUNITY / TARGET
                            </CTableHeaderCell>
                            <CTableHeaderCell scope="col">
                              DETAILS & SUMMARY
                            </CTableHeaderCell>
                          </CTableRow>
                        </CTableHead>
                        <CTableBody>
                          {logs.length === 0 ? (
                            <CTableRow>
                              <CTableDataCell colSpan={5} className="text-center py-5 text-muted">
                                <div className="py-3">
                                  <span className="fs-3 d-block mb-2"></span>
                                  No administrative audit events recorded in the last {activeDays} days.
                                </div>
                              </CTableDataCell>
                            </CTableRow>
                          ) : (
                            logs.map((log) => {
                              const { datePart, timePart } = formatTimestamp(log.createdAt)
                              const actionBadgeColor = getActionBadgeColor(log.action)
                              const sentence = formatMetadataSentence(log.metadata, log.action)

                              return (
                                <CTableRow key={log._id}>
                                  <CTableDataCell>
                                    <span className="fw-medium text-dark d-block">{datePart}</span>
                                    <span className="text-muted small font-monospace">{timePart}</span>
                                  </CTableDataCell>

                                  <CTableDataCell>
                                    {log.actor ? (
                                      <div>
                                        <span className="fw-medium text-dark d-block">
                                          {log.actor.username || log.actor.name || 'Admin'}
                                        </span>
                                        <span
                                          className="text-muted small d-block text-truncate"
                                          style={{ maxWidth: '160px' }}
                                          title={log.actor.email}
                                        >
                                          {log.actor.email}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="badge bg-light text-secondary border">
                                        System Platform
                                      </span>
                                    )}
                                  </CTableDataCell>

                                  <CTableDataCell>
                                    <CBadge color={actionBadgeColor} className="px-2 py-1 fw-normal">
                                      {formatActionLabel(log.action)}
                                    </CBadge>
                                  </CTableDataCell>

                                  <CTableDataCell>
                                    {log.targetOrg?.name ? (
                                      <div>
                                        <span className="fw-semibold text-primary d-block text-truncate" style={{ maxWidth: '170px' }}>
                                          {log.targetOrg.name}
                                        </span>
                                        <small
                                          className="text-muted font-monospace"
                                          title={`Community ID: ${log.targetId}`}
                                        >
                                          ID: {String(log.targetId).slice(0, 8)}...
                                        </small>
                                      </div>
                                    ) : log.targetId ? (
                                      <small
                                        className="text-muted font-monospace"
                                        title={`Target ID: ${log.targetId}`}
                                      >
                                        ID: {String(log.targetId).slice(0, 10)}...
                                      </small>
                                    ) : (
                                      <span className="badge bg-light text-secondary border">Global</span>
                                    )}
                                  </CTableDataCell>

                                  <CTableDataCell>
                                    {sentence ? (
                                      <span className="text-dark small lh-base">{sentence}</span>
                                    ) : (
                                      <span className="text-muted small">—</span>
                                    )}
                                  </CTableDataCell>
                                </CTableRow>
                              )
                            })
                          )}
                        </CTableBody>
                      </CTable>
                    </div>

                    <div className="py-3 px-4 d-flex flex-wrap align-items-center justify-content-between border-top gap-2">
                      <span className="text-muted small">
                        Showing {total > 0 ? (page - 1) * limit + 1 : 0} to {Math.min(page * limit, total)} of {total} records
                      </span>

                      {totalPages > 1 && (
                        <CPagination aria-label="Page navigation" className="mb-0">
                          <CPaginationItem
                            aria-label="Previous"
                            disabled={page === 1}
                            onClick={() => handlePageChange(page - 1)}
                            style={{ cursor: page === 1 ? 'default' : 'pointer' }}
                          >
                            &laquo;
                          </CPaginationItem>
                          {[...Array(totalPages)].map((_, i) => (
                            <CPaginationItem
                              key={i + 1}
                              active={page === i + 1}
                              onClick={() => handlePageChange(i + 1)}
                              style={{ cursor: 'pointer' }}
                            >
                              {i + 1}
                            </CPaginationItem>
                          ))}
                          <CPaginationItem
                            aria-label="Next"
                            disabled={page === totalPages}
                            onClick={() => handlePageChange(page + 1)}
                            style={{ cursor: page === totalPages ? 'default' : 'pointer' }}
                          >
                            &raquo;
                          </CPaginationItem>
                        </CPagination>
                      )}
                    </div>
                  </>
                )}
              </CCardBody>
            </CCard>
          </CCol>
        </CRow>
      </CContainer>

      {/* Clean & Balanced Retention Settings Modal */}
      <CModal visible={showSettingsModal} onClose={() => setShowSettingsModal(false)} size="md" alignment="center">
        <CModalHeader closeButton className="pb-2">
          <CModalTitle className="fs-5 fw-bold">Audit Log Retention Policy</CModalTitle>
        </CModalHeader>
        <CModalBody className="py-3">
          {saveSuccessMsg && <CAlert color="success" className="py-2 mb-3">{saveSuccessMsg}</CAlert>}

          <p className="text-muted small mb-3">
            Configure how long administrative audit logs are retained before being automatically deleted.
          </p>

          <div className="mb-3">
            <label className="form-label small fw-semibold text-secondary mb-2">Preset Timeframe</label>
            <div className="preset-grid">
              {PRESET_DAYS.map((preset) => {
                const isSelected = parseInt(tempDays, 10) === preset.value
                return (
                  <CButton
                    key={preset.value}
                    size="sm"
                    color={isSelected ? 'primary' : 'light'}
                    className={`py-1 text-truncate ${isSelected ? 'text-white fw-semibold' : 'border text-dark'}`}
                    onClick={() => setTempDays(preset.value)}
                  >
                    {preset.label}
                  </CButton>
                )
              })}
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label small fw-semibold text-secondary mb-1">Custom Retention Days</label>
            <CFormInput
              type="number"
              min={1}
              max={3650}
              size="sm"
              value={tempDays}
              onChange={(e) => setTempDays(e.target.value)}
              placeholder="e.g. 30"
            />
            <small className="text-muted d-block mt-1">
              Logs older than <strong>{tempDays || 0} days</strong> will be excluded and permanently purged.
            </small>
          </div>

          <div className="p-3 bg-light rounded border mb-3">
            <CFormCheck
              id="autoDeleteCheck"
              label="Automate daily background deletion of expired logs"
              checked={tempAutoDelete}
              onChange={(e) => setTempAutoDelete(e.target.checked)}
              className="fw-medium small"
            />
            <small className="text-muted d-block ms-4 mt-1">
              MongoDB TTL and nightly scheduler permanently remove logs exceeding {tempDays || 30} days.
            </small>
          </div>

          {/* Clean Danger Zone for Instant Purge */}
          <div className="p-3 rounded border border-danger-subtle bg-danger bg-opacity-10 d-flex align-items-center justify-content-between gap-3">
            <div>
              <span className="fw-semibold text-danger d-block small">Manual Immediate Purge</span>
              <span className="text-muted small" style={{ fontSize: '0.78rem' }}>
                Permanently deletes records older than {activeDays} days right now.
              </span>
            </div>
            <CButton
              color="danger"
              size="sm"
              className="flex-shrink-0"
              onClick={handlePurgeNow}
              disabled={purging}
            >
              {purging ? (
                <>
                  <CSpinner size="sm" className="me-1" />
                  Purging...
                </>
              ) : (
                'Purge Now'
              )}
            </CButton>
          </div>
        </CModalBody>
        <CModalFooter className="pt-2">
          <CButton color="secondary" variant="ghost" size="sm" onClick={() => setShowSettingsModal(false)}>
            Cancel
          </CButton>
          <CButton color="primary" size="sm" onClick={handleSaveSettings} disabled={savingSettings}>
            {savingSettings ? (
              <>
                <CSpinner size="sm" className="me-1" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Decoupled Docker Container Log Monitor Modal */}
      <CModal visible={showDockerModal} onClose={() => setShowDockerModal(false)} size="xl" alignment="center">
        <CModalHeader closeButton className="pb-2">
          <div className="d-flex align-items-center gap-2">
            <span className="fs-5"></span>
            <CModalTitle className="fs-5 fw-bold">Docker Container Log Monitor</CModalTitle>
            <CBadge color="secondary" className="ms-2 fw-normal">Decoupled from Audit Log</CBadge>
          </div>
        </CModalHeader>
        <CModalBody className="py-3">
          {dockerLogsError && (
            <CAlert color="warning" dismissible className="py-2 mb-3">
              {dockerLogsError}
            </CAlert>
          )}

          {/* Retention & Rotation Policy Info Banner */}
          <div className="p-2 mb-3 bg-light rounded border d-flex flex-wrap align-items-center justify-content-between small">
            <div>
              <span className="fw-semibold text-dark">Container Retention Policy: </span>
              <span className="text-muted">
                json-file driver (max 10MB per file, 5 rotated backups). Older logs (&gt;30 days) automatically truncated daily by <code>nahom-log-cleaner</code>.
              </span>
            </div>
            <CBadge color="success">Auto-Retention Active (30 Days)</CBadge>
          </div>

          {/* Controls Bar */}
          <CRow className="g-2 mb-3 align-items-center">
            <CCol sm={4}>
              <label className="form-label small fw-semibold mb-1">Target Container</label>
              <CFormSelect
                size="sm"
                value={selectedContainer}
                onChange={handleContainerChange}
              >
                {dockerContainers.length > 0 ? (
                  dockerContainers.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.service})
                    </option>
                  ))
                ) : (
                  <>
                    <option value="nahom-backend">nahom-backend (Backend API)</option>
                    <option value="mmg-mongodb">mmg-mongodb (MongoDB ReplicaSet)</option>
                    <option value="mmg-redis">mmg-redis (Redis Cache)</option>
                    <option value="nahom-frontend">nahom-frontend (Web UI)</option>
                    <option value="nahom-log-cleaner">nahom-log-cleaner (Log Auto-Cleaner)</option>
                  </>
                )}
              </CFormSelect>
            </CCol>

            <CCol sm={2}>
              <label className="form-label small fw-semibold mb-1">Tail Lines</label>
              <CFormSelect
                size="sm"
                value={dockerLines}
                onChange={handleLinesChange}
              >
                <option value={50}>50 lines</option>
                <option value={100}>100 lines</option>
                <option value={250}>250 lines</option>
                <option value={500}>500 lines</option>
              </CFormSelect>
            </CCol>

            <CCol sm={3}>
              <label className="form-label small fw-semibold mb-1">Filter Output</label>
              <CFormInput
                size="sm"
                placeholder="Search error, warn, route..."
                value={dockerSearchQuery}
                onChange={(e) => setDockerSearchQuery(e.target.value)}
              />
            </CCol>

            <CCol sm={3}>
              <label className="form-label small fw-semibold mb-1">Live Auto-Refresh</label>
              <CFormSelect
                size="sm"
                value={autoRefreshSecs}
                onChange={(e) => setAutoRefreshSecs(parseInt(e.target.value, 10))}
              >
                <option value={0}>Manual only</option>
                <option value={5}>Every 5 seconds</option>
                <option value={10}>Every 10 seconds</option>
                <option value={30}>Every 30 seconds</option>
              </CFormSelect>
            </CCol>
          </CRow>

          {/* Terminal Console View */}
          <div className="docker-terminal position-relative">
            {dockerLogsLoading && (
              <div
                className="position-absolute top-0 end-0 p-2 d-flex align-items-center gap-1 text-light bg-dark bg-opacity-75 rounded"
                style={{ zIndex: 5 }}
              >
                <CSpinner size="sm" />
                <span className="small">Streaming...</span>
              </div>
            )}

            {filteredDockerLogs.length === 0 ? (
              <div className="text-secondary py-4 text-center">
                {dockerLogsLoading ? 'Fetching container output...' : 'No container log lines found matching query.'}
              </div>
            ) : (
              filteredDockerLogs.map((line, idx) => (
                <div key={idx} className="log-line">
                  <span className="line-num">{idx + 1}</span>
                  <span className={`line-content ${getLogLineClass(line)}`}>
                    {line}
                  </span>
                </div>
              ))
            )}
            <div ref={terminalEndRef} />
          </div>

          <div className="d-flex justify-content-between align-items-center mt-2 text-muted small">
            <span>
              Showing {filteredDockerLogs.length} of {dockerLogs.length} lines for <code>{selectedContainer}</code>
            </span>
            <div className="d-flex gap-2">
              <CButton
                color="secondary"
                variant="outline"
                size="sm"
                onClick={handleCopyLogs}
              >
                {copiedLogs ? 'Copied' : 'Copy All'}
              </CButton>
              <CButton
                color="secondary"
                variant="outline"
                size="sm"
                onClick={handleDownloadLogs}
              >
                ⬇ Download (.log)
              </CButton>
              <CButton
                color="primary"
                size="sm"
                onClick={() => fetchContainerLogs(selectedContainer, dockerLines)}
                disabled={dockerLogsLoading}
              >
                {dockerLogsLoading ? <CSpinner size="sm" /> : '↻ Refresh'}
              </CButton>
            </div>
          </div>
        </CModalBody>
        <CModalFooter className="pt-2">
          <CButton color="secondary" variant="ghost" size="sm" onClick={() => setShowDockerModal(false)}>
            Close
          </CButton>
        </CModalFooter>
      </CModal>
    </div>
  )
}

export default AuditLogViewer
