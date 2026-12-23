import React from 'react'
import Glyph from '../../../../components/common/Glyph'
import CloseButton from '../../../../components/common/CloseButton'

// ── Timeline Step ──────────────────────────────────────────────────────────

const TimelineStep = ({ icon, iconBg, title, subtitle, isLast = false, isDenied = false }) => (
  <div className="d-flex gap-3">
    <div className="d-flex flex-column align-items-center">
      <div
        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
        style={{
          width: '36px',
          height: '36px',
          background: isDenied ? 'var(--nahom-error-light)' : iconBg || 'var(--nahom-navy-tint)',
          zIndex: 1,
        }}
      >
        <Glyph
          className={`fa-solid ${icon} small`}
          style={{ color: isDenied ? 'var(--nahom-error)' : 'var(--nahom-primary)' }}
        />
      </div>
      {!isLast && (
        <div
          style={{
            width: '2px',
            flex: 1,
            background: 'var(--nahom-gray-200)',
            minHeight: '24px',
            marginTop: '4px',
          }}
        ></div>
      )}
    </div>
    <div className="pb-4">
      <p
        className="small fw-semibold mb-0"
        style={{ color: isDenied ? 'var(--nahom-error)' : 'var(--nahom-text)' }}
      >
        {title}
      </p>
      {subtitle && <p className="small text-muted mb-0">{subtitle}</p>}
    </div>
  </div>
)

// ── Detail Row ─────────────────────────────────────────────────────────────

const DetailRow = ({ label, value, mono = false }) => (
  <li className="list-group-item px-0 py-2 d-flex justify-content-between align-items-start border-0 border-bottom">
    <span className="text-muted small fw-semibold" style={{ minWidth: '120px' }}>
      {label}
    </span>
    <span
      className={`text-end fw-semibold small ${mono ? 'font-monospace' : ''}`}
      style={{ wordBreak: 'break-all', maxWidth: '60%' }}
    >
      {value || '—'}
    </span>
  </li>
)

// ── Section Header ─────────────────────────────────────────────────────────

const SectionHeader = ({ icon, title }) => (
  <div className="d-flex align-items-center gap-2 mb-3 mt-4">
    <div className="rounded-2 p-2" style={{ background: 'var(--nahom-surface-muted)' }}>
      <Glyph className={`fa-solid ${icon} text-muted`} />
    </div>
    <h6 className="small fw-bold mb-0" style={{ color: 'var(--nahom-text)' }}>
      {title}
    </h6>
  </div>
)

// ── Main Drawer ────────────────────────────────────────────────────────────

const SecurityLogDetailsDrawer = ({ log, onClose, show }) => {
  if (!log) return null

  const isSuccess = log.status === 'Success'
  const scanTime = log.scanTime ? new Date(log.scanTime) : null

  // Build timeline based on scan type and status
  const buildTimeline = () => {
    const steps = []

    // Always show QR Generated (conceptually first)
    steps.push({
      icon: 'fa-qrcode',
      iconBg: 'var(--nahom-navy-tint)',
      title: 'QR Code Generated',
      subtitle: 'Resident generated their booking QR pass',
    })

    // Payment (if entry/exit — implies payment was done)
    if (['Entry', 'Exit', 'Manual Verification'].includes(log.scanType)) {
      steps.push({
        icon: 'fa-credit-card',
        iconBg: 'var(--nahom-success-light)',
        title: 'Payment Confirmed',
        subtitle: 'Booking payment was successfully completed',
      })
      steps.push({
        icon: 'fa-calendar-check',
        iconBg: 'var(--nahom-navy-tint)',
        title: 'Booking Confirmed',
        subtitle: `Booking Ref: ${log.bookingReference || 'N/A'}`,
      })
    }

    // The actual scan event
    if (log.scanType === 'Entry' && isSuccess) {
      steps.push({
        icon: 'fa-door-open',
        iconBg: 'var(--nahom-success-light)',
        title: 'Entry Granted',
        subtitle: scanTime ? `Scanned at ${scanTime.toLocaleTimeString()}` : 'Entry recorded',
      })
    } else if (log.scanType === 'Exit' && isSuccess) {
      steps.push({
        icon: 'fa-door-closed',
        iconBg: 'var(--nahom-success-light)',
        title: 'Exit Recorded',
        subtitle: scanTime ? `Scanned at ${scanTime.toLocaleTimeString()}` : 'Exit recorded',
      })
      steps.push({
        icon: 'fa-flag-checkered',
        iconBg: 'var(--nahom-success-light)',
        title: 'Visit Completed',
        subtitle: 'Booking session ended successfully',
      })
    } else if (log.scanType === 'Denied' || log.status === 'Denied') {
      steps.push({
        icon: 'fa-hand',
        iconBg: 'var(--nahom-error-light)',
        title: 'Access Denied',
        subtitle: log.reason || 'Scan rejected',
        isDenied: true,
      })
    } else if (log.scanType === 'Manual Verification') {
      steps.push({
        icon: 'fa-user-check',
        iconBg: 'var(--nahom-warning-light)',
        title: 'Manual Verification',
        subtitle: `Guard: ${log.guardName || 'Security'}`,
      })
    } else if (log.scanType === 'Booking Cancelled') {
      steps.push({
        icon: 'fa-ban',
        iconBg: 'var(--nahom-surface-muted)',
        title: 'Booking Cancelled',
        subtitle: log.reason || 'Booking was cancelled',
      })
    } else if (log.scanType === 'QR Expired') {
      steps.push({
        icon: 'fa-clock-rotate-left',
        iconBg: 'var(--nahom-primary-tint)',
        title: 'QR Code Expired',
        subtitle: log.reason || 'QR pass reached expiration time',
      })
    } else if (log.scanType === 'Refund') {
      steps.push({
        icon: 'fa-rotate-left',
        iconBg: 'var(--nahom-navy-tint)',
        title: 'Refund Processed',
        subtitle: log.remarks || 'Refund was issued to wallet',
      })
    }

    return steps
  }

  const timeline = buildTimeline()

  return (
    <div
      className={`offcanvas offcanvas-end shadow-lg ${show ? 'show' : ''}`}
      tabIndex="-1"
      style={{
        visibility: show ? 'visible' : 'hidden',
        width: '480px',
        borderLeft: 'none',
        borderRadius: '0',
      }}
      aria-labelledby="secLogDrawerLabel"
    >
      {/* Header */}
      <div
        className="offcanvas-header px-4 py-3 border-bottom"
        style={{
          background: isSuccess
            ? 'linear-gradient(135deg, var(--nahom-primary) 0%, var(--nahom-primary) 100%)'
            : 'linear-gradient(135deg, var(--nahom-error) 0%, var(--nahom-error) 100%)',
        }}
      >
        <div className="d-flex align-items-center gap-3">
          <div className="rounded-circle bg-body bg-opacity-25 p-2">
            <Glyph
              className={`fa-solid ${isSuccess ? 'fa-shield-check' : 'fa-shield-exclamation'} text-white fa-lg`}
            />
          </div>
          <div>
            <h5 className="offcanvas-title fw-bold text-white mb-0" id="secLogDrawerLabel">
              Security Log Details
            </h5>
            <p className="text-white text-opacity-75 mb-0 small">
              {log.scanType} &mdash; {log.status}
            </p>
          </div>
        </div>
        <CloseButton className="close-button--light" onClick={onClose} />
      </div>

      <div className="offcanvas-body p-4" style={{ overflowY: 'auto' }}>
        {/* ── Resident Info ── */}
        <div
          className="d-flex align-items-center gap-3 p-3 rounded-3 mb-4"
          style={{
            background: 'var(--nahom-surface-muted)',
            border: '1px solid var(--nahom-border)',
          }}
        >
          {log.residentPhoto ? (
            <img
              src={log.residentPhoto}
              alt={log.residentName}
              className="rounded-circle flex-shrink-0"
              style={{
                width: '56px',
                height: '56px',
                objectFit: 'cover',
                border: '3px solid white',
                boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
              }}
            />
          ) : (
            <div
              className="rounded-circle flex-shrink-0 d-flex align-items-center justify-content-center"
              style={{ width: '56px', height: '56px', background: 'var(--nahom-gray-200)' }}
            >
              <Glyph className="fa-solid fa-user text-muted fa-xl" />
            </div>
          )}
          <div>
            <h5 className="fw-bold mb-0">{log.residentName || 'Unknown Resident'}</h5>
            <p className="text-muted small mb-0">
              <Glyph className="fa-solid fa-hashtag me-1" />
              Log ID: <span className="font-monospace">{log._id?.slice(-8).toUpperCase()}</span>
            </p>
          </div>
        </div>

        {/* ── Amenity & Booking ── */}
        <SectionHeader icon="fa-building" title="Booking & Amenity" />
        <ul className="list-group list-group-flush">
          <DetailRow label="Amenity" value={log.amenityName} />
          <DetailRow label="Booking Ref" value={log.bookingReference} mono />
          <DetailRow label="Building" value={log.building} />
          <DetailRow label="Gate / Tower" value={log.gateName || log.tower} />
        </ul>

        {/* ── Scan Event ── */}
        <SectionHeader icon="fa-radar" title="Scan Event" />
        <ul className="list-group list-group-flush">
          <DetailRow label="Scan Type" value={log.scanType} />
          <DetailRow label="Status" value={log.status} />
          <DetailRow label="Reason" value={log.reason} />
          <DetailRow label="Remarks" value={log.remarks} />
          <DetailRow
            label="Scan Time"
            value={scanTime?.toLocaleString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          />
          {log.entryTime && (
            <DetailRow label="Entry Time" value={new Date(log.entryTime).toLocaleTimeString()} />
          )}
          {log.exitTime && (
            <DetailRow label="Exit Time" value={new Date(log.exitTime).toLocaleTimeString()} />
          )}
        </ul>

        {/* ── Guard Info ── */}
        <SectionHeader icon="fa-user-shield" title="Security Guard" />
        <ul className="list-group list-group-flush">
          <DetailRow label="Guard Name" value={log.guardName || 'System / Auto'} />
          <DetailRow label="Device" value={log.scannerDevice} />
          <DetailRow label="IP Address" value={log.ipAddress} mono />
          <DetailRow label="Browser" value={log.browser} />
        </ul>

        {/* ── Timeline ── */}
        <SectionHeader icon="fa-clock-rotate-left" title="Event Timeline" />
        <div className="ps-1 pt-2">
          {timeline.map((step, i) => (
            <TimelineStep
              key={i}
              icon={step.icon}
              iconBg={step.iconBg}
              title={step.title}
              subtitle={step.subtitle}
              isLast={i === timeline.length - 1}
              isDenied={step.isDenied}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

export default SecurityLogDetailsDrawer
