import PropTypes from 'prop-types'
import renderIcon from './renderIcon'

/** A row of figures on one glass band, used where separate stat cards would repeat. */
const StatBand = ({ items }) => (
  <dl className="stat-band">
    {items.map(({ key, icon, label, value, note, tone }) => (
      <div
        key={key || label}
        className={`stat-band__item${tone ? ` stat-band__item--${tone}` : ''}`}
      >
        <span className="stat-band__icon" aria-hidden="true">
          {renderIcon(icon, 18)}
        </span>
        <dt>{label}</dt>
        <dd>{value}</dd>
        {note && <span className="stat-band__note">{note}</span>}
      </div>
    ))}
  </dl>
)

StatBand.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string,
      icon: PropTypes.oneOfType([PropTypes.node, PropTypes.elementType]).isRequired,
      label: PropTypes.string.isRequired,
      value: PropTypes.node.isRequired,
      note: PropTypes.node,
      tone: PropTypes.oneOf(['success', 'warning', 'danger']),
    }),
  ).isRequired,
}

export default StatBand
