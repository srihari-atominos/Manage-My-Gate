import { useMemo } from 'react';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { getUiPersona, type UiPersona } from './persona';

export function useUiPersona(): UiPersona {
  const { user } = useAuth();
  return useMemo(() => getUiPersona(user as any), [user]);
}
