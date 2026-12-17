import React from 'react'
import { useSelector, useDispatch } from 'react-redux'
import config from '../../../config/config.js'
import QRCode from 'react-qr-code'
import { closeVendorPassModal } from '../store/complaintSlice'
import Glyph from '../../../components/common/Glyph'
import CloseButton from '../../../components/common/CloseButton'

const VendorPassModal = () => {
  const dispatch = useDispatch()
  const { generatedVendorPass, isVendorPassModalOpen } = useSelector((state) => state.complaints)

  if (!isVendorPassModalOpen || !generatedVendorPass) return null

  const handleClose = () => {
    dispatch(closeVendorPassModal())
  }

  // Construct absolute deep link for the pass
  const baseUrl = config.publicUrl
  const passUrl = `${baseUrl}/verify-pass/${generatedVendorPass.shortKey || generatedVendorPass._id}`

  // Prepare share text
  const shareText = `Hello ${generatedVendorPass.visitorDetails?.name}, your Service Pass has been generated. Use this link or QR at the gate: ${passUrl}`
  const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(shareText)}`
  const smsUrl = `sms:?body=${encodeURIComponent(shareText)}`

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
      }}
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--nahom-surface)',
          borderRadius: '12px',
          width: '90%',
          maxWidth: '400px',
          overflow: 'hidden',
          boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            padding: '16px 16px',
            borderBottom: '1px solid var(--nahom-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h5 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>Invitation Created!</h5>
          <CloseButton onClick={handleClose} />
        </div>

        <div style={{ padding: '16px', textAlign: 'center' }}>
          <p style={{ color: 'var(--nahom-text-muted)', fontSize: '14px', marginBottom: '16px' }}>
            Share this QR Code/Pass with your visitor to grant them seamless entry at the gate.
          </p>

          <div
            style={{
              background: 'var(--nahom-surface)',
              padding: '16px',
              border: '1px solid var(--nahom-border)',
              borderRadius: '8px',
              display: 'inline-block',
              marginBottom: '16px',
            }}
          >
            <QRCode value={passUrl} size={180} />
            <div style={{ marginTop: '12px', color: 'var(--nahom-text)' }}>
              <strong style={{ fontSize: '18px' }}>{generatedVendorPass.shortKey || 'PASS'}</strong>
              <div style={{ color: 'var(--nahom-text-muted)', fontSize: '14px', marginTop: '4px' }}>
                {generatedVendorPass.visitorDetails?.name}
              </div>
              <div style={{ color: 'var(--nahom-success)', fontSize: '12px', marginTop: '4px' }}>
                Valid until: {new Date(generatedVendorPass.validity?.endDate).toLocaleDateString()}
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '16px 16px',
            backgroundColor: 'var(--nahom-surface-muted)',
            borderTop: '1px solid var(--nahom-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <button
            onClick={() => {
              if (navigator.share) {
                navigator.share({ text: shareText, url: passUrl }).catch(console.error)
              } else {
                navigator.clipboard.writeText(shareText)
                alert('Link copied to clipboard!')
              }
            }}
            style={{
              width: '100%',
              padding: '10px',
              background: 'var(--nahom-success)',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontWeight: '500',
              fontSize: '14px',
              cursor: 'pointer',
            }}
          >
            <Glyph className="fa-solid fa-share-nodes me-2" /> Share QR Pass Image
          </button>
          <div style={{ display: 'flex', gap: '12px' }}>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              style={{
                flex: 1,
                textAlign: 'center',
                padding: '10px',
                background: '#25D366',
                color: 'white',
                borderRadius: '6px',
                textDecoration: 'none',
                fontWeight: '500',
                fontSize: '14px',
              }}
            >
              <Glyph className="fa-brands fa-whatsapp me-2" /> WhatsApp
            </a>
            <a
              href={smsUrl}
              style={{
                flex: 1,
                textAlign: 'center',
                padding: '10px',
                background: 'var(--nahom-gray-200)',
                color: 'var(--nahom-text)',
                borderRadius: '6px',
                textDecoration: 'none',
                fontWeight: '500',
                fontSize: '14px',
                border: '1px solid var(--nahom-border)',
              }}
            >
              <Glyph className="fa-regular fa-copy me-2" /> Copy Text
            </a>
          </div>
          <button
            onClick={handleClose}
            style={{
              width: '100%',
              padding: '10px',
              background: 'var(--nahom-gray-400)',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontWeight: '500',
              fontSize: '14px',
              cursor: 'pointer',
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

export default VendorPassModal
