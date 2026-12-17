import React from 'react'
import PropTypes from 'prop-types'

/** Quiet loader (scss/_loader.scss). It appears after a short delay, so quick loads never flash. */
const AppLoader = ({ variant = 'page', label = 'Loading…', className = '' }) => (
  <div
    className={`app-loader app-loader--${variant} ${className}`.trim()}
    role="status"
    aria-live="polite"
  >
    <div className="app-loader__spinner" aria-hidden="true">
      <span className="app-loader__ring" />
    </div>
    {variant === 'inline' ? (
      <span className="visually-hidden">{label}</span>
    ) : (
      <span className="app-loader__label">{label}</span>
    )}
  </div>
)

AppLoader.propTypes = {
  variant: PropTypes.oneOf(['fullscreen', 'page', 'block', 'inline']),
  label: PropTypes.string,
  className: PropTypes.string,
}

export default React.memo(AppLoader)
