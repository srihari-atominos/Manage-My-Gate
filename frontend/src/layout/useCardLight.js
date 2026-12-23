import { useEffect } from 'react'

/**
 * Moves the soft highlight on the card under the pointer. One listener for the whole page that only
 * writes two CSS variables, so React never re-renders.
 */
const useCardLight = () => {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
      return undefined
    }
    let frame = 0
    let lit = null
    const clear = () => {
      lit?.style.removeProperty('--light-x')
      lit?.style.removeProperty('--light-y')
      lit = null
    }
    const onMove = (event) => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const card = event.target.closest?.(
          '.body :is(.card, .nahom-card, .kpi-card, .dash-stat, .dash-action, .dash-ring, .dash-panel, .pad-kpi, .pad-tool, [class*="-card"])',
        )
        if (card !== lit) clear()
        if (!card) return
        lit = card
        const box = card.getBoundingClientRect()
        card.style.setProperty('--light-x', `${event.clientX - box.left}px`)
        card.style.setProperty('--light-y', `${event.clientY - box.top}px`)
      })
    }
    document.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      document.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
      clear()
    }
  }, [])
}

export default useCardLight
