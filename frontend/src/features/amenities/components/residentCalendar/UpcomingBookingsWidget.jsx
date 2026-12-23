import React, { memo } from 'react'
import { CCard, CCardBody } from '@coreui/react'
import AmenityStatusBadge from '../AmenityStatusBadge.jsx'
import Glyph from '../../../../components/common/Glyph'

const UpcomingBookingsWidget = memo(({ upcomingEvents, onEventClick }) => {
  if (!upcomingEvents || upcomingEvents.length === 0) {
    return (
      <CCard className="border-0 shadow-sm mb-4 bg-body-secondary text-center">
        <CCardBody className="p-4">
          <Glyph className="fa-solid fa-calendar-check fs-2 text-muted mb-2" />
          <p className="text-muted mb-0 small">No upcoming bookings</p>
        </CCardBody>
      </CCard>
    )
  }

  // Display only the next 3
  const displayEvents = upcomingEvents.slice(0, 3)

  return (
    <CCard className="border-0 shadow-sm mb-4">
      <CCardBody className="p-0">
        <div className="p-3 border-bottom bg-body-secondary">
          <h6 className="fw-bold mb-0 text-uppercase text-muted">Upcoming Bookings</h6>
        </div>
        <div>
          {displayEvents.map((event, index) => (
            <div
              key={event.id}
              className={`p-3 cursor-pointer hover-bg-body-secondary d-flex align-items-center gap-3 ${index !== displayEvents.length - 1 ? 'border-bottom' : ''}`}
              onClick={() => onEventClick(event)}
              role="button"
              tabIndex="0"
              onKeyDown={(e) => {
                if (e.key === 'Enter') onEventClick(event)
              }}
            >
              <div
                style={{
                  width: '60px',
                  height: '60px',
                  borderRadius: '8px',
                  backgroundImage: `url(${event.image})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  flexShrink: 0,
                }}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="fw-bold text-truncate mb-1">{event.amenityName}</div>
                <div className="small text-muted mb-2">
                  <Glyph className="fa-regular fa-calendar me-1" />
                  {new Date(event.date).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}{' '}
                  | {event.start}
                </div>
                <div className="d-flex gap-2 flex-wrap">
                  <AmenityStatusBadge status={event.status} />
                  <span
                    className={`badge bg-${event.paymentStatus === 'paid' ? 'success' : event.paymentStatus === 'failed' ? 'danger' : 'warning'} text-white`}
                  >
                    {event.paymentStatus.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CCardBody>
    </CCard>
  )
})

export default UpcomingBookingsWidget
