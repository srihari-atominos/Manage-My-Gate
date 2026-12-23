import React, { useState, useRef, useEffect } from 'react'
import PropTypes from 'prop-types'
import { motion, AnimatePresence } from 'framer-motion'

const Dropdown = ({ trigger, items, align = 'left', className = '' }) => {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div
      className={`nahom-dropdown ${className}`}
      ref={dropdownRef}
      style={{ position: 'relative', display: 'inline-block' }}
    >
      {/* Trigger Button */}
      <motion.div
        className="nahom-dropdown__trigger"
        onClick={() => setIsOpen(!isOpen)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {trigger}
      </motion.div>

      {/* Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="nahom-dropdown__menu"
            style={{
              [align === 'right' ? 'right' : 'left']: 0,
            }}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.15 }}
          >
            {items.map((item, index) => {
              if (item.divider) {
                return (
                  <div key={index} className="nahom-dropdown__item nahom-dropdown__item--divider" />
                )
              }

              return (
                <motion.button
                  key={index}
                  className="nahom-dropdown__item"
                  onClick={() => {
                    item.onClick?.()
                    setIsOpen(false)
                  }}
                  whileHover={{ backgroundColor: 'var(--nahom-primary-light)' }}
                  whileTap={{ scale: 0.98 }}
                >
                  {item.icon && <span style={{ marginRight: '8px' }}>{item.icon}</span>}
                  <span>{item.label}</span>
                </motion.button>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

Dropdown.propTypes = {
  trigger: PropTypes.node.isRequired,
  items: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string,
      onClick: PropTypes.func,
      icon: PropTypes.node,
      divider: PropTypes.bool,
    }),
  ).isRequired,
  align: PropTypes.oneOf(['left', 'right']),
  className: PropTypes.string,
}

export default Dropdown
