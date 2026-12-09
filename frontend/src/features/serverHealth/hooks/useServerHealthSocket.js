import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import useSocket from '../../../hooks/useSocket.js';
import { updateLiveMetrics, triggerDiskAlert } from '../store/serverHealthSlice.js';

export const useServerHealthSocket = () => {
  const dispatch = useDispatch();
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket || typeof socket.on !== 'function') return;

    const handleMetrics = (payload) => {
      dispatch(updateLiveMetrics(payload));
    };

    const handleDiskAlert = (alertPayload) => {
      dispatch(triggerDiskAlert(alertPayload));
    };

    socket.on('server-health:metrics', handleMetrics);
    socket.on('server-health:disk-alert', handleDiskAlert);

    return () => {
      socket.off('server-health:metrics', handleMetrics);
      socket.off('server-health:disk-alert', handleDiskAlert);
    };
  }, [socket, dispatch]);
};

export default useServerHealthSocket;
