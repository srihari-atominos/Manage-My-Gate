import React, { memo } from 'react'
import { CRow, CCol, CCard, CCardBody } from '@coreui/react'

const CalendarAnalytics = memo(({ analytics }) => {
  if (!analytics) return null

  const bookingKpis = analytics.bookingKpis || {}
  const revenue = analytics.revenue || {}

  const todayBookings = bookingKpis.todayBookings || 0
  const upcomingCount = bookingKpis.upcomingBookings || 0
  const dailyRevenue = revenue.dailyRevenue || 0

  const completed = bookingKpis.completedBookings || 0
  const cancelled = (bookingKpis.cancelledBookings || 0) + (bookingKpis.rejectedBookings || 0)
  const active = bookingKpis.checkedInBookings || 0
  const pending = bookingKpis.pendingBookings || 0

  const currentlyInside = active

  return (
    <CRow className="g-3 mb-4">
      {/* Top Row */}
      <CCol xs={6} md={3}>
        <CCard className="kpi-tile kpi-tile--primary h-100">
          <CCardBody className="p-3">
            <div className="small text-uppercase fw-bold mb-1 text-muted">Bookings Today</div>
            <div className="fs-3 fw-bold">{todayBookings}</div>
          </CCardBody>
        </CCard>
      </CCol>
      <CCol xs={6} md={3}>
        <CCard className="kpi-tile kpi-tile--info h-100">
          <CCardBody className="p-3">
            <div className="small text-uppercase fw-bold mb-1 text-muted">Upcoming</div>
            <div className="fs-3 fw-bold">{upcomingCount}</div>
          </CCardBody>
        </CCard>
      </CCol>
      <CCol xs={6} md={3}>
        <CCard className="kpi-tile kpi-tile--success h-100">
          <CCardBody className="p-3">
            <div className="small text-uppercase fw-bold mb-1 text-muted">Revenue Today</div>
            <div className="fs-3 fw-bold">₹{dailyRevenue}</div>
          </CCardBody>
        </CCard>
      </CCol>
      <CCol xs={6} md={3}>
        <CCard className="kpi-tile kpi-tile--warning h-100">
          <CCardBody className="p-3">
            <div className="small text-uppercase fw-bold mb-1 text-muted">Currently Inside</div>
            <div className="fs-3 fw-bold">{currentlyInside}</div>
          </CCardBody>
        </CCard>
      </CCol>

      {/* Bottom Row */}
      <CCol xs={6} md={3}>
        <CCard className="kpi-tile h-100">
          <CCardBody className="p-3">
            <div className="small text-uppercase fw-bold mb-1 text-muted">Confirmed / Active</div>
            <div className="fs-3 fw-bold text-body">{active || todayBookings}</div>
          </CCardBody>
        </CCard>
      </CCol>
      <CCol xs={6} md={3}>
        <CCard className="kpi-tile h-100">
          <CCardBody className="p-3">
            <div className="small text-uppercase fw-bold mb-1 text-muted">Completed</div>
            <div className="fs-3 fw-bold text-body">{completed}</div>
          </CCardBody>
        </CCard>
      </CCol>
      <CCol xs={6} md={3}>
        <CCard className="kpi-tile h-100">
          <CCardBody className="p-3">
            <div className="small text-uppercase fw-bold mb-1 text-muted">Pending Payment</div>
            <div className="fs-3 fw-bold text-body">{pending}</div>
          </CCardBody>
        </CCard>
      </CCol>
      <CCol xs={6} md={3}>
        <CCard className="kpi-tile h-100">
          <CCardBody className="p-3">
            <div className="small text-uppercase fw-bold mb-1 text-danger">Cancelled</div>
            <div className="fs-3 fw-bold text-danger">{cancelled}</div>
          </CCardBody>
        </CCard>
      </CCol>
    </CRow>
  )
})

export default CalendarAnalytics
