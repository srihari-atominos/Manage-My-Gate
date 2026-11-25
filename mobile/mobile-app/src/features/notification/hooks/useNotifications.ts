import { useEffect, useCallback, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '../../../store/store';
import { useAppSocket } from '../../../hooks/useAppSocket';
import { useAuth } from '../../auth/hooks/useAuth';
import {
  fetchNotificationsThunk,
  markAsReadThunk,
  markAllAsReadThunk,
  deleteNotificationThunk,
  addRealTimeNotification,
  clearLatestNotification,
} from '../store/notificationSlice';

let activeNotificationListenersCount = 0;
let activeIncomingNotificationHandler: ((notification: any) => void) | null = null;

export const useNotifications = () => {
  const dispatch = useDispatch<AppDispatch>();
  const items = useSelector((state: RootState) => state.notification?.items);
  const unreadCount = useSelector((state: RootState) => state.notification?.unreadCount ?? 0);
  const latestNotification = useSelector((state: RootState) => state.notification?.latestNotification);
  const pagination = useSelector((state: RootState) => state.notification?.pagination);
  const loading = useSelector((state: RootState) => state.notification?.loading);
  const error = useSelector((state: RootState) => state.notification?.error);
  const { isAuthenticated } = useAuth();
  const initialFetchedRef = useRef(false);
  const { socket } = useAppSocket();

  const fetchNotifications = useCallback(
    (page = 1, limit = 10) => {
      if (!isAuthenticated) return;
      dispatch(fetchNotificationsThunk({ page, limit }));
    },
    [dispatch, isAuthenticated]
  );

  const markAsRead = useCallback(
    (id: string) => {
      dispatch(markAsReadThunk(id));
    },
    [dispatch]
  );

  const markAllAsRead = useCallback(() => {
    dispatch(markAllAsReadThunk());
  }, [dispatch]);

  const deleteNotification = useCallback(
    (id: string) => {
      return dispatch(deleteNotificationThunk(id)).unwrap();
    },
    [dispatch]
  );

  const dismissLatestNotification = useCallback(() => {
    dispatch(clearLatestNotification());
  }, [dispatch]);

  useEffect(() => {
    if (isAuthenticated && !initialFetchedRef.current) {
      initialFetchedRef.current = true;
      fetchNotifications(1, 10);
    }
  }, [isAuthenticated, fetchNotifications]);

  useEffect(() => {
    if (!socket) return;

    if (activeNotificationListenersCount === 0) {
      activeIncomingNotificationHandler = (notification: any) => {
        if (notification) {
          dispatch(addRealTimeNotification(notification));
        }
      };
      socket.on('INCOMING_NOTIFICATION', activeIncomingNotificationHandler);
    }
    activeNotificationListenersCount++;

    return () => {
      activeNotificationListenersCount--;
      if (activeNotificationListenersCount <= 0 && activeIncomingNotificationHandler) {
        socket.off('INCOMING_NOTIFICATION', activeIncomingNotificationHandler);
        activeIncomingNotificationHandler = null;
        activeNotificationListenersCount = 0;
      }
    };
  }, [socket, dispatch]);

  return {
    items,
    unreadCount,
    latestNotification,
    pagination,
    loading,
    error,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    dismissLatestNotification,
  };
};

export default useNotifications;
