import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import auditLogApi from '../services/auditLogApi.js'

export const loadAuditLogs = createAsyncThunk(
  'auditLog/loadAuditLogs',
  async ({ page, limit }, { rejectWithValue }) => {
    try {
      const response = await auditLogApi.fetchAuditLogs(page, limit)
      return response.data
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to fetch audit logs')
    }
  },
)

export const loadAuditLogSettings = createAsyncThunk(
  'auditLog/loadAuditLogSettings',
  async (_, { rejectWithValue }) => {
    try {
      const response = await auditLogApi.fetchAuditLogSettings()
      return response.data
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to fetch retention settings')
    }
  },
)

export const saveAuditLogSettings = createAsyncThunk(
  'auditLog/saveAuditLogSettings',
  async (settingsData, { rejectWithValue, dispatch }) => {
    try {
      const response = await auditLogApi.updateAuditLogSettings(settingsData)
      // Re-fetch logs to reflect updated retention window
      dispatch(loadAuditLogs({ page: 1, limit: 10 }))
      return response.data
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to update retention settings')
    }
  },
)

export const executeAuditLogPurge = createAsyncThunk(
  'auditLog/executeAuditLogPurge',
  async (_, { rejectWithValue, dispatch }) => {
    try {
      const response = await auditLogApi.triggerAuditLogPurge()
      dispatch(loadAuditLogs({ page: 1, limit: 10 }))
      return response.data
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to purge audit logs')
    }
  },
)

export const loadDockerContainers = createAsyncThunk(
  'auditLog/loadDockerContainers',
  async (_, { rejectWithValue }) => {
    try {
      const response = await auditLogApi.fetchDockerContainers()
      return response.data
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to fetch Docker containers')
    }
  },
)

export const loadDockerLogs = createAsyncThunk(
  'auditLog/loadDockerLogs',
  async ({ container, lines }, { rejectWithValue }) => {
    try {
      const response = await auditLogApi.fetchDockerLogs(container, lines)
      return response.data
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to fetch container logs')
    }
  },
)

const initialState = {
  list: [],
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 0,
  loading: false,
  error: null,
  settings: {
    retentionDays: 30,
    autoDeleteEnabled: true,
  },
  settingsLoading: false,
  savingSettings: false,
  purging: false,
  purgeMessage: null,
  dockerContainers: [],
  dockerPolicy: null,
  dockerActiveContainer: 'nahom-backend',
  dockerLogs: [],
  dockerLogsLoading: false,
  dockerLogsError: null,
}

export const auditLogSlice = createSlice({
  name: 'auditLog',
  initialState,
  reducers: {
    clearAuditLogError: (state) => {
      state.error = null
    },
    clearPurgeMessage: (state) => {
      state.purgeMessage = null
    },
    setDockerActiveContainer: (state, action) => {
      state.dockerActiveContainer = action.payload
    },
    clearDockerLogsError: (state) => {
      state.dockerLogsError = null
    },
  },
  extraReducers: (builder) => {
    builder
      // Load Logs
      .addCase(loadAuditLogs.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(loadAuditLogs.fulfilled, (state, action) => {
        state.loading = false
        state.list = action.payload?.logs || []
        state.total = action.payload?.total || 0
        state.page = action.payload?.page || 1
        state.limit = action.payload?.limit || 10
        state.totalPages = action.payload?.totalPages || 0
      })
      .addCase(loadAuditLogs.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload || 'Failed to load audit logs'
      })

      // Load Settings
      .addCase(loadAuditLogSettings.pending, (state) => {
        state.settingsLoading = true
      })
      .addCase(loadAuditLogSettings.fulfilled, (state, action) => {
        state.settingsLoading = false
        if (action.payload) {
          state.settings = {
            retentionDays: action.payload.retentionDays || 30,
            autoDeleteEnabled:
              action.payload.autoDeleteEnabled !== undefined
                ? action.payload.autoDeleteEnabled
                : true,
          }
        }
      })
      .addCase(loadAuditLogSettings.rejected, (state) => {
        state.settingsLoading = false
      })

      // Save Settings
      .addCase(saveAuditLogSettings.pending, (state) => {
        state.savingSettings = true
        state.error = null
      })
      .addCase(saveAuditLogSettings.fulfilled, (state, action) => {
        state.savingSettings = false
        if (action.payload) {
          state.settings = {
            retentionDays: action.payload.retentionDays || 30,
            autoDeleteEnabled:
              action.payload.autoDeleteEnabled !== undefined
                ? action.payload.autoDeleteEnabled
                : true,
          }
        }
      })
      .addCase(saveAuditLogSettings.rejected, (state, action) => {
        state.savingSettings = false
        state.error = action.payload || 'Failed to save retention settings'
      })

      // Purge Logs
      .addCase(executeAuditLogPurge.pending, (state) => {
        state.purging = true
        state.purgeMessage = null
      })
      .addCase(executeAuditLogPurge.fulfilled, (state, action) => {
        state.purging = false
        state.purgeMessage = `Purged ${action.payload?.deletedCount || 0} expired log record(s).`
      })
      .addCase(executeAuditLogPurge.rejected, (state, action) => {
        state.purging = false
        state.error = action.payload || 'Failed to purge expired logs'
      })

      // Docker Containers
      .addCase(loadDockerContainers.fulfilled, (state, action) => {
        state.dockerContainers = action.payload?.containers || []
        state.dockerPolicy = action.payload?.retentionPolicy || null
      })

      // Docker Logs
      .addCase(loadDockerLogs.pending, (state) => {
        state.dockerLogsLoading = true
        state.dockerLogsError = null
      })
      .addCase(loadDockerLogs.fulfilled, (state, action) => {
        state.dockerLogsLoading = false
        state.dockerLogs = action.payload?.logs || []
        if (action.payload?.container) {
          state.dockerActiveContainer = action.payload.container
        }
      })
      .addCase(loadDockerLogs.rejected, (state, action) => {
        state.dockerLogsLoading = false
        state.dockerLogsError = action.payload || 'Failed to load container logs'
      })
  },
})

export const {
  clearAuditLogError,
  clearPurgeMessage,
  setDockerActiveContainer,
  clearDockerLogsError,
} = auditLogSlice.actions
export default auditLogSlice.reducer
