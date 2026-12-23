import React, { useId, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import PropTypes from 'prop-types'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import LiquidMarker from './common/LiquidMarker'
import SimpleBar from 'simplebar-react'
import 'simplebar-react/dist/simplebar.min.css'

const EASE = [0.22, 1, 0.36, 1]
const titleOf = (item) => item.sidebarTitle || item.name

/** The item whose path is the longest match for the current page, so sub-pages keep their parent lit. */
const findActive = (items, pathname) => {
  let best = { to: null, length: 0 }
  const visit = (item) => {
    if (item.items) return item.items.forEach(visit)
    if (!item.to) return
    for (const path of item.match || [item.to]) {
      const hit = pathname === path || pathname.startsWith(`${path}/`)
      if (hit && path.length > best.length) best = { to: item.to, length: path.length }
    }
  }
  items.forEach(visit)
  return best.to
}

// Each row starts a little after the one above it.
const order = (index) => ({ '--i': index })

const NavRow = ({ item, active, index, onNavigate }) => (
  <li style={order(index)}>
    <NavLink
      to={item.to}
      end
      className={() => `nahom-nav__link${active ? ' is-active' : ''}`}
      aria-current={active ? 'page' : undefined}
      title={titleOf(item)}
      data-live={active || undefined}
      onClick={onNavigate}
    >
      <span className="nahom-nav__icon" aria-hidden="true">
        {item.icon}
      </span>
      <span className="nahom-nav__label">{titleOf(item)}</span>
    </NavLink>
  </li>
)

NavRow.propTypes = {
  item: PropTypes.object.isRequired,
  active: PropTypes.bool,
  index: PropTypes.number,
  onNavigate: PropTypes.func,
}

const NavGroup = ({ item, index, activeTo, collapsed, onExpand, onNavigate }) => {
  const reduce = useReducedMotion()
  const panelId = useId()
  const holdsActive = item.items.some((child) => child.to === activeTo)
  const [choice, setChoice] = useState(null) // null until the user opens or closes it
  const open = !collapsed && (choice ?? holdsActive)
  // With its list closed, the group stands in for the page inside it.
  const live = holdsActive && !open

  const toggle = () => {
    setChoice(!open)
    if (collapsed) onExpand()
  }

  return (
    <li className={`nahom-nav__group${open ? ' is-open' : ''}`} style={order(index)}>
      <button
        type="button"
        className={`nahom-nav__link${live ? ' is-active' : ''}${holdsActive ? ' holds-active' : ''}`}
        data-live={live || undefined}
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        title={item.name}
      >
        <span className="nahom-nav__icon" aria-hidden="true">
          {item.icon}
        </span>
        <span className="nahom-nav__label">{item.name}</span>
        <ChevronDown size={15} className="nahom-nav__chevron" aria-hidden="true" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            id={panelId}
            className="nahom-nav__sub"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.34, ease: EASE }}
          >
            {item.items.map((child, childIndex) => (
              <NavRow
                key={child.to}
                index={childIndex}
                item={child}
                active={child.to === activeTo}
                onNavigate={onNavigate}
              />
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </li>
  )
}

NavGroup.propTypes = {
  item: PropTypes.object.isRequired,
  index: PropTypes.number,
  activeTo: PropTypes.string,
  collapsed: PropTypes.bool,
  onExpand: PropTypes.func,
  onNavigate: PropTypes.func,
}

const AppSidebarNavComponent = ({ items, collapsed = false, onExpand }) => {
  const { pathname } = useLocation()
  const dispatch = useDispatch()
  const activeTo = findActive(items, pathname)
  const onNavigate = () => {
    if (window.innerWidth < 992) dispatch({ type: 'set', sidebarShow: false })
  }

  return (
    <SimpleBar className="nahom-nav">
      <nav aria-label="Main">
        <LiquidMarker watch={`${activeTo}${collapsed}`} />
        <ul>
          {items.map((item, index) => {
            if (item.items) {
              return (
                <NavGroup
                  key={item.name}
                  index={index}
                  item={item}
                  activeTo={activeTo}
                  collapsed={collapsed}
                  onExpand={onExpand}
                  onNavigate={onNavigate}
                />
              )
            }
            if (!item.to) {
              return (
                <li key={item.name} className="nahom-nav__title" style={order(index)}>
                  <span>{titleOf(item)}</span>
                </li>
              )
            }
            return (
              <NavRow
                key={item.to}
                index={index}
                item={item}
                active={item.to === activeTo}
                onNavigate={onNavigate}
              />
            )
          })}
        </ul>
      </nav>
    </SimpleBar>
  )
}

AppSidebarNavComponent.propTypes = {
  items: PropTypes.arrayOf(PropTypes.any).isRequired,
  collapsed: PropTypes.bool,
  onExpand: PropTypes.func,
}

export const AppSidebarNav = React.memo(AppSidebarNavComponent)
