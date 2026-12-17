import { useSyncExternalStore } from 'react'

const query = window.matchMedia('(min-width: 992px)')
const subscribe = (notify) => {
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

/** True when the sidebar sits beside the page rather than sliding over it. */
const useIsDesktop = () => useSyncExternalStore(subscribe, () => query.matches)

export default useIsDesktop
