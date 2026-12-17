import React, { useEffect, useLayoutEffect, useRef } from 'react'
import PropTypes from 'prop-types'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'

// The side facing the new item runs ahead and the other side catches up, so the drop of glass
// stretches as it moves and settles back into shape.
const LEAD = { type: 'spring', stiffness: 560, damping: 42 }
const TRAIL = { type: 'spring', stiffness: 270, damping: 31 }

// Module pages mount their own tab bar. Remembering the last position lets the marker carry on
// from the previous page instead of starting again.
const lastSeen = new Map()

const measure = (track) => {
  const target = track.querySelector('[data-live]')
  if (!target) return null
  let left = 0
  let top = 0
  for (let node = target; node && node !== track; node = node.offsetParent) {
    left += node.offsetLeft
    top += node.offsetTop
  }
  return { left, top, right: left + target.offsetWidth, bottom: top + target.offsetHeight }
}

/**
 * Glass marker that flows to the child marked `data-live`. Put it first inside a positioned track.
 * `watch` changes whenever the active item does; `memoryKey` links bars that replace each other.
 */
const LiquidMarker = ({ watch, memoryKey, className = '' }) => {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const left = useMotionValue(0)
  const top = useMotionValue(0)
  const right = useMotionValue(0)
  const bottom = useMotionValue(0)
  const width = useTransform(() => Math.max(0, right.get() - left.get()))
  const height = useTransform(() => Math.max(0, bottom.get() - top.get()))
  const goal = useRef(null)

  const place = (next, smooth) => {
    const from = goal.current
    const edges = { left, top, right, bottom }
    goal.current = next
    if (memoryKey && next) lastSeen.set(memoryKey, { ...next, at: performance.now() })
    if (ref.current) ref.current.style.opacity = next ? 1 : 0
    if (!next) return
    if (!smooth || !from || reduce) {
      // jump, not set: a set would hand its speed to the next animation
      Object.entries(edges).forEach(([key, value]) => value.jump(next[key]))
      return
    }
    const forward = next.left > from.left
    const down = next.top > from.top
    animate(left, next.left, forward ? TRAIL : LEAD)
    animate(right, next.right, forward ? LEAD : TRAIL)
    animate(top, next.top, down ? TRAIL : LEAD)
    animate(bottom, next.bottom, down ? LEAD : TRAIL)
  }

  useLayoutEffect(() => {
    const track = ref.current?.parentElement
    if (!track) return
    const next = measure(track)
    if (!goal.current && memoryKey && next) {
      const seen = lastSeen.get(memoryKey)
      if (seen && performance.now() - seen.at < 4000) place(seen, false)
    }
    place(next, true)
  }, [watch]) // eslint-disable-line react-hooks/exhaustive-deps

  // Follow size changes: fonts loading, groups opening, the sidebar folding.
  useEffect(() => {
    const track = ref.current?.parentElement
    if (!track) return undefined
    const observer = new ResizeObserver(() => {
      const next = measure(track)
      const now = goal.current
      const same = next && now && Object.keys(next).every((key) => next[key] === now[key])
      if (!same) place(next, left.isAnimating() || top.isAnimating())
    })
    observer.observe(track)
    return () => observer.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the memory fresh while this bar is on screen, so only a direct page change uses it.
  useEffect(
    () => () => {
      if (memoryKey && goal.current)
        lastSeen.set(memoryKey, { ...goal.current, at: performance.now() })
    },
    [memoryKey],
  )

  return (
    <motion.span
      ref={ref}
      className={`liquid-marker ${className}`.trim()}
      style={{ x: left, y: top, width, height }}
      aria-hidden="true"
    />
  )
}

LiquidMarker.propTypes = {
  watch: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  memoryKey: PropTypes.string,
  className: PropTypes.string,
}

export default LiquidMarker
