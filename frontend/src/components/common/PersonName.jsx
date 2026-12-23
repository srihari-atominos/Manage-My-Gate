import PropTypes from 'prop-types'

/** A name with its initial in a small round badge, for table rows. */
const PersonName = ({ name, children }) => (
  <span className="person-name">
    <span className="person-name__badge" aria-hidden="true">
      {(name || '?').charAt(0).toUpperCase()}
    </span>
    <span className="person-name__text">{children || name}</span>
  </span>
)

PersonName.propTypes = {
  name: PropTypes.string,
  children: PropTypes.node,
}

export default PersonName
