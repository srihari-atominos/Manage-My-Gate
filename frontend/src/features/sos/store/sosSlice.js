import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import sosService from '../services/sosService.js'

export const fetchActiveSos = createAsyncThunk(
  'sos/fetchActive',
  async (_, { rejectWithValue }) => {
    try {
      return await sosService.getActiveAlerts()
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message || err.message || 'Failed to load active SOS alerts',
      )
    }
  },
)

export const fetchSosIncidents = createAsyncThunk(
  'sos/fetchIncidents',
  async ({ page = 1, limit = 20, status } = {}, { rejectWithValue }) => {
    try {
      return await sosService.listAlerts({ page, limit, status })
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message || err.message || 'Failed to load SOS incidents',
      )
    }
  },
)

export const acknowledgeSosIncident = createAsyncThunk(
  'sos/acknowledge',
  async (id, { rejectWithValue }) => {
    try {
      return await sosService.acknowledgeAlert(id)
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message || err.message || 'Failed to acknowledge SOS alert',
      )
    }
  },
)

export const resolveSosIncident = createAsyncThunk(
  'sos/resolve',
  async ({ id, resolutionNotes = '' }, { rejectWithValue }) => {
    try {
      return await sosService.resolveAlert(id, resolutionNotes)
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message || err.message || 'Failed to resolve SOS alert',
      )
    }
  },
)

const sosSlice = createSlice({
  name: 'sos',
  initialState: {
    activeAlerts: [],
    incidents: [],
    pagination: { currentPage: 1, totalPages: 1, totalRecords: 0 },
    loading: false,
    error: null,
  },
  reducers: {
    sosSocketUpdated(state, action) {
      const alert = action.payload
      if (!alert?._id) return
      if (['ACTIVE', 'ACKNOWLEDGED'].includes(alert.status)) {
        const idx = state.activeAlerts.findIndex((a) => a._id === alert._id)
        if (idx >= 0) state.activeAlerts[idx] = alert
        else state.activeAlerts.unshift(alert)
      } else {
        state.activeAlerts = state.activeAlerts.filter((a) => a._id !== alert._id)
      }
      const incIdx = state.incidents.findIndex((a) => a._id === alert._id)
      if (incIdx >= 0) state.incidents[incIdx] = alert
      else state.incidents.unshift(alert)
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchActiveSos.fulfilled, (state, action) => {
        state.activeAlerts = Array.isArray(action.payload) ? action.payload : []
      })
      .addCase(fetchSosIncidents.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchSosIncidents.fulfilled, (state, action) => {
        state.loading = false
        state.incidents = Array.isArray(action.payload?.data) ? action.payload.data : []
        if (action.payload?.pagination) state.pagination = action.payload.pagination
      })
      .addCase(fetchSosIncidents.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload || 'Failed to load SOS incidents'
      })
      .addCase(acknowledgeSosIncident.fulfilled, (state, action) => {
        if (!action.payload?._id) return
        const idx = state.activeAlerts.findIndex((a) => a._id === action.payload._id)
        if (idx >= 0) state.activeAlerts[idx] = action.payload
        const incIdx = state.incidents.findIndex((a) => a._id === action.payload._id)
        if (incIdx >= 0) state.incidents[incIdx] = action.payload
      })
      .addCase(resolveSosIncident.fulfilled, (state, action) => {
        if (!action.payload?._id) return
        state.activeAlerts = state.activeAlerts.filter((a) => a._id !== action.payload._id)
        const incIdx = state.incidents.findIndex((a) => a._id === action.payload._id)
        if (incIdx >= 0) state.incidents[incIdx] = action.payload
      })
  },
})

export const { sosSocketUpdated } = sosSlice.actions
export default sosSlice.reducer
