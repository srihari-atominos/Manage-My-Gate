import PropTypes from 'prop-types'

const TICKS = 37
const SWEEP = 270

const toneOf = (percent) => {
  if (percent >= 90) return 'var(--nahom-error)'
  if (percent >= 70) return 'var(--nahom-warning)'
  return 'var(--nahom-success)'
}

/** Watch-face gauge: a ring of fine ticks that light up with the reading. */
const TickGauge = ({ percent, label, alert = false }) => {
  const value = Math.max(0, Math.min(100, Number(percent) || 0))
  const lit = Math.round((value / 100) * (TICKS - 1))

  return (
    <div
      className="tick-gauge"
      style={{ '--tone': alert ? 'var(--nahom-warning)' : toneOf(value) }}
      role="img"
      aria-label={`${label}: ${value.toFixed(1)}%`}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {Array.from({ length: TICKS }, (_, i) => (
          <line
            key={i}
            x1="50"
            y1={i === lit && value > 0 ? 3 : 6}
            x2="50"
            y2="14"
            transform={`rotate(${(i / (TICKS - 1)) * SWEEP - SWEEP / 2} 50 50)`}
            className={value > 0 && i <= lit ? 'is-lit' : undefined}
            style={{ transitionDelay: `${i * 8}ms` }}
          />
        ))}
      </svg>
      <span className="tick-gauge__value">
        {value.toFixed(value % 1 ? 1 : 0)}
        <small>%</small>
      </span>
    </div>
  )
}

TickGauge.propTypes = {
  percent: PropTypes.number,
  label: PropTypes.string.isRequired,
  alert: PropTypes.bool,
}

export default TickGauge
