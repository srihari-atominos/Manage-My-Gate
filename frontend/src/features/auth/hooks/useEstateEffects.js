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
 * keystroke/click pulse rings over the estate hero photo, celebration sparks,
 * and scroll-reveal IntersectionObserver for the feature showcase.
 */
export function useEstateEffects({
  rootRef,
  bgPhotoRef,
  bgCanvasRef,
  fxCanvasRef,
  cardRef,
  submitRef,
  theme,
}) {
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
            ? `rgba(255, 148, 56, ${(0.42 * twinkle).toFixed(3)})`
            : `rgba(255, 118, 20, ${(0.3 * twinkle).toFixed(3)})`
          : isDark
            ? `rgba(147, 197, 253, ${(0.3 * twinkle).toFixed(3)})`
            : `rgba(30, 58, 138, ${(0.2 * twinkle).toFixed(3)})`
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
          ? `rgba(255, 138, 36, ${alpha.toFixed(3)})`
          : `rgba(234, 88, 12, ${alpha.toFixed(3)})`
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
        ctx.fillStyle = p.alt ? '#1e3a8a' : '#ff8a24'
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

    const jiggle = { x: 0, y: 0, tx: 0, ty: 0 }

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return
      if (cardRef.current) {
        const r = cardRef.current.getBoundingClientRect()
        cardRef.current.style.setProperty('--mx', `${e.clientX - r.left}px`)
        cardRef.current.style.setProperty('--my', `${e.clientY - r.top}px`)
      }
      if (!calmRef.current) {
        const nx = (e.clientX / Math.max(1, width) - 0.5) * 2
        const ny = (e.clientY / Math.max(1, height) - 0.5) * 2
        jiggle.tx = -nx * 14
        jiggle.ty = -ny * 10
      }
    }
    const handlePointerDown = (e) => {
      pulse(e.clientX, e.clientY, 110, 0.75)
    }
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerdown', handlePointerDown, { passive: true })

    let mainRaf = 0
    const frame = (now) => {
      renderEstateOverlay(now)
      if (bgPhotoRef?.current && !calmRef.current) {
        // Gentle continuous organic jiggle + smooth mouse parallax drift
        const swayX = Math.sin(now / 1900) * 6 + Math.cos(now / 3100) * 4
        const swayY = Math.cos(now / 2200) * 5 + Math.sin(now / 2700) * 3
        const rot = Math.sin(now / 2800) * 0.45
        jiggle.x += (jiggle.tx - jiggle.x) * 0.06
        jiggle.y += (jiggle.ty - jiggle.y) * 0.06
        bgPhotoRef.current.style.transform = `translate3d(${(jiggle.x + swayX).toFixed(2)}px, ${(jiggle.y + swayY).toFixed(2)}px, 0) rotate(${rot.toFixed(3)}deg) scale(1.03)`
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

    rootEl.classList.add('gc-ready')
    if (cardRef.current) cardRef.current.classList.add('entering')
    const enterTimer1 = setTimeout(() => {
      if (cardRef.current) cardRef.current.classList.remove('entering')
    }, 1500)
    const enterTimer2 = setTimeout(
      () => rootEl.classList.remove('gc-ready'),
      calmRef.current ? 100 : 2000,
    )

    const reveals = rootEl.querySelectorAll('.gc-reveal')
    let io = null
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) {
              en.target.classList.add('in')
              io.unobserve(en.target)
            }
          })
        },
        { threshold: 0.16 },
      )
      reveals.forEach((el) => io.observe(el))
    } else {
      reveals.forEach((el) => el.classList.add('in'))
    }

    return () => {
      cancelAnimationFrame(mainRaf)
      cancelAnimationFrame(fxRaf)
      clearTimeout(enterTimer1)
      clearTimeout(enterTimer2)
      if (io) io.disconnect()
      window.removeEventListener('resize', sizeCanvases)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handlePointerDown)
      if (motionQuery.removeEventListener) {
        motionQuery.removeEventListener('change', onMotionChange)
      }
    }
  }, [bgCanvasRef, bgPhotoRef, cardRef, fxCanvasRef, pulse, rootRef])

  return {
    pulse,
    splash,
    triggerKeyPulse,
    triggerErrorFx,
    triggerSuccessFx,
  }
}

export default useEstateEffects
