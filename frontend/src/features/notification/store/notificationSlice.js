import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import notificationService from '../services/notification.service.js'

// Async Thunks
export const getNotifications = createAsyncThunk(
  'notifications/getNotifications',
  async ({ page, limit } = {}, { rejectWithValue }) => {
    try {
      const data = await notificationService.getNotifications(page, limit)
      return data // contains { notifications, pagination }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to fetch notifications')
    }
  },
)

export const markAsRead = createAsyncThunk(
  'notifications/markAsRead',
  async (id, { rejectWithValue }) => {
    try {
      const data = await notificationService.markAsRead(id)
      return data // contains the updated notification
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to mark notification as read')
    }
  },
)

export const markAllAsRead = createAsyncThunk(
  'notifications/markAllAsRead',
  async (_, { rejectWithValue }) => {
    try {
      const data = await notificationService.markAllAsRead()
      return data // contains update summary
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to mark all notifications as read')
    }
  },
)

export const deleteNotification = createAsyncThunk(
  'notifications/deleteNotification',
  async (id, { rejectWithValue }) => {
    try {
      const data = await notificationService.deleteNotification(id)
      return { id, data } // Return the ID so the reducer knows which one to remove
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to delete notification')
    }
  },
)

// Each delete is its own request, so one run is capped to stay well inside the API rate limit.
const MAX_DELETE_PER_RUN = 300
const DELETE_WORKERS = 4
const FETCH_LIMIT = 100

const collectIds = async () => {
  const ids = new Set()
  for (let page = 1; ids.size < MAX_DELETE_PER_RUN; page += 1) {
    const { notifications, pagination } = await notificationService.getNotifications(
      page,
      FETCH_LIMIT,
    )
    notifications.forEach((item) => ids.add(item.id || item._id))
    if (notifications.length === 0 || page >= pagination.totalPages) break
  }
  return [...ids]
}

/**
 * Deletes the given notifications, or every notification when no ids are passed.
 * Resolves with how many were deleted and how many failed.
 */
export const deleteNotifications = createAsyncThunk(
  'notifications/deleteNotifications',
  async ({ ids } = {}, { dispatch, rejectWithValue }) => {
    try {
      const queue = (ids || (await collectIds())).slice(0, MAX_DELETE_PER_RUN)
      const total = queue.length
      let deleted = 0
      let stopped = false

      const worker = async () => {
        while (queue.length > 0 && !stopped) {
          const id = queue.shift()
          try {
            await notificationService.deleteNotification(id)
          } catch (error) {
            const code = error.response?.status
            // 404: already gone, which is what was asked for
            if (code !== 404) {
              // a refusal that would repeat for every item: stop instead of hammering the API
              if (!code || code === 401 || code === 429 || code >= 500) stopped = true
              continue
            }
          }
          deleted += 1
          dispatch(notificationRemoved({ id, done: deleted, total }))
        }
      }
      await Promise.all(Array.from({ length: DELETE_WORKERS }, worker))

      return { deleted, failed: total - deleted }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to delete notifications')
    }
  },
)

const removeItem = (state, id) => {
  const index = state.items.findIndex((i) => (i.id || i._id) === id)
  if (index === -1) return false
  if (!state.items[index].isRead) state.unreadCount = Math.max(0, state.unreadCount - 1)
  state.items.splice(index, 1)
  return true
}

const initialState = {
  items: [],
  unreadCount: 0,
  pagination: {
    currentPage: 1,
    totalPages: 1,
    totalRecords: 0,
  },
  exhausted: false, // a further page brought nothing new
  deleting: null, // { done, total } while a bulk delete runs
  status: 'idle', // 'idle' | 'loading' | 'succeeded' | 'failed'
  error: null,
}

const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addRealTimeNotification: (state, action) => {
      // Prevent duplicates in case the user pulls the notification list concurrently
      const exists = state.items.some(
        (item) => (item.id || item._id) === (action.payload.id || action.payload._id),
      )
      if (!exists) {
        state.items.unshift(action.payload)
        state.unreadCount += 1
        state.pagination.totalRecords += 1
      }
    },
    notificationRemoved: (state, action) => {
      const { id, done, total } = action.payload
      removeItem(state, id)
      state.pagination.totalRecords = Math.max(0, state.pagination.totalRecords - 1)
      state.deleting = { done, total }
    },
  },
  extraReducers: (builder) => {
    builder
      // getNotifications
      .addCase(getNotifications.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(getNotifications.fulfilled, (state, action) => {
        state.status = 'succeeded'
        const page = action.meta.arg?.page || 1

        if (page === 1) {
          state.items = action.payload.notifications
          state.exhausted = false
        } else {
          // Deletes and live arrivals shift the pages, so skip anything already in the list
          const known = new Set(state.items.map((i) => i.id || i._id))
          const fresh = action.payload.notifications.filter((i) => !known.has(i.id || i._id))
          state.items.push(...fresh)
          state.exhausted = fresh.length === 0
        }

        state.pagination.currentPage = action.payload.pagination.currentPage
        state.pagination.totalPages = action.payload.pagination.totalPages
        state.pagination.totalRecords = action.payload.pagination.totalRecords
        state.unreadCount = action.payload.pagination.unreadRecords
      })
      .addCase(getNotifications.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || 'Failed to fetch notifications'
      })

      // markAsRead
      .addCase(markAsRead.fulfilled, (state, action) => {
        const updatedNotification = action.payload
        const targetId = updatedNotification.id || updatedNotification._id

        const item = state.items.find((i) => (i.id || i._id) === targetId)
        if (item && !item.isRead) {
          item.isRead = true
          item.readAt = updatedNotification.readAt
          state.unreadCount = Math.max(0, state.unreadCount - 1)
        }
      })

      // markAllAsRead
      .addCase(markAllAsRead.fulfilled, (state) => {
        state.items.forEach((item) => {
          if (!item.isRead) {
            item.isRead = true
            item.readAt = new Date().toISOString()
          }
        })
        state.unreadCount = 0
      })

      // deleteNotification
      .addCase(deleteNotification.fulfilled, (state, action) => {
        if (removeItem(state, action.payload.id)) {
          state.pagination.totalRecords = Math.max(0, state.pagination.totalRecords - 1)
        }
      })

      // deleteNotifications (selected or all)
      .addCase(deleteNotifications.pending, (state, action) => {
        state.deleting = { done: 0, total: action.meta.arg?.ids?.length || 0 }
      })
      .addCase(deleteNotifications.fulfilled, (state) => {
        state.deleting = null
      })
      .addCase(deleteNotifications.rejected, (state) => {
        state.deleting = null
      })
  },
})

export const { addRealTimeNotification, notificationRemoved } = notificationSlice.actions
export default notificationSlice.reducer
