import React from 'react'
import PropTypes from 'prop-types'
import { motion, useReducedMotion } from 'framer-motion'
import CountUp from '../../../components/common/CountUp'

const RADIUS = 34

/** Share of villas that are occupied, from the same figures as the stat cards. */
const OccupancyRing = ({ occupied, total, loading }) => {
  const reduce = useReducedMotion()
  const share = total > 0 ? Math.min(1, occupied / total) : 0

  return (
    <div className="dash-ring">
      <div className="dash-ring__dial">
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle className="dash-ring__track" cx="40" cy="40" r={RADIUS} />
          {!loading && share > 0 && (
            <motion.circle
              className="dash-ring__arc"
              cx="40"
              cy="40"
              r={RADIUS}
              initial={{ pathLength: reduce ? share : 0 }}
              animate={{ pathLength: share }}
              transition={{ duration: reduce ? 0 : 1.1, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </svg>
        <strong>
          <CountUp value={Math.round(share * 100)} />%
        </strong>
      </div>
      <div className="dash-ring__copy">
        <span className="dash-stat__label">Occupancy</span>
        {loading ? (
          <span className="nahom-skeleton dash-stat__wait" />
        ) : (
          <span className="dash-ring__text">
            {total ? `${occupied} of ${total} villas` : 'No villas added yet'}
          </span>
        )}
      </div>
    </div>
  )
}

OccupancyRing.propTypes = {
  occupied: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  loading: PropTypes.bool.isRequired,
}

export default OccupancyRing
