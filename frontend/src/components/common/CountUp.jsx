import React, { useEffect, useRef } from 'react'
import PropTypes from 'prop-types'
import { animate, useReducedMotion } from 'framer-motion'

const format = new Intl.NumberFormat()

/** Counts up to a number. Writes to the DOM directly, so React does not re-render on each frame. */
const CountUp = ({ value, duration = 0.9 }) => {
  const ref = useRef(null)
  const from = useRef(0)
  const reduce = useReducedMotion()
  const target = Number(value) || 0

  useEffect(() => {
    const show = (n) => {
      if (ref.current) ref.current.textContent = format.format(Math.round(n))
    }
    if (reduce || from.current === target) {
      show(target)
      from.current = target
      return undefined
    }
    const controls = animate(from.current, target, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (n) => {
        from.current = n
        show(n)
      },
      onComplete: () => show(target),
    })
    return () => controls.stop()
  }, [target, duration, reduce])

  return <span ref={ref}>0</span>
}

CountUp.propTypes = {
  value: PropTypes.number,
  duration: PropTypes.number,
}

export default React.memo(CountUp)
