import { createElement, isValidElement } from 'react'

/** Accepts an icon as an element (<Search />) or as a component (Search). */
const renderIcon = (icon, size = 16) => {
  if (!icon) return null
  return isValidElement(icon) ? icon : createElement(icon, { size, 'aria-hidden': true })
}

export default renderIcon
