import React, { useState } from 'react'
import toast from 'react-hot-toast'
import Glyph from '../../../components/common/Glyph'

export const GateConsoleView = ({ passes, setPasses, onCheckInSuccess }) => {
  // QR Scan Scanner Simulator states
  const [scanCode, setScanCode] = useState('')
  const [scanResult, setScanResult] = useState(null) // 'success' or 'fail'
  const [matchedPass, setMatchedPass] = useState(null)

  // Fallback search states
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])

  // Ad-hoc Walk-in states
  const [walkinName, setWalkinName] = useState('')
  const [walkinPhone, setWalkinPhone] = useState('')
  const [walkinPlate, setWalkinPlate] = useState('')
  const [walkinVilla, setWalkinVilla] = useState('')
  const [walkinPurpose, setWalkinPurpose] = useState('')
  const [walkinStatus, setWalkinStatus] = useState('idle') // 'idle' | 'sending' | 'approved' | 'denied'

  // Handle mock scan verification
  const handleVerifyScan = (e) => {
    e.preventDefault()
    if (!scanCode.trim()) {
      toast.error('Please enter a Pass Code or scan QR.')
      return
    }

    const found = passes.find((p) => p.id.toLowerCase() === scanCode.trim().toLowerCase())

    if (found) {
      if (
        found.status === 'ACTIVE' ||
        found.status === 'Active' ||
        found.status === 'PENDING' ||
        found.status === 'Pending'
      ) {
        setScanResult('success')
        setMatchedPass(found)
        toast.success(`Access Granted for ${found.visitorName}!`)
      } else {
        setScanResult('fail')
        setMatchedPass(found)
        toast.error(`Access Denied: Pass is ${found.status}.`)
      }
    } else {
      setScanResult('fail')
      setMatchedPass(null)
      toast.error('Access Denied: Invalid or unregistered Pass Code.')
    }
  }

  const handleCheckInScanned = () => {
    if (matchedPass) {
      onCheckInSuccess({
        id: `L-${Math.floor(100 + Math.random() * 900)}`,
        visitorName: matchedPass.visitorName,
        type: matchedPass.method,
        villa: 'Villa 102', // Default destination
        resident: 'David Lee',
        checkIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        checkOut: '—',
        status: 'INSIDE',
        guard: 'Officer Ramesh',
      })
      // Update pass usage
      setPasses((prev) => prev.map((p) => (p.id === matchedPass.id ? { ...p, uses: '1 / 2' } : p)))
      toast.success('Check-in logged successfully.')
      setScanCode('')
      setScanResult(null)
      setMatchedPass(null)
    }
  }

  // Fallback Search Handler
  const handleSearch = (val) => {
    setSearchQuery(val)
    if (!val.trim()) {
      setSearchResults([])
      return
    }
    const filtered = (passes || []).filter((p) => {
      if (!p) return false
      const name = p.visitorName || p.visitorDetails?.name || ''
      const passId = p.id || p._id || ''
      return (
        name.toLowerCase().includes(val.toLowerCase()) ||
        passId.toLowerCase().includes(val.toLowerCase()) ||
        (p.details && p.details.toLowerCase().includes(val.toLowerCase()))
      )
    })
    setSearchResults(filtered)
  }

  const handleCheckInFallback = (pass) => {
    if (pass.status !== 'ACTIVE') {
      toast.error('Cannot check-in. Pass is expired.')
      return
    }
    onCheckInSuccess({
      id: `L-${Math.floor(100 + Math.random() * 900)}`,
      visitorName: pass.visitorName,
      type: pass.method,
      villa: 'Villa 102',
      resident: 'David Lee',
      checkIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      checkOut: '—',
      status: 'INSIDE',
      guard: 'Officer Ramesh',
    })
    toast.success(`Allowed Entry for ${pass.visitorName}.`)
    setSearchQuery('')
    setSearchResults([])
  }

  // Ad-hoc Walk-in Handler
  const handleWalkInSubmit = (e) => {
    e.preventDefault()
    if (!walkinName.trim() || !walkinVilla.trim() || !walkinPurpose.trim()) {
      toast.error('Please enter name, destination villa, and purpose of visit.')
      return
    }

    setWalkinStatus('sending')
    toast.loading('Sending approval request to resident...', { id: 'walkin-req' })

    // Simulate resident approval after 4 seconds
    setTimeout(() => {
      setWalkinStatus('approved')
      toast.success('Resident Approved Entry!', { id: 'walkin-req' })

      onCheckInSuccess({
        id: `L-${Math.floor(100 + Math.random() * 900)}`,
        visitorName: walkinName,
        type: 'guest',
        villa: walkinVilla.includes('Villa') ? walkinVilla : `Villa ${walkinVilla}`,
        resident: 'David Lee', // default resident name
        checkIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        checkOut: '—',
        status: 'INSIDE',
        guard: 'Officer Ramesh',
      })

      // Clear Form after 2 seconds
      setTimeout(() => {
        setWalkinName('')
        setWalkinPhone('')
        setWalkinPlate('')
        setWalkinVilla('')
        setWalkinPurpose('')
        setWalkinStatus('idle')
      }, 2000)
    }, 4000)
  }

  return (
    <div className="dashboard-grid" style={{ gap: '16px' }}>
      {/* Left Column: QR Code + Fallback Search */}
      <div style={{ flex: 1.2, display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Card 1: QR scan simulator */}
        <div className="card">
          <h3 style={{ fontSize: '18px', marginBottom: '14px' }}>
            <Glyph
              className="fa-solid fa-qrcode"
              style={{ color: 'var(--primary)', marginRight: '8px' }}
            />{' '}
            QR Scan Simulator
          </h3>

          <form
            onSubmit={handleVerifyScan}
            style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}
          >
            <input
              type="text"
              className="form-control"
              placeholder="Scan/Type Pass Code (e.g. G-10029)"
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              style={{ whiteSpace: 'nowrap', fontWeight: '600' }}
            >
              Verify Code
            </button>
          </form>

          {/* Scan result display */}
          {scanResult && (
            <div
              style={{
                borderRadius: '12px',
                padding: '14px',
                backgroundColor:
                  scanResult === 'success'
                    ? 'var(--nahom-success-light)'
                    : 'var(--nahom-error-light)',
                border: `1px dashed ${scanResult === 'success' ? 'var(--nahom-success)' : 'var(--nahom-error)'}`,
                textAlign: 'center',
              }}
            >
              {scanResult === 'success' && matchedPass ? (
                <div>
                  <Glyph
                    className="fa-solid fa-circle-check"
                    style={{
                      fontSize: '30px',
                      color: 'var(--nahom-success)',
                      marginBottom: '12px',
                    }}
                  />
                  <h4
                    style={{
                      margin: 0,
                      color: 'var(--nahom-success)',
                      fontSize: '18px',
                      fontWeight: 700,
                    }}
                  >
                    ACCESS GRANTED
                  </h4>
                  <p
                    style={{
                      margin: '8px 0 16px',
                      fontSize: '14px',
                      color: 'var(--nahom-success)',
                    }}
                  >
                    Pass verified for <strong>{matchedPass.visitorName}</strong>. Valid until{' '}
                    {matchedPass.validity}.
                  </p>
                  <button
                    onClick={handleCheckInScanned}
                    className="btn btn-success"
                    style={{ fontWeight: '700', padding: '10px 16px', borderRadius: '8px' }}
                  >
                    Confirm Gate Check-In
                  </button>
                </div>
              ) : (
                <div>
                  <Glyph
                    className="fa-solid fa-circle-xmark"
                    style={{ fontSize: '30px', color: 'var(--nahom-error)', marginBottom: '12px' }}
                  />
                  <h4
                    style={{
                      margin: 0,
                      color: 'var(--nahom-error)',
                      fontSize: '18px',
                      fontWeight: 700,
                    }}
                  >
                    ACCESS DENIED
                  </h4>
                  <p style={{ margin: '8px 0 0', fontSize: '14px', color: 'var(--nahom-error)' }}>
                    {matchedPass
                      ? `Pass state is "${matchedPass.status}".`
                      : 'Invalid credentials. Pass code not registered.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Card 2: Fallback Search */}
        <div className="card">
          <h3 style={{ fontSize: '18px', marginBottom: '16px' }}>
            <Glyph
              className="fa-solid fa-magnifying-glass"
              style={{ color: 'var(--text-muted)', marginRight: '8px' }}
            />{' '}
            Fallback Search
          </h3>
          <input
            type="text"
            className="form-control"
            placeholder="Search by Plate, Name, ID Proof, or Phone..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            style={{ marginBottom: '16px' }}
          />

          {searchQuery && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {searchResults.length === 0 ? (
                <div
                  style={{
                    color: 'var(--text-muted)',
                    fontSize: '13px',
                    textAlign: 'center',
                    padding: '12px',
                  }}
                >
                  No pre-approved passes match "{searchQuery}".
                </div>
              ) : (
                searchResults.map((pass) => (
                  <div
                    key={pass.id}
                    style={{
                      border: '1px solid var(--border-light)',
                      borderRadius: '10px',
                      padding: '12px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div
                        style={{ fontWeight: '700', fontSize: '14px', color: 'var(--text-main)' }}
                      >
                        {pass.visitorName}
                      </div>
                      <div
                        style={{ fontSize: '11px', color: 'var(--text-light)', marginTop: '2px' }}
                      >
                        Pass ID: {pass.id} &bull; {pass.details}
                      </div>
                    </div>
                    <button
                      className={`btn ${['ACTIVE', 'Active', 'PENDING', 'Pending'].includes(pass.status) ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: '12px', padding: '6px 12px', borderRadius: '6px' }}
                      disabled={!['ACTIVE', 'Active', 'PENDING', 'Pending'].includes(pass.status)}
                      onClick={() => handleCheckInFallback(pass)}
                    >
                      {['ACTIVE', 'Active', 'PENDING', 'Pending'].includes(pass.status)
                        ? 'Check-In'
                        : 'Expired'}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Ad-hoc Walk-in */}
      <div style={{ flex: 1 }}>
        <div className="card" style={{ height: '100%' }}>
          <h3 style={{ fontSize: '18px', marginBottom: '14px' }}>
            <Glyph
              className="fa-solid fa-walkie-talkie"
              style={{ color: 'var(--success)', marginRight: '8px' }}
            />{' '}
            Ad-Hoc Walk-In
          </h3>

          <form onSubmit={handleWalkInSubmit}>
            <div className="form-group">
              <label className="form-label">Visitor Name</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. David Miller"
                value={walkinName}
                onChange={(e) => setWalkinName(e.target.value)}
                disabled={walkinStatus !== 'idle'}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. +971 52 990 1209"
                value={walkinPhone}
                onChange={(e) => setWalkinPhone(e.target.value)}
                disabled={walkinStatus !== 'idle'}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Vehicle License Plate (Optional)</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. DL-3C-AS-8812"
                value={walkinPlate}
                onChange={(e) => setWalkinPlate(e.target.value)}
                disabled={walkinStatus !== 'idle'}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Destination Villa</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Villa 102"
                value={walkinVilla}
                onChange={(e) => setWalkinVilla(e.target.value)}
                disabled={walkinStatus !== 'idle'}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Purpose of Visit</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Gas cylinder replacement"
                value={walkinPurpose}
                onChange={(e) => setWalkinPurpose(e.target.value)}
                disabled={walkinStatus !== 'idle'}
              />
            </div>

            {walkinStatus === 'idle' && (
              <button
                type="submit"
                className="btn btn-success w-100"
                style={{ marginTop: '14px', fontWeight: '700' }}
              >
                Request Resident Approval
              </button>
            )}

            {walkinStatus === 'sending' && (
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--nahom-warning-light)',
                  border: '1px solid var(--nahom-warning-line)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                }}
              >
                <div className="spinner-border text-warning spinner-border-sm" role="status"></div>
                <span
                  style={{ fontSize: '13px', fontWeight: '700', color: 'var(--nahom-warning)' }}
                >
                  Waiting for Resident Approval...
                </span>
              </div>
            )}

            {walkinStatus === 'approved' && (
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--nahom-success-light)',
                  border: '1px solid var(--nahom-success-line)',
                  textAlign: 'center',
                  color: 'var(--nahom-success)',
                  fontWeight: '700',
                  fontSize: '14px',
                }}
              >
                <Glyph className="fa-solid fa-circle-check" style={{ marginRight: '8px' }} />{' '}
                APPROVED BY RESIDENT
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}

export default GateConsoleView
