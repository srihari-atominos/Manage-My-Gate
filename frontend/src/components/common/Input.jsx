import React from 'react'
import PropTypes from 'prop-types'
import renderIcon from './renderIcon'

const Input = React.forwardRef(
  (
    {
      label,
      type = 'text',
      placeholder,
      error,
      hint,
      icon,
      disabled = false,
      value,
      onChange,
      onFocus,
      onBlur,
      className = '',
      ...props
    },
    ref,
  ) => {
    return (
      <div className={`nahom-input ${className}`}>
        {label && (
          <label className="nahom-input__label">
            {label}
            {props.required && <span style={{ color: 'var(--nahom-error)' }}>*</span>}
          </label>
        )}

        <div className={`nahom-input__field${error ? ' nahom-input__field--error' : ''}`}>
          {renderIcon(icon)}

          {type === 'textarea' ? (
            <textarea
              ref={ref}
              value={value}
              onChange={onChange}
              onFocus={onFocus}
              onBlur={onBlur}
              placeholder={placeholder}
              disabled={disabled}
              {...props}
            />
          ) : (
            <input
              ref={ref}
              type={type}
              value={value}
              onChange={onChange}
              onFocus={onFocus}
              onBlur={onBlur}
              placeholder={placeholder}
              disabled={disabled}
              {...props}
            />
          )}
        </div>

        {error && <div className="nahom-input__error">{error}</div>}
        {hint && !error && <div className="nahom-input__hint">{hint}</div>}
      </div>
    )
  },
)

Input.displayName = 'Input'

Input.propTypes = {
  label: PropTypes.string,
  type: PropTypes.string,
  placeholder: PropTypes.string,
  error: PropTypes.string,
  hint: PropTypes.string,
  icon: PropTypes.oneOfType([PropTypes.node, PropTypes.elementType]),
  disabled: PropTypes.bool,
  value: PropTypes.any,
  onChange: PropTypes.func,
  onFocus: PropTypes.func,
  onBlur: PropTypes.func,
  className: PropTypes.string,
  required: PropTypes.bool,
}

export default Input
