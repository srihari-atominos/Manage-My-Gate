import React from 'react'
import PropTypes from 'prop-types'

/** White panel with an icon, a title and an optional control on the right. */
const DashboardPanel = ({ icon, title, aside, children, className = '' }) => (
  <section className={`dash-panel ${className}`.trim()}>
    <header className="dash-panel__head">
      {icon && (
        <span className="dash-panel__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <h2>{title}</h2>
      {aside && <div className="dash-panel__aside">{aside}</div>}
    </header>
    {children}
  </section>
)

DashboardPanel.propTypes = {
  icon: PropTypes.node,
  title: PropTypes.node.isRequired,
  aside: PropTypes.node,
  children: PropTypes.node,
  className: PropTypes.string,
}

export default DashboardPanel
