import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

import dusk from '../../../assets/images/signin/dusk.webp'
import duskSm from '../../../assets/images/signin/dusk-sm.webp'
import duskMotion from '../../../assets/images/signin/dusk-motion.webp'
import day from '../../../assets/images/signin/day.webp'
import daySm from '../../../assets/images/signin/day-sm.webp'
import dayMotion from '../../../assets/images/signin/day-motion.webp'

const PHOTOS = {
  dark: { image: [dusk, duskSm], motion: duskMotion },
  light: { image: [day, daySm], motion: dayMotion },
}

const srcSet = ([large, small]) => `${small} 1400w, ${large} 2400w`
const FADE = { duration: 1.1, ease: [0.4, 0, 0.2, 1] }

const VERTEX = `
attribute vec2 p;
varying vec2 uv;
void main() {
  uv = vec2(p.x * .5 + .5, .5 - p.y * .5);
  gl_Position = vec4(p, 0., 1.);
}`

// Redraws only the masked areas of the photo: rippling water (r), swaying leaves (g).
const FRAGMENT = `
precision mediump float;
varying vec2 uv;
uniform sampler2D photo, mask;
uniform float t;
void main() {
  vec4 m = texture2D(mask, uv);
  float depth = clamp((uv.y - .74) / .26, 0., 1.) + .3;
  float a = sin(uv.y * 150. / depth + t * 1.5 + sin(uv.x * 13. + t * .6) * 1.7);
  float b = sin(uv.x * 46. / depth - t * 1.1 + uv.y * 34.);
  vec2 ripple = vec2(a * .0026 + b * .0012, a * b * .0018) * depth * m.r;
  vec2 sway = vec2(sin(t * 1.4 + uv.y * 16.) * .0034 + sin(t * 2.3 + uv.x * 40.) * .0012, 0.) * m.g;
  vec3 c = texture2D(photo, uv + ripple + sway).rgb;
  c += max(0., a * b) * .07 * m.r;
  float alpha = smoothstep(.1, .55, max(m.r, m.g));
  gl_FragColor = vec4(c * alpha, alpha);
}`

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

const createRenderer = (canvas, photo, mask) => {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false })
  if (!gl) return null
  const program = gl.createProgram()
  ;[
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ].forEach(([type, source]) => {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  })
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  ;[photo, mask].forEach((image, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  })
  gl.uniform1i(gl.getUniformLocation(program, 'photo'), 0)
  gl.uniform1i(gl.getUniformLocation(program, 'mask'), 1)
  gl.viewport(0, 0, canvas.width, canvas.height)

  const time = gl.getUniformLocation(program, 't')
  return {
    draw(seconds) {
      gl.uniform1f(time, seconds)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

/** Brings the still photo to life. Stays hidden if WebGL is unavailable. */
const LivingPhoto = ({ photo, motionMask }) => {
  const canvasRef = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    let renderer = null
    let frame = 0
    let disposed = false
    let onScreen = true

    // 30 draws a second is plenty for slow movement and leaves the GPU free
    let last = 0
    const loop = (now) => {
      if (now - last > 30) {
        renderer.draw(now / 1000)
        last = now
      }
      frame = requestAnimationFrame(loop)
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      if (renderer && onScreen && !document.hidden) frame = requestAnimationFrame(loop)
    }
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      sync()
    })

    Promise.all([loadImage(photo), loadImage(motionMask)])
      .then(([image, mask]) => {
        if (disposed) return
        canvas.width = Math.min(image.naturalWidth, 1500)
        canvas.height = Math.round((canvas.width * image.naturalHeight) / image.naturalWidth)
        renderer = createRenderer(canvas, image, mask)
        if (!renderer) return
        renderer.draw(0)
        setReady(true)
        observer.observe(canvas)
        document.addEventListener('visibilitychange', sync)
      })
      .catch(() => {})

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      renderer?.dispose()
    }
  }, [photo, motionMask])

  return <canvas ref={canvasRef} className={`gc-photo-motion${ready ? ' is-ready' : ''}`} />
}

/** HeroPhoto — the hero photograph for the current theme, cross-fading on change. */
const HeroPhoto = ({ theme, animate, style }) => {
  const photo = PHOTOS[theme] || PHOTOS.light
  const small = typeof window !== 'undefined' && window.innerWidth < 800
  return (
    <motion.div className="gc-photo" style={style} aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.div
          key={theme}
          className={`gc-photo-set is-${theme}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={FADE}
        >
          <img
            src={photo.image[0]}
            srcSet={srcSet(photo.image)}
            sizes="(max-aspect-ratio: 3/2) 150vh, 100vw"
            alt=""
            fetchPriority="high"
            draggable="false"
          />
          {animate && <LivingPhoto photo={photo.image[small ? 1 : 0]} motionMask={photo.motion} />}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}

export default HeroPhoto
