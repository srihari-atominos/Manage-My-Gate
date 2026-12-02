import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import * as roleService from '../services/roleService';

export interface PermissionItem {
  _id?: string;
  code?: string;
  name?: string;
  category?: string;
}

export type PermissionGroupMap = Record<string, PermissionItem[]>;

export interface RoleState {
  roles: roleService.RoleData[];
  isLoading: boolean;
  isPermissionsLoading: boolean;
  error: string | null;
  permissionsList: PermissionGroupMap;
  totalRecords: number;
  currentPage: number;
  totalPages: number;
  rowsPerPage: number;
  /** Community-wide role count per scope, independent of the active filter. */
  scopeCounts: Record<string, number>;
  /** Params of the latest list request, so realtime refreshes keep the visible page, search and filter. */
  lastQuery: roleService.FetchRolesParams;
}

const initialState: RoleState = {
  roles: [],
  isLoading: false,
  isPermissionsLoading: false,
  error: null,
  permissionsList: {},
  totalRecords: 0,
  currentPage: 1,
  totalPages: 1,
  rowsPerPage: 10,
  scopeCounts: {},
  lastQuery: {},
};

export const fetchRolesAsync = createAsyncThunk(
  'roleBuilder/fetchRoles',
  async (params: roleService.FetchRolesParams | undefined, { rejectWithValue }) => {
    try {
      const response = await roleService.fetchRoles(params);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to fetch roles');
    }
  }
);

export const fetchPermissionsAsync = createAsyncThunk(
  'roleBuilder/fetchPermissions',
  async (_, { rejectWithValue }) => {
    try {
      const response = await roleService.fetchPermissions();
      return response.data || response;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to fetch permissions');
    }
  }
);

export const createRoleAsync = createAsyncThunk(
  'roleBuilder/createRole',
  async (roleData: roleService.RoleData, { rejectWithValue }) => {
    try {
      const response = await roleService.createRole(roleData);
      return response.data || response;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to create role');
    }
  }
);

export const updateRoleAsync = createAsyncThunk(
  'roleBuilder/updateRole',
  async ({ roleId, roleData }: { roleId: string; roleData: roleService.RoleData }, { rejectWithValue }) => {
    try {
      const response = await roleService.updateRole(roleId, roleData);
      return response.data || response;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to update role');
    }
  }
);

export const deleteRoleAsync = createAsyncThunk(
  'roleBuilder/deleteRole',
  async (roleId: string, { rejectWithValue }) => {
    try {
      await roleService.deleteRole(roleId);
      return roleId;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to delete role');
    }
  }
);

const roleSlice = createSlice({
  name: 'roleBuilder',
  initialState,
  reducers: {
    setCurrentPage: (state, action: PayloadAction<number>) => {
      state.currentPage = action.payload;
    },
    setRowsPerPage: (state, action: PayloadAction<number>) => {
      state.rowsPerPage = action.payload;
    },
    clearRoleError: (state) => {
      state.error = null;
    },
    applySocketRoleUpdate: (
      state,
      action: PayloadAction<{
        roleId?: string;
        roleName?: string;
        permissions?: string[];
        isTenantRole?: boolean;
        roleScope?: any;
      }>
    ) => {
      const { roleId, roleName, permissions, isTenantRole, roleScope } = action.payload || {};
      if (!roleId) return;
      state.roles = state.roles.map((r) => {
        const rId = r.id || r._id;
        if (String(rId) !== String(roleId)) return r;
        return {
          ...r,
          ...(roleName ? { name: roleName } : {}),
          ...(Array.isArray(permissions) ? { permissions } : {}),
          ...(typeof isTenantRole === 'boolean' ? { isTenantRole } : {}),
          ...(roleScope ? { roleScope } : {}),
        };
      });
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Roles
      .addCase(fetchRolesAsync.pending, (state, action) => {
        state.isLoading = true;
        state.error = null;
        state.lastQuery = action.meta.arg || {};
      })
      .addCase(fetchRolesAsync.fulfilled, (state, action: any) => {
        state.isLoading = false;
        const payloadData = action.payload?.data !== undefined ? action.payload.data : action.payload;
        let list: roleService.RoleData[] = [];
        if (Array.isArray(payloadData)) {
          list = payloadData;
        } else if (Array.isArray(payloadData?.data)) {
          list = payloadData.data;
        } else if (Array.isArray(payloadData?.roles)) {
          list = payloadData.roles;
        } else if (Array.isArray(action.payload?.roles)) {
          list = action.payload.roles;
        } else if (Array.isArray(action.payload?.data?.data)) {
          list = action.payload.data.data;
        }

        state.roles = list;

        const pagination =
          action.payload?.pagination ||
          payloadData?.pagination ||
          action.payload?.data?.pagination;
        state.totalRecords = pagination?.totalRecords ?? list.length;
        state.currentPage = pagination?.currentPage ?? state.currentPage;
        state.totalPages = pagination?.totalPages ?? (Math.ceil(state.totalRecords / state.rowsPerPage) || 1);
        state.scopeCounts =
          action.payload?.scopeCounts ||
          payloadData?.scopeCounts ||
          action.payload?.data?.scopeCounts ||
          state.scopeCounts;
      })
      .addCase(fetchRolesAsync.rejected, (state, action: any) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to fetch roles';
      })
      // Fetch Permissions
      .addCase(fetchPermissionsAsync.pending, (state) => {
        state.isPermissionsLoading = true;
        state.error = null;
      })
      .addCase(fetchPermissionsAsync.fulfilled, (state, action: any) => {
        state.isPermissionsLoading = false;
        const payloadData = action.payload?.data !== undefined ? action.payload.data : action.payload;
        let permsMap: PermissionGroupMap = {};
        if (Array.isArray(payloadData)) {
          payloadData.forEach((perm: any) => {
            if (!perm) return;
            const category = (
              perm.feature ||
              perm.category ||
              (perm.name ? String(perm.name).split(/[:.]/)[0] : 'other')
            ).toLowerCase();
            if (!permsMap[category]) permsMap[category] = [];
            permsMap[category].push(perm);
          });
        } else if (payloadData && typeof payloadData === 'object') {
          const keys = Object.keys(payloadData);
          if (keys.length > 0 && keys.every((k) => /^\d+$/.test(k))) {
            Object.values(payloadData).forEach((perm: any) => {
              if (!perm) return;
              const category = (
                perm.feature ||
                perm.category ||
                (perm.name ? String(perm.name).split(/[:.]/)[0] : 'other')
              ).toLowerCase();
              if (!permsMap[category]) permsMap[category] = [];
              permsMap[category].push(perm);
            });
          } else {
            permsMap = payloadData;
          }
        }
        state.permissionsList = permsMap;
      })
      .addCase(fetchPermissionsAsync.rejected, (state, action: any) => {
        state.isPermissionsLoading = false;
        state.error = action.payload || 'Failed to fetch permissions';
      })
      // Create Role
      .addCase(createRoleAsync.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createRoleAsync.fulfilled, (state, action: any) => {
        state.isLoading = false;
        if (action.payload) {
          state.roles.unshift(action.payload);
          state.totalRecords += 1;
        }
      })
      .addCase(createRoleAsync.rejected, (state, action: any) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to create role';
      })
      // Update Role
      .addCase(updateRoleAsync.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(updateRoleAsync.fulfilled, (state, action: any) => {
        state.isLoading = false;
        const updated = action.payload;
        if (updated) {
          const targetId = updated.id || updated._id;
          state.roles = state.roles.map((r) =>
            (r.id || r._id) === targetId
              ? { ...updated, memberCount: r.memberCount ?? updated.memberCount }
              : r
          );
        }
      })
      .addCase(updateRoleAsync.rejected, (state, action: any) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to update role';
      })
      // Delete Role
      .addCase(deleteRoleAsync.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(deleteRoleAsync.fulfilled, (state, action: PayloadAction<string>) => {
        state.isLoading = false;
        state.roles = state.roles.filter((r) => (r.id || r._id) !== action.payload);
        state.totalRecords = Math.max(0, state.totalRecords - 1);
      })
      .addCase(deleteRoleAsync.rejected, (state, action: any) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to delete role';
      });
  },
});

export const { setCurrentPage, setRowsPerPage, clearRoleError, applySocketRoleUpdate } = roleSlice.actions;

export default roleSlice.reducer;
