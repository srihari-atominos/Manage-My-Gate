import { useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  fetchActiveSos,
  fetchSosIncidents,
  acknowledgeSosIncident,
  resolveSosIncident,
} from '../store/sosSlice.js'

export function useSos() {
  const dispatch = useDispatch()
  const { activeAlerts, incidents, pagination, loading, error } = useSelector((state) => state.sos)

  const loadActive = useCallback(() => dispatch(fetchActiveSos()), [dispatch])
  const loadIncidents = useCallback(
    (params = { page: 1, limit: 20 }) => dispatch(fetchSosIncidents(params)),
    [dispatch],
  )
  const acknowledge = useCallback((id) => dispatch(acknowledgeSosIncident(id)), [dispatch])
  const resolve = useCallback(
    (id, resolutionNotes = 'Resolved by admin') =>
      dispatch(resolveSosIncident({ id, resolutionNotes })),
    [dispatch],
  )

  return {
    activeAlerts,
    incidents,
    pagination,
    loading,
    error,
    loadActive,
    loadIncidents,
    acknowledge,
    resolve,
  }
}

export default useSos
