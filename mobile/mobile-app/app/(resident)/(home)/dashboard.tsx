import React from 'react';
import DefaultHome from '@/components/dashboard/DefaultHome';
import GuardHome from '@/components/dashboard/GuardHome';
import { useUiPersona } from '@/src/features/persona/useUiPersona';

/** Home. Each persona's page is its own component, so switching role swaps the whole page. */
export default function DashboardScreen() {
  return useUiPersona() === 'guard' ? <GuardHome /> : <DefaultHome />;
}
