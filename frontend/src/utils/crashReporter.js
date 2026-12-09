import axios from 'axios'
import config from '../config/config.js'

const DEDUPE_WINDOW_MS = 60_000
const recentlySent = new Map()
let installed = false

export const reportWebCrash = (error, details = {}) => {
  try {
    const err = error instanceof Error ? error : new Error(String(error))
    const screen = typeof window !== 'undefined' ? window.location.pathname : ''
    const signature = `${err.message}|${screen}`
    const now = Date.now()
    const last = recentlySent.get(signature)
    if (last && now - last < DEDUPE_WINDOW_MS) return
    recentlySent.set(signature, now)

    const payload = {
      message: err.message,
      stack: err.stack,
      screen,
      platform: 'web',
      source: details.source || 'web_global',
      fatal: Boolean(details.fatal),
    }

    axios
      .post(`${config.apiBaseUrl}/public/client-errors`, payload, { timeout: 8000 })
      .catch(() => {})
  } catch {
    // Never let crash reporting crash the app
  }
}

export const installWebCrashHandler = () => {
  if (installed || typeof window === 'undefined') return
  installed = true

  window.addEventListener('error', (event) => {
    reportWebCrash(event.error || event.message, { source: 'window.error', fatal: true })
  })

  window.addEventListener('unhandledrejection', (event) => {
    reportWebCrash(event.reason || 'Unhandled promise rejection', {
      source: 'window.unhandledrejection',
      fatal: false,
    })
  })
}
