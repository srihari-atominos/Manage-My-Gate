import { PassTypeKey } from '../mocks/visitorMocks';

export type VisitorPassScope = 'residentPass' | 'communityPass';

export const VISITOR_PASS_TYPE_PERMISSIONS: Record<PassTypeKey, string> = {
  GUEST: 'visitor:guest_pass',
  GROUP: 'visitor:group_visit',
  CAB: 'visitor:cab_auto',
  DELIVERY: 'visitor:delivery',
  SERVICE: 'visitor:service_staff',
};

const ALL_PASS_TYPES: PassTypeKey[] = ['GUEST', 'GROUP', 'CAB', 'DELIVERY', 'SERVICE'];
const GRANULAR_PASS_PERMISSION_SET = new Set(Object.values(VISITOR_PASS_TYPE_PERMISSIONS));

const isEnabledInScopeConfig = (scopeConfig: any, type: PassTypeKey): boolean => {
  if (!scopeConfig || typeof scopeConfig !== 'object') return true;
  switch (type) {
    case 'GUEST':
      return scopeConfig.guestPass !== false;
    case 'GROUP':
      return scopeConfig.groupVisit !== false;
    case 'CAB':
      return scopeConfig.cabAuto?.enabled !== false;
    case 'DELIVERY':
      return scopeConfig.delivery?.enabled !== false;
    case 'SERVICE':
      return scopeConfig.serviceStaff !== false;
    default:
      return true;
  }
};

/**
 * Resolves which visitor pass types a user is permitted to create for a given scope
 * (`residentPass` vs `communityPass`).
 * - If the user has `isPlatform` or `*`, all 5 types are allowed.
 * - Granular `visitor:*` permissions are shared across both scopes, so when `visitorConfig[scope]`
 *   is present we also filter by that scope's explicit per-type toggles.
 */
export const getAllowedVisitorPassTypes = (
  user: any,
  scope: VisitorPassScope = 'residentPass'
): PassTypeKey[] => {
  if (!user) return ALL_PASS_TYPES;
  if (user.isPlatform === true) return ALL_PASS_TYPES;

  const rawPerms: string[] = Array.isArray(user.permissions) ? user.permissions : [];
  const normalizedPerms = rawPerms.map((p) => String(p).toLowerCase().replace(/\./g, ':'));

  if (normalizedPerms.includes('*')) return ALL_PASS_TYPES;

  const hasGranular = normalizedPerms.some((p) => GRANULAR_PASS_PERMISSION_SET.has(p));
  const baseTypes = hasGranular
    ? ALL_PASS_TYPES.filter((type) => normalizedPerms.includes(VISITOR_PASS_TYPE_PERMISSIONS[type]))
    : ALL_PASS_TYPES;

  const scopeConfig = user?.visitorConfig?.[scope];
  if (!scopeConfig || typeof scopeConfig !== 'object') {
    return baseTypes;
  }

  return baseTypes.filter((type) => isEnabledInScopeConfig(scopeConfig, type));
};
