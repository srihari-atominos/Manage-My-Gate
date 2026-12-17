import React from 'react'
import PropTypes from 'prop-types'
import estatePhoto from '../../assets/images/estate-banner.webp'
import './_platformHeroBanner.scss'

/**
 * Shared navy page banner: eyebrow, two-tone title, chips and actions.
 * `photo` adds the estate picture on the right (dashboards); `children` are extra actions.
 */
export const PlatformHeroBanner = ({
  eyebrow,
  titlePrefix,
  titleHighlight,
  subtitle,
  actionLabel,
  onAction,
  actionIcon = null,
  secondaryActionLabel,
  onSecondaryAction,
  meta = null,
  photo = false,
  children,
}) => {
  const hasActions = (actionLabel && onAction) || (secondaryActionLabel && onSecondaryAction)

  return (
    <section
      className={`platform-hero${photo ? ' platform-hero--photo' : ''}`}
      aria-label={`${titlePrefix || ''} ${titleHighlight || ''}`.trim()}
    >
      {photo && (
        <img className="platform-hero__photo" src={estatePhoto} alt="" aria-hidden="true" />
      )}

      <div className="platform-hero__content">
        <div className="platform-hero__text">
          {eyebrow && <div className="platform-hero__eyebrow">{eyebrow}</div>}
          <h1 className="platform-hero__title">
            {titlePrefix}{' '}
            {titleHighlight && <span className="platform-hero__highlight">{titleHighlight}</span>}
          </h1>
          {subtitle && <p className="platform-hero__subtitle">{subtitle}</p>}
          {meta && <div className="platform-hero__meta">{meta}</div>}
        </div>

        {(hasActions || children) && (
          <div className="platform-hero__actions">
            {children}
            {secondaryActionLabel && onSecondaryAction && (
              <button
                type="button"
                className="platform-hero__btn platform-hero__btn--ghost"
                onClick={onSecondaryAction}
              >
                {secondaryActionLabel}
              </button>
            )}
            {actionLabel && onAction && (
              <button
                type="button"
                className="platform-hero__btn platform-hero__btn--primary"
                onClick={onAction}
              >
                {actionIcon}
                {actionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

PlatformHeroBanner.propTypes = {
  eyebrow: PropTypes.node,
  titlePrefix: PropTypes.string,
  titleHighlight: PropTypes.string,
  subtitle: PropTypes.node,
  actionLabel: PropTypes.node,
  onAction: PropTypes.func,
  actionIcon: PropTypes.node,
  secondaryActionLabel: PropTypes.node,
  onSecondaryAction: PropTypes.func,
  meta: PropTypes.node,
  photo: PropTypes.bool,
  children: PropTypes.node,
}

export default PlatformHeroBanner
