const ADMIN_ROLES = ['Admin', 'Community Admin', 'Super Admin', 'Platform Super Admin', 'SuperAdmin'];

/** Same grants that let someone create notices also let them run events. */
export const canManageEvents = (user: any): boolean => {
  if (!user) return false;
  if (ADMIN_ROLES.includes(user.role) || user.isPlatform === true) return true;
  const perms: string[] = Array.isArray(user.permissions) ? user.permissions.map((p: unknown) => String(p).replace('.', ':')) : [];
  return perms.some((p) => p === '*' || ['notices:manage_notices', 'notices:create', 'notices:admin'].includes(p));
};
