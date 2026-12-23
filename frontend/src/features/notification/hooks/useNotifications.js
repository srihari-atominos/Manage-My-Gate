import { useDispatch, useSelector } from 'react-redux'
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteNotifications,
} from '../store/notificationSlice.js'

const PAGE_SIZE = 20

/**
 * Custom hook acting as the Controller/Bridge for the notification feature.
 * Connects visual components to Redux state selectors and action dispatchers.
 */
export const useNotifications = () => {
  const dispatch = useDispatch()

  const notifications = useSelector((state) => state.notifications.items)
  const unreadCount = useSelector((state) => state.notifications.unreadCount)
  const status = useSelector((state) => state.notifications.status)
  const pagination = useSelector((state) => state.notifications.pagination)
  const error = useSelector((state) => state.notifications.error)

  const deleting = useSelector((state) => state.notifications.deleting)
  const exhausted = useSelector((state) => state.notifications.exhausted)

  // Counted from what is loaded, because deletes shift the server's pages
  const hasMore = !exhausted && notifications.length < pagination.totalRecords

  /**
   * Fetches the initial or specific page of notifications.
   * @param {number} page
   * @param {number} limit
   */
  const fetchNotifications = (page = 1, limit = PAGE_SIZE) => {
    return dispatch(getNotifications({ page, limit }))
  }

  /**
   * Fetches the next page of notifications if available.
   */
  const fetchNextPage = () => {
    if (status === 'loading' || !hasMore) {
      return
    }
    const page = Math.floor(notifications.length / PAGE_SIZE) + 1
    return dispatch(getNotifications({ page, limit: PAGE_SIZE }))
  }

  /**
   * Dispatches markAsRead thunk.
   * @param {string} id
   */
  const handleMarkAsRead = (id) => {
    return dispatch(markAsRead(id))
  }

  /**
   * Dispatches markAllAsRead thunk.
   */
  const handleMarkAllAsRead = () => {
    return dispatch(markAllAsRead())
  }

  /**
   * Dispatches deleteNotification thunk.
   * @param {string} id
   */
  const handleDelete = (id) => {
    return dispatch(deleteNotification(id))
  }

  /**
   * Deletes the given notifications, or all of them when called without ids.
   * @param {string[]} [ids]
   */
  const handleDeleteMany = (ids) => {
    return dispatch(deleteNotifications({ ids })).unwrap()
  }

  return {
    notifications,
    unreadCount,
    status,
    hasMore,
    pagination,
    deleting,
    error,
    fetchNotifications,
    fetchNextPage,
    handleMarkAsRead,
    handleMarkAllAsRead,
    handleDelete,
    handleDeleteMany,
  }
}

export default useNotifications
