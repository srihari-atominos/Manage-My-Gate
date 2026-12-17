import React from 'react'
import Glyph from '../../../../components/common/Glyph'

const AmenityCardHorizontal = ({
  image,
  title,
  category,
  description,
  location,
  capacity,
  operatingHours,
  rate,
  status,
  onEdit,
  onDeactivate,
  onClick,
  onToggleFavorite,
  isFavorite,
}) => {
  const statusColor =
    status?.toLowerCase() === 'active' || status?.toLowerCase() === 'available'
      ? { bg: 'var(--nahom-success-light)', color: 'var(--nahom-success)' }
      : status?.toLowerCase() === 'maintenance' || status?.toLowerCase() === 'under maintenance'
        ? { bg: 'var(--nahom-warning-light)', color: 'var(--nahom-warning)' }
        : { bg: 'var(--nahom-surface-muted)', color: 'var(--nahom-text-muted)' }

  return (
    <div
      className={`amenity-discover-card ${onClick ? 'clickable' : ''}`}
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      {/* ── Image Panel ── */}
      <div className="amenity-discover-card__image">
        <img
          src={
            image && image !== 'https://via.placeholder.com/400x200'
              ? image
              : `https://source.unsplash.com/400x300/?${encodeURIComponent(title || 'amenity')},facility`
          }
          alt={title}
          onError={(e) => {
            e.target.src = `https://source.unsplash.com/400x300/?facility,building`
          }}
        />
        {/* Status badge on image */}
        <span
          className="amenity-discover-card__status-badge"
          style={{ background: statusColor.bg, color: statusColor.color }}
        >
          <span className="status-dot" style={{ background: statusColor.color }}></span>
          {status || 'Active'}
        </span>
        {/* Favorite button */}
        {onToggleFavorite && (
          <button
            className="amenity-discover-card__fav-btn"
            onClick={(e) => {
              e.stopPropagation()
              onToggleFavorite()
            }}
          >
            <Glyph
              className={`fa-bookmark ${isFavorite ? 'fa-solid' : 'fa-regular'}`}
              style={{ color: isFavorite ? 'var(--nahom-primary)' : 'var(--nahom-text-muted)' }}
            />
          </button>
        )}
      </div>

      {/* ── Content Panel ── */}
      <div className="amenity-discover-card__body">
        {/* Title row */}
        <div className="amenity-discover-card__title-row">
          <div>
            {category && (
              <span className="amenity-discover-card__category">
                <Glyph className="fa-solid fa-layer-group" /> {category}
              </span>
            )}
            <h3 className="amenity-discover-card__title">{title}</h3>
          </div>
          <div className="amenity-discover-card__rate">
            <span className="rate-amount">₹{rate}</span>
            <span className="rate-per">/hr</span>
          </div>
        </div>

        {/* Description */}
        {description && <p className="amenity-discover-card__desc">{description}</p>}

        {/* Meta chips */}
        <div className="amenity-discover-card__meta">
          {location && (
            <span className="meta-chip">
              <Glyph className="fa-solid fa-location-dot" /> {location}
            </span>
          )}
          {capacity !== undefined && (
            <span className="meta-chip">
              <Glyph className="fa-solid fa-users" /> {capacity} people
            </span>
          )}
          {operatingHours && (
            <span className="meta-chip">
              <Glyph className="fa-regular fa-clock" /> {operatingHours}
            </span>
          )}
        </div>

        {/* Footer actions */}
        <div className="amenity-discover-card__footer">
          {onClick &&
          status?.toLowerCase() !== 'maintenance' &&
          status?.toLowerCase() !== 'under maintenance' ? (
            <button
              className="amenity-discover-card__book-btn"
              onClick={(e) => {
                e.stopPropagation()
                onClick()
              }}
            >
              <Glyph className="fa-solid fa-calendar-plus" /> Book Now
            </button>
          ) : onClick &&
            (status?.toLowerCase() === 'maintenance' ||
              status?.toLowerCase() === 'under maintenance') ? (
            <span className="amenity-discover-card__unavailable">
              <Glyph className="fa-solid fa-wrench me-1" /> Under Maintenance
            </span>
          ) : null}

          {(onEdit || onDeactivate) && (
            <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto' }}>
              {onEdit && (
                <button
                  className="amenity-discover-card__action-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    onEdit()
                  }}
                >
                  <Glyph className="fa-solid fa-pen-to-square" /> Edit
                </button>
              )}
              {onDeactivate && (
                <button
                  className="amenity-discover-card__action-btn danger"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDeactivate()
                  }}
                >
                  <Glyph className="fa-solid fa-ban" /> Deactivate
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default AmenityCardHorizontal
