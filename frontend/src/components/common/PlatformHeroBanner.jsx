import React from 'react'
import './_platformHeroBanner.scss'

/**
 * Shared page header for Platform Admin screens (dashboard, audit logs,
 * issue reports, workspace settings). Deep navy panel with the brand accent,
 * an optional eyebrow, a two-tone title and optional actions / meta content.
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
}) => {
  const hasActions = (actionLabel && onAction) || (secondaryActionLabel && onSecondaryAction)

  return (
    <section
      className="platform-hero"
      aria-label={`${titlePrefix || ''} ${titleHighlight || ''}`.trim()}
    >
      <div className="platform-hero__glow" aria-hidden="true" />
      <div className="platform-hero__grid" aria-hidden="true" />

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

        {hasActions && (
          <div className="platform-hero__actions">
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

export default PlatformHeroBanner
