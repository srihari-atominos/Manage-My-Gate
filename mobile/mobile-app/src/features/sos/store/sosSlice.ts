import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import sosService, {
  type SosAlertItem,
  type SosContactEntry,
  type SelectableVilla,
  type SosEmergencyType,
  type NeighborSelectionMode,
  type PrimaryCallPreference,
} from '../services/sosService';

export interface SosState {
  activeAlerts: SosAlertItem[];
  selectedAlert: SosAlertItem | null;
  history: SosAlertItem[];
  historyPagination: {
    currentPage: number;
    totalPages: number;
    totalRecords: number;
  };
  neighborEntries: SosContactEntry[];
  primaryCallPreference: PrimaryCallPreference;
  primaryNeighborUserId: string | null;
  selectableVillas: SelectableVilla[];
  villasPagination: {
    currentPage: number;
    totalPages: number;
    totalRecords: number;
  };
  alarmMuted: boolean;
  loading: boolean;
  submitting: boolean;
  villasLoading: boolean;
  error: string | null;
}

const initialState: SosState = {
  activeAlerts: [],
  selectedAlert: null,
  history: [],
  historyPagination: { currentPage: 1, totalPages: 1, totalRecords: 0 },
  neighborEntries: [],
  primaryCallPreference: 'SECURITY',
  primaryNeighborUserId: null,
  selectableVillas: [],
  villasPagination: { currentPage: 1, totalPages: 1, totalRecords: 0 },
  alarmMuted: false,
  loading: false,
  submitting: false,
  villasLoading: false,
  error: null,
};

const extractError = (err: any, fallback: string) =>
  err?.response?.data?.message || err?.message || fallback;

export const triggerSosThunk = createAsyncThunk(
  'sos/trigger',
  async (payload: { emergencyType?: SosEmergencyType; description?: string } = {}, { rejectWithValue }) => {
    try {
      return await sosService.triggerSos(payload);
    } catch (err: any) {
      return rejectWithValue(extractError(err, 'Failed to trigger SOS alert'));
    }
  }
);

export const fetchActiveSosThunk = createAsyncThunk(
  'sos/fetchActive',
  async (_, { rejectWithValue }) => {
    try {
      return await sosService.getActiveAlerts();
    } catch (err: any) {
      return rejectWithValue(extractError(err, 'Failed to fetch active SOS alerts'));
    }
  }
);

export const fetchSosHistoryThunk = createAsyncThunk(
  'sos/fetchHistory',
  async (params: { page?: number; limit?: number } = {}, { rejectWithValue }) => {
    try {
      return await sosService.listAlerts(params);
    } catch (err: any) {
      return rejectWithValue(extractError(err, 'Failed to fetch SOS history'));
    }
  }
);

export const fetchSosAlertByIdThunk = createAsyncThunk(
  'sos/fetchById',
  async (id: string, { rejectWithValue }) => {
    try {
      return await sosService.getAlertById(id);
    } catch (err: any) {
      return rejectWithValue(extractError(err, 'Failed to load SOS alert details'));
    }
  }
);

export const acknowledgeSosThunk = createAsyncThunk(
  'sos/acknowledge',
  async (id: string, { rejectWithValue }) => {
    try {
      return await sosService.acknowledgeAlert(id);
    } catch (err: any) {
      return rejectWithValue(extractError(err, 'Failed to acknowledge SOS alert'));
    }
  }
);

export const resolveSosThunk = createAsyncThunk(
  'sos/resolve',
  async ({ id, resolutionNotes }: { id: string; resolutionNotes?: string }, { rejectWithValue }) => {
    try {
      return await sosService.resolveAlert(id, resolutionNotes);
    } catch (err: any) {
      return rejectWithValue(extractError(err, 'Failed to resolve SOS alert'));
    }
  }
);

export const cancelSosThunk = createAsyncThunk(
  'sos/cancel',
  async (id: string, { rejectWithValue }) => {
    try {
      return await sosService.cancelAlert(id);
    } catch (err: any) {
      return rejectWithValue(extractError(err, 'Failed to cancel SOS alert'));
    }
  }
);

export const fetchMyNeighborContactsThunk = createAsyncThunk(
  'sos/fetchNeighbors',
  async (_, { rejectWithValue }) => {
    try {
      return await sosService.getMyNeighborContacts();
    } catch (err: any) {
      return rejectWithValue(extractError(err, 'Failed to load SOS neighbor contacts'));
    }
  }
);

export const fetchSelectableVillasThunk = createAsyncThunk(
  'sos/fetchVillas',
  async (params: { page?: number; limit?: number; search?: string } = {}, { rejectWithValue }) => {
    try {
      return await sosService.listSelectableVillas(params);
    } catch (err: any) {
      return rejectWithValue(extractError(err, 'Failed to load community villas'));
    }
  }
);

export const saveNeighborContactsThunk = createAsyncThunk(
  'sos/saveNeighbors',
  async (
    payload:
      | Array<{ targetVillaId: string; selectionMode: NeighborSelectionMode; memberIds?: string[] }>
      | {
          entries: Array<{ targetVillaId: string; selectionMode: NeighborSelectionMode; memberIds?: string[] }>;
          primaryCallPreference?: PrimaryCallPreference;
          primaryNeighborUserId?: string | null;
        },
    { rejectWithValue }
  ) => {
    try {
      const entries = Array.isArray(payload) ? payload : payload.entries;
      const options = Array.isArray(payload)
        ? undefined
        : {
            primaryCallPreference: payload.primaryCallPreference,
            primaryNeighborUserId: payload.primaryNeighborUserId,
          };
      return await sosService.updateMyNeighborContacts(entries, options);
    } catch (err: any) {
      return rejectWithValue(extractError(err, 'Failed to save SOS neighbor contacts'));
    }
  }
);

const upsertAlertInList = (list: SosAlertItem[], item: SosAlertItem) => {
  const idx = list.findIndex((a) => a._id === item._id);
  if (idx >= 0) {
    list[idx] = item;
  } else {
    list.unshift(item);
  }
};

const sosSlice = createSlice({
  name: 'sos',
  initialState,
  reducers: {
    sosSocketAlertReceived(state, action: PayloadAction<SosAlertItem>) {
      const alert = action.payload;
      if (!alert?._id) return;
      if (state.selectedAlert?._id === alert._id) {
        state.selectedAlert = alert;
      }
      if (['ACTIVE', 'ACKNOWLEDGED'].includes(alert.status)) {
        upsertAlertInList(state.activeAlerts, alert);
        if (alert.status === 'ACTIVE') {
          state.alarmMuted = false;
        }
      } else {
        state.activeAlerts = state.activeAlerts.filter((a) => a._id !== alert._id);
        upsertAlertInList(state.history, alert);
      }
    },
    setAlarmMuted(state, action: PayloadAction<boolean>) {
      state.alarmMuted = action.payload;
    },
    clearSosError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(triggerSosThunk.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(triggerSosThunk.fulfilled, (state, action) => {
        state.submitting = false;
        const alert = action.payload?.data;
        if (alert?._id) {
          upsertAlertInList(state.activeAlerts, alert);
        }
      })
      .addCase(triggerSosThunk.rejected, (state, action) => {
        state.submitting = false;
        state.error = (action.payload as string) || 'Failed to trigger SOS';
      })
      .addCase(fetchActiveSosThunk.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchActiveSosThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.activeAlerts = Array.isArray(action.payload) ? action.payload : [];
      })
      .addCase(fetchActiveSosThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || null;
      })
      .addCase(fetchSosHistoryThunk.fulfilled, (state, action) => {
        const page = action.payload?.pagination?.currentPage || 1;
        const incoming = Array.isArray(action.payload?.data) ? action.payload.data : [];
        state.history = page > 1 ? [...state.history, ...incoming] : incoming;
        if (action.payload?.pagination) {
          state.historyPagination = action.payload.pagination;
        }
      })
      .addCase(fetchSosAlertByIdThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSosAlertByIdThunk.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload?._id) {
          state.selectedAlert = action.payload;
        }
      })
      .addCase(fetchSosAlertByIdThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Failed to load SOS alert details';
      })
      .addCase(acknowledgeSosThunk.fulfilled, (state, action) => {
        if (action.payload?._id) {
          upsertAlertInList(state.activeAlerts, action.payload);
          if (state.selectedAlert?._id === action.payload._id) {
            state.selectedAlert = action.payload;
          }
        }
      })
      .addCase(resolveSosThunk.fulfilled, (state, action) => {
        if (action.payload?._id) {
          state.activeAlerts = state.activeAlerts.filter((a) => a._id !== action.payload._id);
          upsertAlertInList(state.history, action.payload);
          if (state.selectedAlert?._id === action.payload._id) {
            state.selectedAlert = action.payload;
          }
        }
      })
      .addCase(cancelSosThunk.fulfilled, (state, action) => {
        if (action.payload?._id) {
          state.activeAlerts = state.activeAlerts.filter((a) => a._id !== action.payload._id);
          upsertAlertInList(state.history, action.payload);
          if (state.selectedAlert?._id === action.payload._id) {
            state.selectedAlert = action.payload;
          }
        }
      })
      .addCase(fetchMyNeighborContactsThunk.fulfilled, (state, action) => {
        state.neighborEntries = Array.isArray(action.payload?.entries) ? action.payload.entries : [];
        state.primaryCallPreference =
          action.payload?.primaryCallPreference === 'NEIGHBOR' ? 'NEIGHBOR' : 'SECURITY';
        const pId = action.payload?.primaryNeighborUserId?._id || action.payload?.primaryNeighborUserId;
        state.primaryNeighborUserId = pId ? String(pId) : null;
      })
      .addCase(fetchSelectableVillasThunk.pending, (state) => {
        state.villasLoading = true;
      })
      .addCase(fetchSelectableVillasThunk.fulfilled, (state, action) => {
        state.villasLoading = false;
        const page = action.payload?.pagination?.currentPage || 1;
        const incoming = Array.isArray(action.payload?.data) ? action.payload.data : [];
        state.selectableVillas = page > 1 ? [...state.selectableVillas, ...incoming] : incoming;
        if (action.payload?.pagination) {
          state.villasPagination = action.payload.pagination;
        }
      })
      .addCase(fetchSelectableVillasThunk.rejected, (state) => {
        state.villasLoading = false;
      })
      .addCase(saveNeighborContactsThunk.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(saveNeighborContactsThunk.fulfilled, (state, action) => {
        state.submitting = false;
        state.neighborEntries = Array.isArray(action.payload?.entries) ? action.payload.entries : [];
        state.primaryCallPreference =
          action.payload?.primaryCallPreference === 'NEIGHBOR' ? 'NEIGHBOR' : 'SECURITY';
        const pId = action.payload?.primaryNeighborUserId?._id || action.payload?.primaryNeighborUserId;
        state.primaryNeighborUserId = pId ? String(pId) : null;
      })
      .addCase(saveNeighborContactsThunk.rejected, (state, action) => {
        state.submitting = false;
        state.error = (action.payload as string) || 'Failed to save neighbor contacts';
      });
  },
});

export const { sosSocketAlertReceived, setAlarmMuted, clearSosError } = sosSlice.actions;
export default sosSlice.reducer;
