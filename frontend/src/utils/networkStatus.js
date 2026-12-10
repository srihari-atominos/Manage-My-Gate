const listeners = new Set()

let status = {
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  issue: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : null,
  maintenanceMessage: null,
  maintenanceUntil: null,
}

let monitoringStarted = false

const notify = () => {
  listeners.forEach((listener) => listener(status))
}

const updateStatus = (next) => {
  const prev = status
  status = { ...status, ...next }
  if (
    prev.isOnline !== status.isOnline ||
    prev.issue !== status.issue ||
    prev.maintenanceMessage !== status.maintenanceMessage ||
    prev.maintenanceUntil !== status.maintenanceUntil
  ) {
    notify()
  }
}

export const startWebNetworkMonitoring = () => {
  if (monitoringStarted || typeof window === 'undefined') return
  monitoringStarted = true

  window.addEventListener('online', () => {
    updateStatus({
      isOnline: true,
      issue: status.issue === 'offline' ? null : status.issue,
    })
  })

  window.addEventListener('offline', () => {
    updateStatus({
      isOnline: false,
      issue: 'offline',
    })
  })
}

export const reportWebApiSuccess = () => {
  if (status.issue !== null || !status.isOnline) {
    updateStatus({
      isOnline: true,
      issue: null,
      maintenanceMessage: null,
      maintenanceUntil: null,
    })
  }
}

export const reportWebApiFailure = (issue, details = {}) => {
  updateStatus({
    isOnline: issue === 'offline' ? false : status.isOnline,
    issue,
    maintenanceMessage: details.message ?? status.maintenanceMessage,
    maintenanceUntil: details.until ?? status.maintenanceUntil,
  })
}

export const getWebNetworkStatus = () => status

export const subscribeWebNetworkStatus = (listener) => {
  startWebNetworkMonitoring()
  listeners.add(listener)
  return () => listeners.delete(listener)
}
