import React from 'react'
import PropTypes from 'prop-types'
import { motion } from 'framer-motion'

const badgeVariants = {
  primary: 'nahom-badge--primary',
  success: 'nahom-badge--success',
  warning: 'nahom-badge--warning',
  error: 'nahom-badge--error',
  info: 'nahom-badge--info',
}

const Badge = ({ variant = 'primary', children, className = '', animated = true }) => {
  const content = (
    <span className={`nahom-badge ${badgeVariants[variant] || badgeVariants.primary} ${className}`}>
      {children}
    </span>
  )

  if (animated) {
    return (
      <motion.span
        className="d-inline-flex"
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2 }}
      >
        {content}
      </motion.span>
    )
  }

  return content
}

Badge.propTypes = {
  variant: PropTypes.oneOf(['primary', 'success', 'warning', 'error', 'info']),
  children: PropTypes.node,
  className: PropTypes.string,
  animated: PropTypes.bool,
}

export default Badge
