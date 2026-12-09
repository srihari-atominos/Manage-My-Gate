import React, { useEffect, useState } from 'react'
import { CAlert, CButton } from '@coreui/react'
import { getWebNetworkStatus, subscribeWebNetworkStatus } from '../utils/networkStatus'

export const GlobalNetworkBanner = () => {
  const [network, setNetwork] = useState(() => getWebNetworkStatus())

  useEffect(() => {
    return subscribeWebNetworkStatus((next) => setNetwork({ ...next }))
  }, [])

  if (!network.issue) return null

  let color = 'warning'
  let title = 'Connection Issue'
  let message = 'Unable to reach the server right now. Please try again.'

  if (network.issue === 'offline') {
    color = 'danger'
    title = 'No Internet Connection'
    message = 'You appear to be offline. Changes may not save until your connection returns.'
  } else if (network.issue === 'maintenance') {
    color = 'info'
    title = 'Scheduled Maintenance'
    message =
      network.maintenanceMessage ||
      'Our servers are undergoing brief maintenance. Please try again shortly.'
  } else if (network.issue === 'backend_unavailable') {
    color = 'warning'
    title = 'Server Temporarily Unavailable'
    message = 'We are having trouble reaching the server. Please retry in a moment.'
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1080,
        padding: '0.5rem 1rem',
        pointerEvents: 'none',
      }}
    >
      <CAlert
        color={color}
        className="d-flex align-items-center justify-content-between shadow-sm mb-0 mx-auto"
        style={{ maxWidth: '720px', pointerEvents: 'auto' }}
      >
        <div className="me-3">
          <strong>{title}:</strong> {message}
          {network.issue === 'maintenance' && network.maintenanceUntil ? (
            <span className="ms-2 small opacity-75">(Until {network.maintenanceUntil})</span>
          ) : null}
        </div>
        <CButton
          color={color}
          variant="outline"
          size="sm"
          onClick={() => window.location.reload()}
        >
          Retry
        </CButton>
      </CAlert>
    </div>
  )
}

export default GlobalNetworkBanner
