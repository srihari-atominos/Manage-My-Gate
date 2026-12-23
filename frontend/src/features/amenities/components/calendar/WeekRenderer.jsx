import React, { memo } from 'react'
import Glyph from '../../../../components/common/Glyph'

const WeekRenderer = memo(({ currentDate, events = [], onEventClick }) => {
  // Generate 7 days starting from Sunday
  const startOfWeek = new Date(currentDate)
  startOfWeek.setDate(currentDate.getDate() - currentDate.getDay())

  const days = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek)
    d.setDate(startOfWeek.getDate() + i)
    days.push(d)
  }

  const hours = Array.from({ length: 24 }, (_, i) => i)
  const hourHeight = 60 // 60px per hour

  const getEventsForDay = (dateObj) => {
    const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`
    return events.filter((e) => e.date === dateStr)
  }

  const parseTime = (timeStr) => {
    if (!timeStr) return 0
    const [h, m] = timeStr.split(':').map(Number)
    return h + m / 60
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed':
      case 'approved':
        return {
          bg: 'var(--nahom-success-light)',
          border: 'var(--nahom-success)',
          text: 'var(--nahom-success)',
        }
      case 'pending':
        return {
          bg: 'var(--nahom-warning-light)',
          border: 'var(--nahom-warning)',
          text: 'var(--nahom-warning)',
        }
      case 'checked-in':
      case 'entered':
        return {
          bg: 'var(--nahom-navy-tint)',
          border: 'var(--nahom-primary)',
          text: 'var(--nahom-navy-ink)',
        }
      case 'completed':
        return {
          bg: 'var(--nahom-surface-muted)',
          border: 'var(--nahom-gray-400)',
          text: 'var(--nahom-text)',
        }
      case 'cancelled':
      case 'rejected':
        return {
          bg: 'var(--nahom-error-light)',
          border: 'var(--nahom-error)',
          text: 'var(--nahom-error)',
        }
      case 'in_progress':
      case 'maintenance':
        return {
          bg: 'var(--nahom-primary-tint)',
          border: 'var(--nahom-primary)',
          text: 'var(--nahom-primary-hover)',
        }
      case 'open':
        return {
          bg: 'var(--nahom-surface-muted)',
          border: 'var(--nahom-border)',
          text: 'var(--nahom-text-muted)',
        }
      default:
        return {
          bg: 'var(--nahom-surface-muted)',
          border: 'var(--nahom-border)',
          text: 'var(--nahom-text)',
        }
    }
  }

  return (
    <div className="rcv-week-grid-container">
      {/* Header */}
      <div className="rcv-week-header">
        <div className="rcv-time-col-header"></div>
        {days.map((d, i) => {
          const isToday = d.toDateString() === new Date().toDateString()
          return (
            <div key={i} className={`rcv-day-col-header ${isToday ? 'is-today' : ''}`}>
              <div className="rcv-day-name">
                {d.toLocaleDateString('en-US', { weekday: 'short' })}
              </div>
              <div className="rcv-day-date">{d.getDate()}</div>
            </div>
          )
        })}
      </div>

      {/* Body */}
      <div className="rcv-week-body">
        <div className="rcv-time-col">
          {hours.map((h) => (
            <div key={h} className="rcv-time-slot">
              {h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`}
            </div>
          ))}
        </div>

        <div className="rcv-days-wrapper">
          {days.map((d, i) => {
            const dayEvents = getEventsForDay(d)
            return (
              <div key={i} className="rcv-day-col">
                {hours.map((h) => (
                  <div key={h} className="rcv-grid-cell"></div>
                ))}

                {/* Render Events Absolute */}
                {dayEvents.map((evt) => {
                  const startH = parseTime(evt.start)
                  const endH = parseTime(evt.end)
                  const dur = Math.max(endH - startH, 0.5) // min 30 min height
                  const top = startH * hourHeight
                  const height = dur * hourHeight
                  const colors = getStatusColor(evt.colorKey || evt.status)
                  const isMaint = evt.type === 'maintenance'

                  return (
                    <div
                      key={evt.id}
                      className={`rcv-event-card ${isMaint ? 'rcv-event-card--maintenance' : ''}`}
                      style={{
                        top: `${top}px`,
                        height: `${height}px`,
                        backgroundColor: colors.bg,
                        borderColor: colors.border,
                        color: colors.text,
                      }}
                      onClick={() => onEventClick && onEventClick(evt)}
                    >
                      <div className="rcv-event-title d-flex align-items-center justify-content-between">
                        <span className="text-truncate">
                          {isMaint && <Glyph className="fa-solid fa-wrench me-1" />}
                          {evt.title}
                        </span>
                        {!isMaint && evt.paymentStatus && (
                          <span
                            className="badge ms-1"
                            style={{
                              fontSize: '9px',
                              padding: '1px 4px',
                              backgroundColor:
                                evt.paymentStatus === 'PAID'
                                  ? 'var(--nahom-success)'
                                  : evt.paymentStatus === 'PARTIALLY_PAID'
                                    ? 'var(--nahom-warning)'
                                    : 'var(--nahom-error)',
                              color: '#fff',
                            }}
                          >
                            {evt.paymentStatus === 'PAID'
                              ? 'Paid'
                              : evt.paymentStatus === 'PARTIALLY_PAID'
                                ? '◐ Partial'
                                : '! Unpaid'}
                          </span>
                        )}
                      </div>
                      <div className="rcv-event-time">
                        {evt.start} - {evt.end}
                      </div>
                      {evt.subtitle && (
                        <div className="rcv-event-subtitle text-truncate">{evt.subtitle}</div>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>

      <style>{`
        .rcv-week-grid-container {
          background: var(--nahom-surface);
          border-radius: 16px;
          border: 1px solid var(--nahom-border);
          overflow-x: auto;
          display: flex;
          flex-direction: column;
          height: 700px;
        }
        .rcv-week-header {
          display: flex;
          border-bottom: 1px solid var(--nahom-border);
          background: var(--nahom-surface-muted);
          position: sticky;
          top: 0;
          z-index: 20;
        }
        .rcv-time-col-header {
          width: 60px;
          flex-shrink: 0;
          border-right: 1px solid var(--nahom-border);
        }
        .rcv-day-col-header {
          flex: 1;
          min-width: 120px;
          padding: 12px 8px;
          text-align: center;
          border-right: 1px solid var(--nahom-border);
        }
        .rcv-day-col-header.is-today .rcv-day-date {
          background: var(--nahom-primary);
          color: #fff;
        }
        .rcv-day-name {
          font-size: 12px;
          font-weight: 600;
          color: var(--nahom-text-muted);
          text-transform: uppercase;
        }
        .rcv-day-date {
          font-size: 18px;
          font-weight: 700;
          color: var(--nahom-text);
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          margin: 4px auto 0;
        }
        .rcv-week-body {
          display: flex;
          flex: 1;
          overflow-y: auto;
          position: relative;
        }
        .rcv-time-col {
          width: 60px;
          flex-shrink: 0;
          border-right: 1px solid var(--nahom-border);
          background: var(--nahom-surface);
          position: sticky;
          left: 0;
          z-index: 10;
        }
        .rcv-time-slot {
          height: 60px;
          padding: 8px 4px;
          text-align: right;
          font-size: 11px;
          color: var(--nahom-text-muted);
          font-weight: 500;
          border-bottom: 1px solid transparent; /* Visual spacer */
          box-sizing: border-box;
          transform: translateY(-8px);
        }
        .rcv-days-wrapper {
          display: flex;
          flex: 1;
        }
        .rcv-day-col {
          flex: 1;
          min-width: 120px;
          border-right: 1px solid var(--nahom-border);
          position: relative;
        }
        .rcv-grid-cell {
          height: 60px;
          border-bottom: 1px dashed var(--nahom-border);
          box-sizing: border-box;
        }
        .rcv-event-card {
          position: absolute;
          left: 2px;
          right: 4px;
          border-left: 4px solid;
          border-radius: 6px;
          padding: 4px 6px;
          font-size: 11px;
          overflow: hidden;
          cursor: pointer;
          box-shadow: 0 2px 4px rgba(0,0,0,0.05);
          transition: transform 0.1s;
          z-index: 5;
        }
        .rcv-event-card:hover {
          transform: scale(1.02);
          z-index: 10;
        }
        .rcv-event-title {
          font-weight: 700;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .rcv-event-time {
          font-size: 10px;
          opacity: 0.9;
        }
        .rcv-event-subtitle {
          margin-top: 2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      `}</style>
    </div>
  )
})

export default WeekRenderer
