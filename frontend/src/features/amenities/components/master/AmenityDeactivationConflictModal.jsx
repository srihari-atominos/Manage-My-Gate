import React from 'react'
import Glyph from '../../../../components/common/Glyph'
import CloseButton from '../../../../components/common/CloseButton'

export const AmenityDeactivationConflictModal = ({
  visible,
  amenity,
  bookingsCount = 1,
  isLoading = false,
  onHonorExisting,
  onCancelAndRefund,
  onClose,
}) => {
  if (!visible || !amenity) return null

  return (
    <div className="modal-overlay active amenity-os-theme">
      <div className="modal-box" style={{ maxWidth: '480px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'rgba(245, 158, 11, 0.15)',
                color: 'var(--nahom-warning)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
              }}
            >
              <Glyph className="fa-solid fa-triangle-exclamation" />
            </div>
            <h2 style={{ margin: 0 }} className="fs-4">
              Active Bookings Conflict
            </h2>
          </div>
          <CloseButton onClick={onClose} disabled={isLoading} />
        </div>

        <div
          className="modal-body"
          style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
        >
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '14px', lineHeight: '1.5' }}>
            <strong>{amenity.name}</strong> currently has{' '}
            <span style={{ color: 'var(--nahom-warning)', fontWeight: 'bold' }}>
              {bookingsCount} upcoming confirmed booking{bookingsCount === 1 ? '' : 's'}
            </span>
            . How would you like to handle these existing reservations?
          </p>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            {/* Option 1: Honor Existing */}
            <div
              style={{
                border: '1px solid rgba(214, 107, 50, 0.3)',
                borderRadius: '12px',
                padding: '14px',
                background: 'rgba(214, 107, 50, 0.05)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <Glyph
                  className="fa-regular fa-calendar-check"
                  style={{ color: 'var(--nahom-primary)', marginTop: '3px', fontSize: '16px' }}
                />
                <div>
                  <div style={{ fontWeight: '600', fontSize: '14px', color: 'var(--text-main)' }}>
                    Honor Existing Bookings
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Deactivate facility for new reservations, but keep and honor all existing
                    scheduled bookings.
                  </div>
                </div>
              </div>
              <button
                className="btn"
                style={{
                  marginTop: '12px',
                  width: '100%',
                  background: 'var(--nahom-primary)',
                  color: 'white',
                  borderColor: 'var(--nahom-primary)',
                  fontSize: '13px',
                  padding: '8px',
                }}
                disabled={isLoading}
                onClick={onHonorExisting}
              >
                {isLoading ? 'Processing...' : 'Honor Existing & Deactivate'}
              </button>
            </div>

            {/* Option 2: Cancel & Refund */}
            <div
              style={{
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '12px',
                padding: '14px',
                background: 'rgba(239, 68, 68, 0.05)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <Glyph
                  className="fa-solid fa-rotate-left"
                  style={{ color: 'var(--nahom-error)', marginTop: '3px', fontSize: '16px' }}
                />
                <div>
                  <div style={{ fontWeight: '600', fontSize: '14px', color: 'var(--text-main)' }}>
                    Cancel & Refund All
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Cancel all {bookingsCount} upcoming bookings immediately and initiate 100% full
                    refunds to residents.
                  </div>
                </div>
              </div>
              <button
                className="btn"
                style={{
                  marginTop: '12px',
                  width: '100%',
                  background: 'var(--nahom-error)',
                  color: 'white',
                  borderColor: 'var(--nahom-error)',
                  fontSize: '13px',
                  padding: '8px',
                }}
                disabled={isLoading}
                onClick={onCancelAndRefund}
              >
                {isLoading ? 'Processing...' : 'Cancel, Refund & Deactivate'}
              </button>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            className="btn btn-outline"
            onClick={onClose}
            disabled={isLoading}
            style={{ width: '100%' }}
          >
            Keep Facility Active (Cancel)
          </button>
        </div>
      </div>
    </div>
  )
}

export default AmenityDeactivationConflictModal
