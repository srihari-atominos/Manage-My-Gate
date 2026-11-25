import React, { memo, useState } from 'react'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CBadge,
} from '@coreui/react'
import { formatCurrency, formatTimeAMPM } from '../../utils/amenityUtils.js'

const BookingApprovalModal = memo(
  ({ visible, onClose, data, onPayNow, onViewBookings }) => {
    const [qrExpanded, setQrExpanded] = useState(false)

    if (!data) return null

    const isApproved = data.action === 'APPROVED' || data.status === 'confirmed' || data.bookingStatus === 'CONFIRMED'
    const isRejected = data.action === 'REJECTED' || data.status === 'rejected' || data.bookingStatus === 'REJECTED'

    const facilityName =
      data.facility?.name ||
      data.amenityName ||
      data.facilityName ||
      'Amenity Booking'

    const facilityLocation = data.facility?.location || data.location || ''

    const bookingDate =
      data.bookingDate ||
      data.date ||
      (data.requestedStartDateTime
        ? new Date(data.requestedStartDateTime).toISOString().split('T')[0]
        : '')

    const formattedDate = bookingDate
      ? new Date(bookingDate + 'T00:00:00').toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })
      : ''

    const startTime =
      data.startTime ||
      (data.requestedStartDateTime
        ? new Date(data.requestedStartDateTime).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          })
        : '')

    const endTime =
      data.endTime ||
      (data.requestedEndDateTime
        ? new Date(data.requestedEndDateTime).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          })
        : '')

    const balanceAmount = Number(
      data.balanceAmount !== undefined
        ? data.balanceAmount
        : data.amountDue !== undefined
          ? data.amountDue
          : data.paymentStatus === 'pending' || data.paymentStatus === 'PENDING'
            ? data.totalAmount || data.price || 0
            : 0
    )

    const isPaid =
      balanceAmount <= 0 ||
      ['paid', 'PAID', 'success', 'SUCCESS'].includes(data.paymentStatus)

    const qrCode = data.pass?.qrCode || data.qrCode || null

    return (
      <CModal
        visible={visible}
        onClose={onClose}
        alignment="center"
        backdrop="static"
        size="md"
        className="booking-approval-modal"
      >
        <CModalHeader
          className={`border-bottom text-white ${
            isApproved ? 'bg-success' : 'bg-danger'
          }`}
        >
          <CModalTitle className="d-flex align-items-center gap-2 fs-5 fw-bold text-white">
            <i
              className={`fa-solid ${
                isApproved ? 'fa-circle-check' : 'fa-circle-xmark'
              }`}
            ></i>
            {isApproved ? 'Booking Request Approved!' : 'Booking Request Declined'}
          </CModalTitle>
        </CModalHeader>

        <CModalBody className="p-4">
          {/* Header Status Card */}
          <div className="text-center mb-4">
            <div
              className={`rounded-circle d-inline-flex align-items-center justify-content-center mb-3 ${
                isApproved
                  ? 'bg-success bg-opacity-10 text-success'
                  : 'bg-danger bg-opacity-10 text-danger'
              }`}
              style={{ width: '64px', height: '64px' }}
            >
              <i
                className={`fa-solid ${
                  isApproved ? 'fa-check fs-2' : 'fa-xmark fs-2'
                }`}
              ></i>
            </div>
            <h4 className="fw-bold mb-1">{facilityName}</h4>
            {facilityLocation && (
              <p className="text-muted small mb-0">
                <i className="fa-solid fa-location-dot me-1 text-danger"></i>
                {facilityLocation}
              </p>
            )}
          </div>

          {/* Details Overview Box */}
          <div className="bg-light p-3 rounded-3 border mb-3">
            <div className="row g-2 small">
              <div className="col-6">
                <span className="text-muted d-block">Booking Reference</span>
                <span className="fw-semibold text-dark">
                  #{data.reservationNumber || data.bookingId || data._id?.slice?.(-6) || 'N/A'}
                </span>
              </div>
              <div className="col-6">
                <span className="text-muted d-block">Date</span>
                <span className="fw-semibold text-dark">{formattedDate || bookingDate}</span>
              </div>
              <div className="col-6">
                <span className="text-muted d-block">Time Slot</span>
                <span className="fw-semibold text-dark">
                  {startTime && endTime
                    ? `${formatTimeAMPM(startTime)} - ${formatTimeAMPM(endTime)}`
                    : 'N/A'}
                </span>
              </div>
              <div className="col-6">
                <span className="text-muted d-block">Status</span>
                <CBadge color={isApproved ? 'success' : 'danger'}>
                  {isApproved ? 'Approved' : 'Rejected'}
                </CBadge>
              </div>
            </div>
          </div>

          {/* Case 1: Approved - Payment Needed */}
          {isApproved && !isPaid && balanceAmount > 0 && (
            <div className="alert alert-warning border-warning border-opacity-25 d-flex flex-column gap-2 p-3 mb-3">
              <div className="d-flex align-items-center justify-content-between">
                <div>
                  <strong className="d-block text-dark">
                    <i className="fa-solid fa-clock-rotate-left me-1 text-warning"></i>
                    Action Required: Payment Pending
                  </strong>
                  <span className="small text-muted">
                    Pay the booking fee to instantly activate your gate pass.
                  </span>
                </div>
                <div className="text-end">
                  <span className="small text-muted d-block">Amount Due</span>
                  <span className="fs-5 fw-bold text-dark">
                    {formatCurrency(balanceAmount)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Case 2: Approved - Confirmed / QR Ready */}
          {isApproved && (isPaid || qrCode) && (
            <div className="bg-body-secondary p-3 rounded-3 border text-center mb-3">
              <div className="d-flex align-items-center justify-content-center gap-2 mb-2 text-success fw-bold small">
                <i className="fa-solid fa-qrcode"></i> Digital Gate Pass Ready
              </div>
              {qrCode ? (
                <>
                  <div className="d-flex justify-content-center my-2">
                    <img
                      src={qrCode}
                      alt="Access QR Code"
                      style={{
                        width: qrExpanded ? '200px' : '130px',
                        height: qrExpanded ? '200px' : '130px',
                        cursor: 'pointer',
                        borderRadius: '8px',
                        border: '1px solid #ced4da',
                        backgroundColor: '#ffffff',
                        padding: '4px',
                      }}
                      onClick={() => setQrExpanded(!qrExpanded)}
                    />
                  </div>
                  <p className="text-muted small mb-0">
                    Scan this QR code at the facility scanner entrance to enter.
                  </p>
                </>
              ) : (
                <div className="py-2 text-muted small">
                  <i className="fa-solid fa-spinner fa-spin me-2"></i> Generating digital access pass...
                </div>
              )}
            </div>
          )}

          {/* Case 3: Rejected with Reason and Refund Details */}
          {isRejected && (
            <div className="alert alert-danger border-danger border-opacity-25 p-3 mb-3">
              <strong className="d-block mb-1 text-danger">
                <i className="fa-solid fa-triangle-exclamation me-1"></i>
                Reason for Rejection:
              </strong>
              <p className="small mb-2 text-dark">
                {data.rejectionReason || data.notes || 'The administrator declined this booking request.'}
              </p>
              {data.refundAmount > 0 && (
                <div className="bg-white p-2 rounded border small text-success fw-semibold">
                  <i className="fa-solid fa-wallet me-1"></i>
                  {formatCurrency(data.refundAmount)} was automatically refunded to your Digital Wallet.
                </div>
              )}
            </div>
          )}
        </CModalBody>

        <CModalFooter className="d-flex justify-content-between p-3 bg-light border-top">
          <CButton color="secondary" variant="ghost" onClick={onClose}>
            Close
          </CButton>

          <div className="d-flex gap-2">
            {isApproved && !isPaid && balanceAmount > 0 && onPayNow && (
              <CButton
                color="success"
                className="fw-bold px-4 text-white shadow-sm"
                onClick={() => onPayNow(data)}
              >
                <i className="fa-solid fa-credit-card me-2"></i>
                Pay Now ({formatCurrency(balanceAmount)})
              </CButton>
            )}

            {isApproved && (isPaid || qrCode) && onViewBookings && (
              <CButton
                color="primary"
                className="fw-bold px-3 shadow-sm"
                onClick={onViewBookings}
              >
                <i className="fa-solid fa-calendar-check me-2"></i>
                View in My Bookings
              </CButton>
            )}

            {isRejected && onViewBookings && (
              <CButton
                color="outline-primary"
                className="fw-semibold px-3"
                onClick={onViewBookings}
              >
                <i className="fa-solid fa-magnifying-glass me-2"></i>
                Find Another Slot
              </CButton>
            )}
          </div>
        </CModalFooter>
      </CModal>
    )
  }
)

BookingApprovalModal.displayName = 'BookingApprovalModal'

export default BookingApprovalModal
