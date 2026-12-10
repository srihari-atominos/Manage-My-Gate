/**
 * VillaHero — lazy, capability-aware wrapper for the 3D villa scene.
 * Falls back silently to the CSS backdrop when WebGL is missing, the
 * user prefers reduced data, or the device is very small.
 */
import React, { Suspense, useEffect, useState } from 'react'

const VillaScene = React.lazy(() => import('./VillaScene'))

const hasWebGL = () => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

class SceneBoundary extends React.Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

const VillaHero = () => {
  const [ready, setReady] = useState(false)
  const [lite, setLite] = useState(false)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    if (window.innerWidth < 992 || !hasWebGL()) return
    // defer until the form is interactive so 3D never blocks first paint
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 300))
    const cancel = window.cancelIdleCallback || clearTimeout
    const id = idle(() => {
      setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      setLite((navigator.hardwareConcurrency || 4) <= 4 || window.innerWidth < 1200)
      setReady(true)
    })
    return () => cancel(id)
  }, [])

  if (!ready) return null
  return (
    <SceneBoundary>
      <Suspense fallback={null}>
        <div className="nahom-hero-3d" aria-hidden="true">
          <VillaScene lite={lite} reducedMotion={reduced} />
        </div>
      </Suspense>
    </SceneBoundary>
  )
}

export default VillaHero
