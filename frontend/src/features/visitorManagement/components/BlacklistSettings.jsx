import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import BlacklistAPI from '../services/blacklistApi.js'
import { getImageUrl } from '../../../utils/imageUrl.js'
import Glyph from '../../../components/common/Glyph'

const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export const BlacklistSettings = ({ blacklist, setBlacklist }) => {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [plate, setPlate] = useState('')
  const [reason, setReason] = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [saving, setSaving] = useState(false)

  // Release the preview's object URL when it is replaced or the form goes away.
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview)
    }
  }, [photoPreview])

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      toast.error('Photo must be a JPEG, PNG or WebP image.')
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error('Photo must be 5 MB or smaller.')
      return
    }
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const clearPhoto = () => {
    setPhotoFile(null)
    setPhotoPreview('')
  }

  const handleAddBlacklist = async (e) => {
    e.preventDefault()
    if (saving) return

    if (!name.trim()) {
      toast.error('Target name is required to create a blacklist entry.')
      return
    }
    if (!reason.trim()) {
      toast.error('Detailed reason is required to ban a profile.')
      return
    }

    setSaving(true)
    let photoUrl
    try {
      if (photoFile) photoUrl = await BlacklistAPI.uploadPhoto(photoFile)
    } catch (err) {
      setSaving(false)
      toast.error(err?.message || 'Photo upload failed. The profile was not blocked.')
      return
    }

    const newRecord = {
      id: `B-${Math.floor(100 + Math.random() * 900)}`,
      name,
      phone: phone.trim() || '—',
      plate: plate.trim() || '—',
      reason,
      photoUrl,
      dateAdded: new Date().toLocaleDateString(),
    }

    setBlacklist((prev) => [newRecord, ...prev])
    toast.success('Banned profile registered successfully!')

    // Reset Form
    setName('')
    setPhone('')
    setPlate('')
    setReason('')
    clearPhoto()
    setSaving(false)
  }

  const handleRemoveBlacklist = (id) => {
    setBlacklist(blacklist.filter((item) => (item.id || item._id) !== id))
  }

  return (
    <div className="dashboard-grid">
      {/* Left panel: Block Profile Form */}
      <div>
        <div className="card blacklist-card">
          <h3 className="d-flex align-items-center mb-3" style={{ fontSize: '18px' }}>
            <Glyph className="fa-solid fa-user-slash card-title-icon-muted text-danger" /> Add
            Banned Profile
          </h3>

          <form onSubmit={handleAddBlacklist}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Robert Vance"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number (Optional)</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. +971 50 123 4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Vehicle Plate (Optional)</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. DXB-88190"
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Detailed Reason for Ban</label>
              <textarea
                className="form-control blacklist-reason-input"
                rows="3"
                placeholder="Describe why this visitor or vehicle is blacklisted..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Photo (Optional)</label>
              <div className="d-flex align-items-center gap-3">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Selected person"
                    style={{
                      width: '72px',
                      height: '72px',
                      borderRadius: '12px',
                      objectFit: 'cover',
                      border: '2px solid var(--nahom-error)',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '72px',
                      height: '72px',
                      borderRadius: '12px',
                      background: 'rgba(0,0,0,0.05)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Glyph className="fa-solid fa-user text-muted" />
                  </div>
                )}
                <div className="d-flex flex-column gap-2">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="form-control form-control-sm"
                    onChange={handlePhotoChange}
                    disabled={saving}
                  />
                  {photoFile && (
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={clearPhoto}
                      disabled={saving}
                    >
                      Remove photo
                    </button>
                  )}
                </div>
              </div>
              <small className="text-muted">
                A clear face photo helps guards recognise the person at the gate (JPEG, PNG or WebP,
                up to 5 MB).
              </small>
            </div>

            <button type="submit" className="btn btn-danger w-100 mt-3 fw-bold" disabled={saving}>
              {saving ? 'Saving…' : 'Confirm & Block Profile'}
            </button>
          </form>
        </div>
      </div>

      {/* Right panel: Active database log */}
      <div>
        <div className="card">
          <h3 className="d-flex align-items-center mb-3" style={{ fontSize: '18px' }}>
            <Glyph className="fa-solid fa-database card-title-icon-muted" /> Active Blacklist
            Database ({blacklist.length})
          </h3>

          {blacklist.length === 0 ? (
            <div className="empty-state-container">
              <Glyph className="fa-solid fa-circle-check empty-state-icon" />
              <span className="empty-state-text-main">Blacklist is empty</span>
              <span className="empty-state-text-sub">
                No profiles or vehicles are currently banned.
              </span>
            </div>
          ) : (
            <div className="pending-items-list">
              {blacklist.map((record) => {
                const recordId = record.id || record._id
                const recordDate =
                  record.dateAdded ||
                  (record.createdAt ? new Date(record.createdAt).toLocaleDateString() : '—')

                return (
                  <div key={recordId} className="blacklist-item-card">
                    {record.photoUrl && (
                      <a
                        href={getImageUrl(record.photoUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="View photo"
                      >
                        <img
                          src={getImageUrl(record.photoUrl)}
                          alt={record.name}
                          style={{
                            width: '56px',
                            height: '56px',
                            borderRadius: '10px',
                            objectFit: 'cover',
                            marginRight: '12px',
                            border: '2px solid var(--nahom-error)',
                          }}
                        />
                      </a>
                    )}
                    <div style={{ flex: 1 }}>
                      <div className="item-header-row">
                        <h4 className="blacklist-item-name">{record.name}</h4>
                        <span className="blacklist-item-badge">{recordId}</span>
                      </div>
                      <div className="blacklist-item-reason">
                        <strong>Reason:</strong> {record.reason}
                      </div>
                      <div className="blacklist-item-meta">
                        <Glyph className="fa-solid fa-car-side me-1" /> Plate: {record.plate || '—'}{' '}
                        &bull; <Glyph className="fa-solid fa-phone ms-2 me-1" /> Phone:{' '}
                        {record.phone || '—'} &bull;{' '}
                        <Glyph className="fa-solid fa-calendar-days ms-2 me-1" /> Banned on:{' '}
                        {recordDate}
                      </div>
                    </div>

                    <button
                      className="btn btn-secondary btn-unban"
                      onClick={() => handleRemoveBlacklist(recordId)}
                      title="Remove rule / Unban"
                    >
                      <Glyph className="fa-solid fa-trash-can me-1" /> Unban
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default BlacklistSettings
