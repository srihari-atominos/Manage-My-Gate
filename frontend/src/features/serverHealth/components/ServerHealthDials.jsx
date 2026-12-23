import React from 'react'
import { useTranslation } from 'react-i18next'
import { CAlert, CBadge, CSpinner } from '@coreui/react'
import useServerHealth from '../hooks/useServerHealth.js'
import TickGauge from './TickGauge.jsx'
import '../styles/_serverHealth.scss'

const formatGB = (bytes) => {
  if (!bytes || bytes <= 0) return '0.0'
  return (bytes / (1024 * 1024 * 1024)).toFixed(1)
}

export const ServerHealthDials = () => {
  const { t } = useTranslation()
  const { cpuPercent, ram, disk, lastUpdated, loading, error } = useServerHealth()

  const liveChip = (
    <span className={`server-live-chip${error ? ' server-live-chip--off' : ''}`}>
      <span className="live-pulse-dot" />
      {error ? t('serverHealth.offline', 'OFFLINE') : t('serverHealth.live', 'LIVE')}
    </span>
  )

  const diskLabel = t('serverHealth.diskHealth', 'Disk Storage')
  const readings = [
    {
      key: 'cpu',
      label: t('serverHealth.cpuUsage', 'CPU Usage'),
      percent: cpuPercent,
      chip: liveChip,
      note: t('serverHealth.realtimeProcessor', 'Real-time processor load'),
    },
    {
      key: 'ram',
      label: t('serverHealth.ramUsage', 'Memory (RAM)'),
      percent: ram?.usedPercent,
      chip: liveChip,
      note: `${formatGB(ram?.usedBytes)} / ${formatGB(ram?.totalBytes)} GB`,
    },
    {
      key: 'disk',
      label: diskLabel,
      percent: disk?.usedPercent,
      alert: Boolean(disk?.isEarlyAlert),
      chip: (
        <span className={`server-live-chip${disk?.isEarlyAlert ? ' server-live-chip--warn' : ''}`}>
          {disk?.isEarlyAlert
            ? t('serverHealth.alertActive', 'Early Alert')
            : t('serverHealth.healthy', 'Healthy')}
        </span>
      ),
      note: `${formatGB(disk?.usedBytes)} GB used of ${formatGB(disk?.totalBytes)} GB total`,
      extra:
        disk?.daysUntilFull != null
          ? `${t('serverHealth.estimatedDaysFull', 'Estimated full in')}: ${disk.daysUntilFull} ${t('serverHealth.days', 'days')}`
          : t('serverHealth.collectingTrend', 'Collecting growth trend for 14-day alert'),
    },
  ]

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

      <div className="server-strip">
        {readings.map(({ key, label, percent, alert, chip, note, extra }) => (
          <div key={key} className="server-strip__item">
            <TickGauge percent={percent} label={label} alert={alert} />
            <div className="server-strip__copy">
              <span className="server-strip__label">{label}</span>
              {chip}
              <span className="server-strip__note">{note}</span>
              {extra && <span className="server-strip__note">{extra}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default ServerHealthDials
