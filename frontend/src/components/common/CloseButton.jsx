import PropTypes from 'prop-types'
import { X } from 'lucide-react'

/** The one close button used by every dialog, drawer and panel. */
const CloseButton = ({ onClick, label = 'Close', className = '', disabled = false }) => (
  <button
    type="button"
    className={`close-button ${className}`.trim()}
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={label}
  >
    <X size={16} strokeWidth={2} aria-hidden="true" />
  </button>
)

CloseButton.propTypes = {
  onClick: PropTypes.func,
  label: PropTypes.string,
  className: PropTypes.string,
  disabled: PropTypes.bool,
}

export default CloseButton
