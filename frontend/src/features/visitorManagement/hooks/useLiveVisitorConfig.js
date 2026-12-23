import { useEffect, useMemo, useState } from 'react'
import VisitorAPI from '../services/visitorApi'

/**
 * Returns the signed-in user merged with the latest role visitorConfig from the server,
 * so role edits in Role Builder take effect without requiring a fresh login.
 */
export const useLiveVisitorConfig = (user) => {
  const [liveConfig, setLiveConfig] = useState(null)

  useEffect(() => {
    let cancelled = false
    if (!user) return undefined
    VisitorAPI.getMyVisitorConfig()
      .then((config) => {
        if (!cancelled && config) setLiveConfig(config)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [user?.id, user?._id])

  return useMemo(
    () => (user ? { ...user, visitorConfig: liveConfig ?? user.visitorConfig } : user),
    [user, liveConfig],
  )
}

export default useLiveVisitorConfig
