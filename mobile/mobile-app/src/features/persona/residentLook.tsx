import React, { createContext, useContext, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { checkIsAdmin, getUserRoleName, type UserLike } from '@/src/utils/rbac';
import { getUiPersona } from './persona';

const HOME_WORDS = /resident|tenant|owner|family/;
const WORK_WORDS = /admin|manager|staff|guard|security|technician|vendor|operator|committee/;
/** Someone who also runs the community keeps the look they work with. */
const MANAGES = ['visitor:admin', 'visitor:admin_console', 'visitor:community_passes', 'visitor:guard', 'visitor:gate_console'];

/** Someone who only lives here. Looks only: it grants nothing. */
export function isResidentOnly(user: UserLike | null | undefined): boolean {
  if (!user || checkIsAdmin(user) || getUiPersona(user) === 'guard') return false;
  const held = (user.permissions ?? []).map((p) => String(p).toLowerCase().replace(/\./g, ':'));
  const role = getUserRoleName(user).toLowerCase();
  if (WORK_WORDS.test(role) || MANAGES.some((p) => held.includes(p))) return false;
  return HOME_WORDS.test(role) || held.includes('visitor:resident');
}

const ResidentLook = createContext(false);

export function ResidentLookProvider({ children }: { children: React.ReactNode }) {
  const user = useSelector((state: any) => state.auth?.user ?? null);
  const on = useMemo(() => isResidentOnly(user), [user]);
  return <ResidentLook.Provider value={on}>{children}</ResidentLook.Provider>;
}

/** True only for a resident. Shared components change their look with it, so every other role stays as it was. */
export const useResidentLook = () => useContext(ResidentLook);
