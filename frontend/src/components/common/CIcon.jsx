import PropTypes from 'prop-types'
import { fallbackIcon } from './coreIcons'

/**
 * Same props as CoreUI's CIcon, drawn with the app icon family.
 * Pass one of the cil* icons exported by ./coreIcons.
 */
const CIcon = ({ icon, size, className = '', customClassName, ...rest }) => {
  const Shape = icon || fallbackIcon
  const classes =
    customClassName || ['icon', size && `icon-${size}`, className].filter(Boolean).join(' ')

  return <Shape strokeWidth={1.75} aria-hidden="true" {...rest} className={`app-icon ${classes}`} />
}

CIcon.propTypes = {
  icon: PropTypes.elementType,
  size: PropTypes.string,
  className: PropTypes.string,
  customClassName: PropTypes.string,
}

export default CIcon
