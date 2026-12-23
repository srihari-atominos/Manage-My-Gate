import { useEffect, useRef, useCallback } from 'react'

function retrigger(el, cls, ms) {
  if (!el) return
  el._fx = el._fx || {}
  clearTimeout(el._fx[cls])
  el.classList.remove(cls)
  el.getBoundingClientRect()
  el.classList.add(cls)
  if (ms) el._fx[cls] = setTimeout(() => el.classList.remove(cls), ms)
}

function centerOf(el) {
  if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

/**
 * useEstateEffects — orchestrates subtle gated-community ambient particles &
 * keystroke/click pulse rings over the hero photo, celebration sparks, and pointer
 * parallax (--px / --py on the root).
 */
export function useEstateEffects({ rootRef, bgCanvasRef, fxCanvasRef, cardRef, submitRef, theme }) {
  const calmRef = useRef(
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const themeRef = useRef(theme)

  useEffect(() => {
    themeRef.current = theme
  }, [theme])

  const bgSimRef = useRef({ pulses: [], beacons: [] })
  const fxSimRef = useRef({ parts: [], running: false, splash: null })
  const measureCtxRef = useRef(null)

  const pulse = useCallback((cx, cy, maxRadius = 105, intensity = 1) => {
    if (calmRef.current) return
    bgSimRef.current.pulses.push({
      x: cx,
      y: cy,
      r: 8,
      maxR: maxRadius,
      life: 1,
      intensity,
    })
    if (bgSimRef.current.pulses.length > 24) {
      bgSimRef.current.pulses.shift()
    }
  }, [])

  const splash = useCallback((x, y, n, kind) => {
    if (fxSimRef.current.splash) {
      fxSimRef.current.splash(x, y, n, kind)
    }
  }, [])

  const caretPoint = useCallback((input) => {
    if (!input) return null
    const r = input.getBoundingClientRect()
    if (!measureCtxRef.current) {
      measureCtxRef.current = document.createElement('canvas').getContext('2d')
    }
    const cs = getComputedStyle(input)
    measureCtxRef.current.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
    if (input.classList.contains('form-control')) {
      const text = input.value || ''
      const pl = parseFloat(cs.paddingLeft) || 52
      const pr = parseFloat(cs.paddingRight) || 14
      const w = Math.max(
        0,
        Math.min(measureCtxRef.current.measureText(text).width, r.width - pl - pr),
      )
      return { x: r.left + pl + w, y: r.top + r.height / 2 }
    }
    const pos = input.selectionStart == null ? input.value.length : input.selectionStart
    let text = input.value.slice(0, pos)
    if (input.type === 'password') text = '•'.repeat(text.length)
    const pl = parseFloat(cs.paddingLeft) || 12
    const pr = parseFloat(cs.paddingRight) || 12
    const w = Math.max(
      0,
      Math.min(measureCtxRef.current.measureText(text).width - input.scrollLeft, r.width - pl - pr),
    )
    return { x: r.left + pl + w, y: r.top + r.height / 2 }
  }, [])

  const triggerKeyPulse = useCallback(
    (inputEl) => {
      if (!inputEl) return
      const c = caretPoint(inputEl)
      if (!c) return
      const ctl = inputEl.closest('.gc-control')
      if (ctl && !calmRef.current) {
        const clip = ctl.querySelector('.gc-tank-clip') || ctl
        const r = ctl.getBoundingClientRect()
        const ring = document.createElement('span')
        ring.className = 'gc-ring'
        ring.style.left = `${c.x - r.left}px`
        clip.appendChild(ring)
        setTimeout(() => ring.remove(), 650)
      }
      pulse(c.x, c.y, 90, 0.85)
    },
    [caretPoint, pulse],
  )

  const triggerErrorFx = useCallback(() => {
    retrigger(cardRef.current, 'shake', 520)
  }, [cardRef])

  const triggerSuccessFx = useCallback(() => {
    const b = centerOf(submitRef.current)
    splash(b.x, b.y - 10, 60, 'splash')
    ;[0, 150, 300].forEach((t, n) => {
      setTimeout(() => pulse(b.x + (n - 1) * 110, b.y, 170, 1.2), t)
    })
  }, [pulse, splash, submitRef])

  useEffect(() => {
    const bg = bgCanvasRef.current
    const fx = fxCanvasRef.current
    const rootEl = rootRef.current
    if (!bg || !fx || !rootEl) return undefined

    const bctx = bg.getContext('2d')
    const ctx = fx.getContext('2d')
    const bgSim = bgSimRef.current
    const fxSim = fxSimRef.current

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const initBeacons = () => {
      const count = Math.min(24, Math.max(12, Math.floor((width * height) / 56000)))
      bgSim.beacons = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.6 + Math.random() * 2.4,
        vy: -(0.12 + Math.random() * 0.22),
        vx: (Math.random() - 0.5) * 0.14,
        phase: Math.random() * Math.PI * 2,
        warm: i % 3 !== 0,
      }))
    }

    const sizeCanvases = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      bg.width = width * dpr
      bg.height = height * dpr
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      fx.width = width * dpr
      fx.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (!bgSim.beacons.length) initBeacons()
    }

    const renderEstateOverlay = (now) => {
      const isDark = themeRef.current === 'dark'
      bctx.clearRect(0, 0, width, height)

      for (const b of bgSim.beacons) {
        // fireflies belong to the dusk photo
        if (!isDark) break
        if (!calmRef.current) {
          b.x += b.vx
          b.y += b.vy
          if (b.y < -12) {
            b.y = height + 12
            b.x = Math.random() * width
          }
          if (b.x < -12) b.x = width + 12
          if (b.x > width + 12) b.x = -12
        }
        const twinkle = 0.45 + 0.45 * Math.sin(now / 1100 + b.phase)
        const col = b.warm
          ? isDark
            ? `rgba(255, 170, 112, ${(0.42 * twinkle).toFixed(3)})`
            : `rgba(214, 107, 50, ${(0.3 * twinkle).toFixed(3)})`
          : isDark
            ? `rgba(255, 250, 246, ${(0.3 * twinkle).toFixed(3)})`
            : `rgba(37, 59, 89, ${(0.2 * twinkle).toFixed(3)})`
        bctx.fillStyle = col
        bctx.beginPath()
        bctx.arc(b.x, b.y, b.r * (0.9 + twinkle * 0.25), 0, Math.PI * 2)
        bctx.fill()
      }

      bgSim.pulses = bgSim.pulses.filter((p) => p.life > 0.02)
      for (const p of bgSim.pulses) {
        p.r += (p.maxR - p.r) * 0.08
        p.life *= 0.93
        const alpha = Math.max(0, p.life * 0.36 * p.intensity)
        bctx.strokeStyle = isDark
          ? `rgba(255, 170, 112, ${alpha.toFixed(3)})`
          : `rgba(214, 107, 50, ${alpha.toFixed(3)})`
        bctx.lineWidth = 1.5
        bctx.beginPath()
        bctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        bctx.stroke()
      }
    }

    let fxRaf = 0
    const fxLoop = () => {
      ctx.clearRect(0, 0, width, height)
      fxSim.parts = fxSim.parts.filter((p) => p.life > 0)
      for (const p of fxSim.parts) {
        p.vy += 0.2
        p.vx *= 0.99
        p.x += p.vx
        p.y += p.vy
        p.life -= p.fade
        const sp = Math.hypot(p.vx, p.vy)
        const ang = Math.atan2(p.vy, p.vx)
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4))
        ctx.fillStyle = p.alt ? '#253B59' : '#D66B32'
        ctx.beginPath()
        ctx.ellipse(p.x, p.y, p.s * (1 + Math.min(1.2, sp / 10)), p.s, ang, 0, 6.28)
        ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,.85)'
        ctx.beginPath()
        ctx.arc(p.x - p.s * 0.25, p.y - p.s * 0.25, p.s * 0.35, 0, 6.28)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      if (fxSim.parts.length) {
        fxRaf = requestAnimationFrame(fxLoop)
      } else {
        fxSim.running = false
        ctx.clearRect(0, 0, width, height)
      }
    }

    fxSim.splash = (x, y, n, kind) => {
      if (calmRef.current) return
      for (let i = 0; i < n; i++) {
        const pour = kind === 'pour'
        const a = pour
          ? -Math.PI / 2 + (Math.random() - 0.5) * 0.8
          : -Math.PI / 2 + (Math.random() - 0.5) * 2.8
        const sp = pour ? 1.2 + Math.random() * 1.6 : 4 + Math.random() * 8
        fxSim.parts.push({
          x: x + (Math.random() - 0.5) * 8,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          s: pour ? 1.8 + Math.random() * 1.6 : 2.5 + Math.random() * 4.2,
          life: 1,
          fade: pour ? 0.04 : 0.014,
          alt: i % 4 === 0,
        })
      }
      if (!fxSim.running) {
        fxSim.running = true
        fxRaf = requestAnimationFrame(fxLoop)
      }
    }

    sizeCanvases()
    window.addEventListener('resize', sizeCanvases)

    const drift = { x: 0, y: 0, tx: 0, ty: 0 }

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return
      drift.tx = (e.clientX / Math.max(1, width) - 0.5) * 2
      drift.ty = (e.clientY / Math.max(1, height) - 0.5) * 2
    }
    const handlePointerDown = (e) => {
      pulse(e.clientX, e.clientY, 110, 0.75)
    }
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerdown', handlePointerDown, { passive: true })

    let mainRaf = 0
    const frame = (now) => {
      renderEstateOverlay(now)
      if (!calmRef.current) {
        drift.x += (drift.tx - drift.x) * 0.06
        drift.y += (drift.ty - drift.y) * 0.06
        if (Math.abs(drift.tx - drift.x) + Math.abs(drift.ty - drift.y) > 0.001) {
          rootEl.style.setProperty('--px', drift.x.toFixed(4))
          rootEl.style.setProperty('--py', drift.y.toFixed(4))
        }
      }
      mainRaf = requestAnimationFrame(frame)
    }
    mainRaf = requestAnimationFrame(frame)

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionChange = (e) => {
      calmRef.current = e.matches
    }
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener('change', onMotionChange)
    }

    return () => {
      cancelAnimationFrame(mainRaf)
      cancelAnimationFrame(fxRaf)
      window.removeEventListener('resize', sizeCanvases)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handlePointerDown)
      if (motionQuery.removeEventListener) {
        motionQuery.removeEventListener('change', onMotionChange)
      }
    }
  }, [bgCanvasRef, cardRef, fxCanvasRef, pulse, rootRef])

  return {
    pulse,
    splash,
    triggerKeyPulse,
    triggerErrorFx,
    triggerSuccessFx,
  }
}

export default useEstateEffects
