import React, { useEffect, useRef } from 'react'
import PropTypes from 'prop-types'
import { NavLink, useLocation } from 'react-router-dom'
import LiquidMarker from './LiquidMarker'
import renderIcon from './renderIcon'

/**
 * Compact tab strip used at the top of every module. Items with `to` are links; items with `id`
 * call `onSelect`. A drop of navy glass flows to the active tab.
 */
const FeatureTabs = ({ items, activeId, onSelect, label = 'Section', size, className = '' }) => {
  const { pathname } = useLocation()

  const keyOf = (item) => item.id ?? item.to
  // Longest match wins, so "/staff-attendance" does not also light up "/staff".
  const matched = items
    .filter(({ to }) => to && (pathname === to || pathname.startsWith(`${to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0]
  const activeKey = activeId ?? (matched && keyOf(matched))

  // On narrow screens the strip scrolls; keep the active tab in view.
  const stripRef = useRef(null)
  useEffect(() => {
    const strip = stripRef.current
    const tab = strip?.querySelector('.is-active')
    if (!tab) return
    strip.scrollLeft = tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2
  }, [activeKey, items.length])

  if (items.length === 0) return null

  return (
    <nav
      ref={stripRef}
      className={`feature-tabs${size === 'sm' ? ' feature-tabs--sm' : ''} ${className}`.trim()}
      aria-label={label}
    >
      <LiquidMarker watch={activeKey} memoryKey={items.map(keyOf).join('|')} />
      {items.map((item) => {
        const active = keyOf(item) === activeKey
        const className = `feature-tabs__item${active ? ' is-active' : ''}`
        const content = (
          <>
            {item.icon && <span className="feature-tabs__icon">{renderIcon(item.icon, 15)}</span>}
            <span className="feature-tabs__label">{item.name}</span>
          </>
        )
        return item.id ? (
          <button
            key={item.id}
            type="button"
            className={className}
            data-live={active || undefined}
            aria-current={active ? 'page' : undefined}
            disabled={item.disabled}
            onClick={() => onSelect?.(item.id)}
          >
            {content}
          </button>
        ) : (
          <NavLink
            key={item.to}
            to={item.to}
            className={() => className}
            data-live={active || undefined}
            aria-current={active ? 'page' : undefined}
          >
            {content}
          </NavLink>
        )
      })}
    </nav>
  )
}

FeatureTabs.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      to: PropTypes.string,
      name: PropTypes.string.isRequired,
      icon: PropTypes.oneOfType([PropTypes.node, PropTypes.elementType]),
      disabled: PropTypes.bool,
    }),
  ).isRequired,
  activeId: PropTypes.string,
  onSelect: PropTypes.func,
  label: PropTypes.string,
  size: PropTypes.oneOf(['sm']),
  className: PropTypes.string,
}

export default FeatureTabs
