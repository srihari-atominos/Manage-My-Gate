import React from 'react'
import PropTypes from 'prop-types'

/**
 * The NAHOM app name, drawn the way the mobile app draws it: orange N, house-shaped H and M,
 * with A and O in the text colour. It scales with the font size of its parent.
 */
const BrandName = ({ className = '' }) => (
  <span className={`brand-name ${className}`.trim()} role="img" aria-label="NAHOM">
    <span aria-hidden="true" className="brand-name__accent">
      N
    </span>
    <span aria-hidden="true">A</span>
    <svg aria-hidden="true" className="brand-name__house" viewBox="1 1 30 34" fill="none">
      <path d="M3 13 16 3l13 10M6.5 13v20M25.5 13v20M6.5 25h19" />
      <g>
        <rect x="12" y="11" width="3.4" height="3.4" rx=".5" />
        <rect x="16.8" y="11" width="3.4" height="3.4" rx=".5" />
        <rect x="12" y="15.8" width="3.4" height="3.4" rx=".5" />
        <rect x="16.8" y="15.8" width="3.4" height="3.4" rx=".5" />
      </g>
    </svg>
    <span aria-hidden="true">O</span>
    <span aria-hidden="true" className="brand-name__accent">
      M
    </span>
  </span>
)

BrandName.propTypes = {
  className: PropTypes.string,
}

export default BrandName
