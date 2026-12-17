import PropTypes from 'prop-types'
import { fallbackIcon, glyphs } from './coreIcons'

// Font Awesome words that describe style, size or motion instead of a shape.
const MODIFIERS = new Set(['solid', 'regular', 'brands', 'fw', 'spin', 'pulse'])
const SIZE = /^fa-(xs|sm|lg|xl|2x|3x)$/

/**
 * Draws an icon from a Font Awesome class string, using the app icon family.
 * Other classes (spacing, colour) and all other props are passed through.
 */
const Glyph = ({ className = '', ...rest }) => {
  const words = className.split(/\s+/).filter(Boolean)
  const names = words.filter((w) => w.startsWith('fa-')).map((w) => w.slice(3))
  const name = names.find((n) => glyphs[n]) || ''
  if (!name && !names.some((n) => !MODIFIERS.has(n))) return null

  const Shape = glyphs[name] || fallbackIcon
  const kept = words.filter((w) => !w.startsWith('fa') || SIZE.test(w))
  if (names.includes('spin') || names.includes('pulse')) kept.push('glyph--spin')
  // A solid star means "rated": it has to look filled next to an empty one.
  if (name === 'star' && names.includes('solid')) kept.push('glyph--filled')

  return (
    <Shape
      size="1em"
      strokeWidth={1.75}
      aria-hidden="true"
      {...rest}
      className={['glyph', ...kept].join(' ')}
    />
  )
}

Glyph.propTypes = {
  className: PropTypes.string,
}

export default Glyph
