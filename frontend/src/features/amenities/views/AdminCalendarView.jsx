import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'

import useAdminCalendar from '../hooks/useAdminCalendar.js'
import useAdminBookingSocket from '../hooks/useAdminBookingSocket.js'
import CalendarHeader from '../components/calendar/CalendarHeader.jsx'
import CalendarGrid from '../components/calendar/CalendarGrid.jsx'
import CalendarFilters from '../components/calendar/CalendarFilters.jsx'
import CalendarEventDrawer from '../components/calendar/CalendarEventDrawer.jsx'
import CalendarAnalytics from '../components/calendar/CalendarAnalytics.jsx'
import AmenitiesTopNav from '../components/AmenitiesTopNav.jsx'
import CancelBookingModal from '../components/booking/CancelBookingModal.jsx'

import Card from '../../../components/common/Card'
import AppLoader from '../../../components/common/AppLoader'

import { adminCancelBooking } from '../services/amenityBookingApi.js'
import '../styles/_amenities.scss'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5 },
  },
}

const AdminCalendarView = () => {
  const { t } = useTranslation()
  const {
    visibleEvents,
    analytics,
    loading,
    error,
    viewMode,
    setViewMode,
    currentDate,
    setCurrentDate,
    navigateDate,
    setToday,
    filters,
    updateFilters,
    loadEvents,
  } = useAdminCalendar()

  useAdminBookingSocket(loadEvents)

  const [drawerVisible, setDrawerVisible] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [bookingToCancel, setBookingToCancel] = useState(null)
  const [isCancelling, setIsCancelling] = useState(false)

  useEffect(() => {
    loadEvents()
  }, [loadEvents])

  const handleEventClick = (event) => {
    setSelectedEvent(event)
    setDrawerVisible(true)
  }

  const handleCancelClick = (event) => {
    setBookingToCancel(event.metadata)
  }

  const handleConfirmCancel = async (bookingId, reason) => {
    try {
      setIsCancelling(true)
      await adminCancelBooking(bookingId, reason)
      toast.success(t('amenities.bookingCancelledSuccess', 'Booking cancelled successfully'))
      setBookingToCancel(null)
      setDrawerVisible(false)
      loadEvents()
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          t('amenities.cancelFailed', 'Failed to cancel booking'),
      )
    } finally {
      setIsCancelling(false)
    }
  }

  const handleDateSelect = (dateStr) => {
    setCurrentDate(new Date(`${dateStr}T00:00:00`))
    setViewMode('day')
  }

  return (
    <motion.div
      className="amenities-module-wrapper amenity-os-theme"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <AmenitiesTopNav />
      <div className="view-container" style={{ padding: 'var(--nahom-space-6)' }}>
        {/* Page Header */}
        <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-6)' }}>
          <h1
            style={{
              marginBottom: 'var(--nahom-space-2)',
              fontSize: 'var(--nahom-font-3xl)',
              fontWeight: 700,
              color: 'var(--nahom-heading)',
            }}
          >
            {t('amenities.adminCalendar', 'Admin Calendar')}
          </h1>
          <p style={{ color: 'var(--nahom-gray-600)', fontSize: 'var(--nahom-font-sm)' }}>
            {t('amenities.manageViewBookings', 'Manage and view all amenity bookings')}
          </p>
        </motion.div>

        {/* Analytics Section */}
        <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-6)' }}>
          <CalendarAnalytics analytics={analytics} />
        </motion.div>

        {/* Error Alert */}
        {error && (
          <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-6)' }}>
            <Card
              variant="outlined"
              style={{
                borderLeftWidth: '4px',
                borderLeftStyle: 'solid',
                borderLeftColor: 'var(--nahom-error)',
                backgroundColor: 'rgba(239, 68, 68, 0.05)',
                padding: 'var(--nahom-space-4)',
              }}
            >
              <div
                style={{ display: 'flex', gap: 'var(--nahom-space-3)', alignItems: 'flex-start' }}
              >
                <AlertCircle
                  size={20}
                  style={{ color: 'var(--nahom-error)', flexShrink: 0, marginTop: '2px' }}
                />
                <div style={{ color: 'var(--nahom-error)', fontSize: 'var(--nahom-font-sm)' }}>
                  {error}
                </div>
              </div>
            </Card>
          </motion.div>
        )}

        {/* Calendar Layout */}
        <motion.div
          variants={itemVariants}
          className="stack-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 3fr',
            gap: 'var(--nahom-space-6)',
            alignItems: 'start',
          }}
        >
          {/* Sidebar Filters */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
          >
            <CalendarFilters filters={filters} updateFilters={updateFilters} />
          </motion.div>

          {/* Main Calendar Area */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Card variant="glass">
              <div>
                <CalendarHeader
                  currentDate={currentDate}
                  viewMode={viewMode}
                  setViewMode={setViewMode}
                  navigateDate={navigateDate}
                  setToday={setToday}
                />

                {loading && visibleEvents.length === 0 ? (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      padding: 'var(--nahom-space-12)',
                    }}
                  >
                    <AppLoader variant="block" />
                  </div>
                ) : (
                  <CalendarGrid
                    viewMode={viewMode}
                    currentDate={currentDate}
                    events={visibleEvents}
                    onEventClick={handleEventClick}
                    onDateSelect={handleDateSelect}
                  />
                )}
              </div>
            </Card>
          </motion.div>
        </motion.div>

        {/* Event Drawer */}
        <CalendarEventDrawer
          visible={drawerVisible}
          onClose={() => setDrawerVisible(false)}
          event={selectedEvent}
          onCancelClick={handleCancelClick}
          onReviewSuccess={loadEvents}
        />

        {/* Cancel Booking Modal */}
        <CancelBookingModal
          visible={!!bookingToCancel}
          onClose={() => setBookingToCancel(null)}
          onConfirm={handleConfirmCancel}
          booking={bookingToCancel}
          isSubmitting={isCancelling}
        />
      </div>
    </motion.div>
  )
}

export default AdminCalendarView
