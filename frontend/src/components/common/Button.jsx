import React from 'react'
import PropTypes from 'prop-types'

const sizeClasses = {
  small: 'nahom-button--sm',
  default: '',
  large: 'nahom-button--lg',
}

const variantClasses = {
  primary: 'nahom-button--primary',
  secondary: 'nahom-button--secondary',
  success: 'nahom-button--success',
  danger: 'nahom-button--danger',
  outline: 'nahom-button--outline',
  ghost: 'nahom-button--ghost',
}

const Button = ({
  variant = 'primary',
  size = 'default',
  children,
  className = '',
  loading = false,
  disabled = false,
  type = 'button',
  icon,
  ...props
}) => {
  const sizeClass = sizeClasses[size] || ''
  const variantClass = variantClasses[variant] || variantClasses.primary

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={['nahom-button', sizeClass, variantClass, className].filter(Boolean).join(' ')}
      {...props}
    >
      {loading && (
        <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
      )}
      {!loading && icon}
      {children && <span>{children}</span>}
    </button>
  )
}

Button.propTypes = {
  variant: PropTypes.oneOf(['primary', 'secondary', 'success', 'danger', 'outline', 'ghost']),
  size: PropTypes.oneOf(['small', 'default', 'large']),
  children: PropTypes.node,
  className: PropTypes.string,
  loading: PropTypes.bool,
  disabled: PropTypes.bool,
  type: PropTypes.string,
  icon: PropTypes.node,
}

export default Button
