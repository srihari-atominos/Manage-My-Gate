import React from 'react'
import PropTypes from 'prop-types'
import { motion, useReducedMotion } from 'framer-motion'

const variantClasses = {
  default: 'nahom-card',
  outlined: 'nahom-card nahom-card--outlined',
  elevated: 'nahom-card nahom-card--elevated',
  glass: 'nahom-card',
}

const Card = ({
  children,
  variant = 'default',
  className = '',
  hover = true,
  animated = true,
  ...props
}) => {
  const reduce = useReducedMotion()
  const variantClass = variantClasses[variant] || variantClasses.default
  const content = (
    <div className={`${variantClass}${hover ? ' card-hover' : ''} ${className}`} {...props}>
      {children}
    </div>
  )

  if (animated) {
    return (
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      >
        {content}
      </motion.div>
    )
  }

  return content
}

Card.propTypes = {
  children: PropTypes.node,
  variant: PropTypes.oneOf(['default', 'outlined', 'elevated', 'glass']),
  className: PropTypes.string,
  hover: PropTypes.bool,
  animated: PropTypes.bool,
}

export default Card
