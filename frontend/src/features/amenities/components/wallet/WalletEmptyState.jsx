import React, { memo } from 'react'
import { CCard, CCardBody, CButton } from '@coreui/react'
import { useNavigate } from 'react-router-dom'
import CIcon from '../../../../components/common/CIcon'
import { cilQrCode } from '../../../../components/common/coreIcons'

const WalletEmptyState = memo(() => {
  const navigate = useNavigate()

  return (
    <CCard className="border-0 shadow-sm text-center bg-body-secondary">
      <CCardBody className="p-5">
        <div className="mb-4">
          <div
            className="rounded-circle bg-body text-muted d-inline-flex align-items-center justify-content-center shadow-sm"
            style={{ width: '80px', height: '80px' }}
          >
            <CIcon icon={cilQrCode} customClassName="fs-1 opacity-50" size="xl" />
          </div>
        </div>
        <h4 className="fw-bold mb-3">No Active Passes</h4>
        <p className="text-muted mb-4 max-w-md mx-auto">
          You don't have any upcoming confirmed bookings. Book an amenity to generate a digital
          access pass.
        </p>
      </CCardBody>
    </CCard>
  )
})

export default WalletEmptyState
