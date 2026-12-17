import PropTypes from 'prop-types'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, X } from 'lucide-react'

/** Animated on/off control. The knob stretches while it travels and its mark changes. */
const Switch = ({ checked, onChange, label, disabled = false, busy = false }) => {
  const reduce = useReducedMotion()
  const Mark = checked ? Check : X

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      className={`switch${checked ? ' is-on' : ''}${busy ? ' is-busy' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="switch__light" aria-hidden="true" />
      <motion.span
        className="switch__knob"
        initial={false}
        animate={{ x: checked ? 24 : 0, scaleX: reduce ? 1 : [1, 1.28, 1] }}
        transition={
          reduce
            ? { duration: 0 }
            : {
                x: { type: 'spring', stiffness: 520, damping: 32 },
                scaleX: { duration: 0.3, ease: 'easeOut' },
              }
        }
      >
        <motion.span
          key={checked ? 'on' : 'off'}
          className="switch__mark"
          initial={reduce ? false : { scale: 0, rotate: -90 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          <Mark size={12} strokeWidth={2.75} aria-hidden="true" />
        </motion.span>
      </motion.span>
    </button>
  )
}

Switch.propTypes = {
  checked: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
  label: PropTypes.string.isRequired,
  disabled: PropTypes.bool,
  busy: PropTypes.bool,
}

export default Switch
