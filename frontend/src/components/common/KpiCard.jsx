import React from 'react'
import PropTypes from 'prop-types'
import { TrendingDown, TrendingUp } from 'lucide-react'
import Card from './Card'
import renderIcon from './renderIcon'

const KpiCard = ({
  label,
  value,
  trend,
  trendDirection = 'neutral',
  icon,
  className = '',
  loading = false,
}) => (
  <Card className={`nahom-kpi ${className}`}>
    <div className="nahom-kpi__top">
      <span className="nahom-kpi__label">{label}</span>
      {icon && <span className="nahom-kpi__icon">{renderIcon(icon, 17)}</span>}
    </div>
    {loading ? (
      <div className="nahom-skeleton nahom-skeleton--text w-50" aria-hidden="true" />
    ) : (
      <div className="nahom-kpi__value">{value}</div>
    )}
    {trend && (
      <div className={`nahom-kpi__trend nahom-kpi__trend--${trendDirection}`}>
        {trendDirection === 'up' && <TrendingUp size={14} aria-hidden="true" />}
        {trendDirection === 'down' && <TrendingDown size={14} aria-hidden="true" />}
        {trend}
      </div>
    )}
  </Card>
)

KpiCard.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  trend: PropTypes.string,
  trendDirection: PropTypes.oneOf(['up', 'down', 'neutral']),
  icon: PropTypes.oneOfType([PropTypes.node, PropTypes.elementType]),
  className: PropTypes.string,
  loading: PropTypes.bool,
}

export default KpiCard
