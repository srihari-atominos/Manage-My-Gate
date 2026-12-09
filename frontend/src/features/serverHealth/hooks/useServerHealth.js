import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getCurrentServerHealth } from '../store/serverHealthSlice.js';
import useServerHealthSocket from './useServerHealthSocket.js';

export const useServerHealth = () => {
  const dispatch = useDispatch();
  const { cpuPercent, ram, disk, lastUpdated, loading, error } = useSelector(
    (state) => state.serverHealth
  );

  useServerHealthSocket();

  useEffect(() => {
    dispatch(getCurrentServerHealth());
  }, [dispatch]);

  return {
    cpuPercent,
    ram,
    disk,
    lastUpdated,
    loading,
    error,
  };
};

export default useServerHealth;
