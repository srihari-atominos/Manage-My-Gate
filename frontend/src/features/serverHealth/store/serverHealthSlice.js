import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { fetchCurrentServerHealth } from '../services/serverHealthApi.js';

export const getCurrentServerHealth = createAsyncThunk(
  'serverHealth/getCurrent',
  async (_, { rejectWithValue }) => {
    try {
      const response = await fetchCurrentServerHealth();
      return response.data?.data || response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch server health');
    }
  }
);

const initialState = {
  cpuPercent: 0,
  ram: {
    totalBytes: 0,
    usedBytes: 0,
    freeBytes: 0,
    usedPercent: 0,
  },
  disk: {
    totalBytes: 0,
    usedBytes: 0,
    freeBytes: 0,
    usedPercent: 0,
    daysUntilFull: null,
    earlyAlertThresholdDays: 14,
    isEarlyAlert: false,
  },
  lastUpdated: null,
  loading: false,
  error: null,
};

const serverHealthSlice = createSlice({
  name: 'serverHealth',
  initialState,
  reducers: {
    updateLiveMetrics: (state, action) => {
      const payload = action.payload;
      if (!payload) return;
      state.cpuPercent = payload.cpuPercent ?? state.cpuPercent;
      if (payload.ram) state.ram = payload.ram;
      if (payload.disk) state.disk = payload.disk;
      state.lastUpdated = payload.timestamp || new Date().toISOString();
    },
    triggerDiskAlert: (state, action) => {
      if (action.payload) {
        state.disk = { ...state.disk, ...action.payload, isEarlyAlert: true };
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getCurrentServerHealth.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getCurrentServerHealth.fulfilled, (state, action) => {
        state.loading = false;
        const payload = action.payload;
        if (payload) {
          state.cpuPercent = payload.cpuPercent ?? 0;
          if (payload.ram) state.ram = payload.ram;
          if (payload.disk) state.disk = payload.disk;
          state.lastUpdated = payload.timestamp || new Date().toISOString();
        }
      })
      .addCase(getCurrentServerHealth.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { updateLiveMetrics, triggerDiskAlert } = serverHealthSlice.actions;
export default serverHealthSlice.reducer;
