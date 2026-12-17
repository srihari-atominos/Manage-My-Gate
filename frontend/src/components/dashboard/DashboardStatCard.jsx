import React from 'react'
import PropTypes from 'prop-types'
import CountUp from '../common/CountUp'

const DashboardStatCard = ({ label, value, helper, loading, icon }) => (
  <div className="dash-stat">
    <div className="dash-stat__top">
      <span className="dash-stat__label">{label}</span>
      {icon && (
        <span className="dash-stat__icon" aria-hidden="true">
          {icon}
        </span>
      )}
    </div>
    <div className="dash-stat__value">
      {loading ? <span className="nahom-skeleton dash-stat__wait" /> : <CountUp value={value} />}
    </div>
    <div className="dash-stat__note">{loading ? '\u00a0' : helper}</div>
  </div>
)

DashboardStatCard.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.number.isRequired,
  helper: PropTypes.string.isRequired,
  loading: PropTypes.bool.isRequired,
  icon: PropTypes.node,
}

export default DashboardStatCard
