import React from 'react'
import { useTranslation } from 'react-i18next'
import { CRow, CCol, CCard, CCardBody, CAlert, CBadge, CProgress, CSpinner } from '@coreui/react'
import useServerHealth from '../hooks/useServerHealth.js'
import '../styles/_serverHealth.scss'

const DIAL_RADIUS = 32
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS

const getStatusColor = (percent) => {
  if (percent >= 90) return '#dc2626'
  if (percent >= 70) return '#d97706'
  return '#16a34a'
}

const formatGB = (bytes) => {
  if (!bytes || bytes <= 0) return '0.0'
  return (bytes / (1024 * 1024 * 1024)).toFixed(1)
}

export const ServerHealthDials = () => {
  const { t } = useTranslation()
  const { cpuPercent, ram, disk, lastUpdated, loading, error } = useServerHealth()

  const renderDial = (label, percent, subtitle) => {
    const clamped = Math.max(0, Math.min(100, Number(percent) || 0))
    const offset = DIAL_CIRCUMFERENCE - (clamped / 100) * DIAL_CIRCUMFERENCE
    const strokeColor = getStatusColor(clamped)

    return (
      <CCard className="server-dial-card h-100">
        <CCardBody className="server-dial-body d-flex align-items-center gap-3">
          <div className="dial-svg-wrapper">
            <svg viewBox="0 0 76 76" aria-label={label}>
              <circle className="dial-track" cx="38" cy="38" r={DIAL_RADIUS} />
              <circle
                className="dial-progress"
                cx="38"
                cy="38"
                r={DIAL_RADIUS}
                stroke={strokeColor}
                strokeDasharray={DIAL_CIRCUMFERENCE}
                strokeDashoffset={offset}
              />
            </svg>
            <div className="dial-value-label">{clamped.toFixed(0)}%</div>
          </div>

          <div className="min-w-0 flex-grow-1">
            <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
              <span className="server-dial-label">{label}</span>
              <span className={`server-live-chip${error ? ' server-live-chip--off' : ''}`}>
                <span className="live-pulse-dot" />
                {error ? t('serverHealth.offline', 'OFFLINE') : t('serverHealth.live', 'LIVE')}
              </span>
            </div>
            <div className="server-dial-value">{clamped.toFixed(1)}%</div>
            {subtitle && <div className="server-dial-sub text-truncate">{subtitle}</div>}
          </div>
        </CCardBody>
      </CCard>
    )
  }

  if (loading && !lastUpdated) {
    return (
      <div className="d-flex align-items-center gap-2 py-2 mb-3">
        <CSpinner size="sm" />
        <span className="small text-body-secondary">
          {t('serverHealth.loading', 'Loading live server metrics...')}
        </span>
      </div>
    )
  }

  return (
    <div className="server-health-panel mb-3">
      {error && (
        <CAlert color="danger" className="py-2 px-3 mb-2 small">
          {error}
        </CAlert>
      )}

      {disk?.isEarlyAlert && (
        <CAlert
          color="warning"
          className="py-2 px-3 mb-2 small d-flex justify-content-between align-items-center"
        >
          <div>
            <strong>{t('serverHealth.diskAlertTitle', 'Early Disk Space Warning:')}</strong>{' '}
            {disk.daysUntilFull !== null
              ? t(
                  'serverHealth.diskAlertProjected',
                  'Hard drive is projected to reach full capacity in {{days}} days (2-week early alert).',
                  { days: disk.daysUntilFull },
                )
              : t(
                  'serverHealth.diskAlertThreshold',
                  'Hard drive usage has exceeded {{percent}}%. Please free up storage or expand capacity.',
                  { percent: disk.usedPercent },
                )}
          </div>
          <CBadge color="danger">{disk.usedPercent}%</CBadge>
        </CAlert>
      )}

      <CRow className="g-3">
        <CCol xs={12} md={4}>
          {renderDial(
            t('serverHealth.cpuUsage', 'CPU Usage'),
            cpuPercent,
            t('serverHealth.realtimeProcessor', 'Real-time processor load'),
          )}
        </CCol>

        <CCol xs={12} md={4}>
          {renderDial(
            t('serverHealth.ramUsage', 'Memory (RAM)'),
            ram?.usedPercent,
            `${formatGB(ram?.usedBytes)} / ${formatGB(ram?.totalBytes)} GB`,
          )}
        </CCol>

        <CCol xs={12} md={4}>
          <CCard className="server-dial-card h-100">
            <CCardBody className="server-dial-body d-flex flex-column justify-content-between">
              <div>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="server-dial-label">
                    {t('serverHealth.diskHealth', 'Disk Storage')}
                  </span>
                  <CBadge
                    color={disk?.isEarlyAlert ? 'warning' : 'success'}
                    shape="rounded-pill"
                    className="server-disk-badge"
                  >
                    {disk?.isEarlyAlert
                      ? t('serverHealth.alertActive', 'Early Alert')
                      : t('serverHealth.healthy', 'Healthy')}
                  </CBadge>
                </div>

                <div className="server-disk-value">
                  {disk?.usedPercent ?? 0}
                  <span>%</span>
                </div>
                <div className="server-disk-figures">
                  <span>{formatGB(disk?.usedBytes)} GB used</span>
                  <span className="text-body-secondary">{formatGB(disk?.totalBytes)} GB total</span>
                </div>
                <CProgress
                  value={disk?.usedPercent || 0}
                  color={disk?.isEarlyAlert ? 'warning' : 'primary'}
                  height={8}
                  className="server-disk-progress mb-2"
                />
              </div>

              <div className="server-dial-sub">
                {disk?.daysUntilFull !== null ? (
                  <span>
                    {t('serverHealth.estimatedDaysFull', 'Estimated full in')}:{' '}
                    <strong>
                      {disk.daysUntilFull} {t('serverHealth.days', 'days')}
                    </strong>
                  </span>
                ) : (
                  <span>
                    {t('serverHealth.collectingTrend', 'Collecting growth trend for 14-day alert')}
                  </span>
                )}
              </div>
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
    </div>
  )
}

export default ServerHealthDials
