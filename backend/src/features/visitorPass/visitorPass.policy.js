import HttpError from '../../utils/httpError.utils.js';

const normalized = (value) => String(value || '').trim().toLowerCase().replace(/[_-]/g, ' ');

export const getActorId = (actor) => actor?.id || actor?._id || actor?.userId || null;

const hasPermission = (actor, permission) =>
  Array.isArray(actor?.permissions) &&
  actor.permissions.some((entry) => {
    const norm = String(entry).toLowerCase().replace(/\./g, ':');
    return norm === '*' || norm === permission;
  });

const CANONICAL_VISITOR_MANAGER_ROLES = [
  'super admin',
  'platform super admin',
  'community admin',
  'admin',
  'facility manager',
  'manager',
];

// Each admin screen has its own Role Builder switch. Roles saved before the switches existed hold only
// the parent grant (visitor:admin / visitor:guard) and keep everything it covered. Once a role carries
// any per-screen grant, only the ticked screens count: the parent grant is kept in step automatically
// (ticking "Community Pass" also stores visitor:admin), so it must not unlock the other screens.
const VISITOR_FEATURE_PERMISSIONS = [
  'visitor:admin_console',
  'visitor:community_passes',
  'visitor:blocklist',
  'visitor:security_logs',
  'visitor:gate_console',
];

const hasAnyVisitorFeaturePermission = (actor) =>
  VISITOR_FEATURE_PERMISSIONS.some((permission) => hasPermission(actor, permission));

export const isVisitorManager = (actor) => {
  if (Boolean(actor?.isPlatform) || hasPermission(actor, '*')) return true;
  // Once a role has per-screen switches, only Admin Console and Community Pass make someone a manager of
  // passes. The bare visitor:admin grant is stored alongside any of the switches, so it proves nothing.
  if (hasAnyVisitorFeaturePermission(actor)) {
    return hasPermission(actor, 'visitor:admin_console') || hasPermission(actor, 'visitor:community_passes');
  }
  const role = normalized(actor?.role);
  return (
    hasPermission(actor, 'visitor:admin') ||
    hasPermission(actor, 'visitor:manage') ||
    hasPermission(actor, 'visitor:admin_console') ||
    hasPermission(actor, 'visitor:community_passes') ||
    CANONICAL_VISITOR_MANAGER_ROLES.includes(role)
  );
};

const VISITOR_FEATURE_SWITCHES = [
  'visitor:admin_console', 'visitor:community_passes', 'visitor:blocklist', 'visitor:security_logs', 'visitor:gate_console',
];

/**
 * Whether a manager action is allowed by its own Role Builder switch. Roles saved before the switches
 * existed hold none of them and keep what their visitor manager grant always covered.
 */
export const hasVisitorFeature = (actor, feature) => {
  if (actor?.isPlatform || hasPermission(actor, '*')) return true;
  if (VISITOR_FEATURE_SWITCHES.some((name) => hasPermission(actor, name))) return hasPermission(actor, feature);
  return isVisitorManager(actor);
};

export const assertVisitorFeature = (actor, feature) => {
  if (!hasVisitorFeature(actor, feature)) {
    throw new HttpError(403, 'Forbidden. This visitor feature is turned off for your role.');
  }
};

/**
 * Role names are a fallback for old sessions that carry no permission list at all. Once a role has
 * permissions, the Role Builder is the only authority: matching on the name let a custom role such as
 * "Security Auditor" or "Owner Relations" act as a gate guard or resident without ever being granted
 * `visitor:guard` / `visitor:resident`, and meant clearing those boxes never took the access away.
 */
const hasNoPermissionData = (actor) => !Array.isArray(actor?.permissions) || actor.permissions.length === 0;

export const isGateOperator = (actor) => {
  const role = normalized(actor?.role);
  return isVisitorManager(actor) ||
    hasPermission(actor, 'visitor:guard') ||
    hasPermission(actor, 'visitor:gate_console') ||
    (hasNoPermissionData(actor) && (role.includes('guard') || role.includes('security')));
};

export const canManageBlacklist = (actor) => {
  if (Boolean(actor?.isPlatform) || hasPermission(actor, '*')) return true;
  if (hasAnyVisitorFeaturePermission(actor)) return hasPermission(actor, 'visitor:blocklist');
  return isVisitorManager(actor) || hasPermission(actor, 'visitor:blocklist');
};

export const canViewSecurityLogs = (actor) => {
  if (Boolean(actor?.isPlatform) || hasPermission(actor, '*')) return true;
  if (hasAnyVisitorFeaturePermission(actor)) return hasPermission(actor, 'visitor:security_logs');
  return isVisitorManager(actor) || isGateOperator(actor) || hasPermission(actor, 'visitor:security_logs');
};

export const PASS_TYPE_PERMISSION_MAP = Object.freeze({
  GUEST: 'visitor:guest_pass',
  GROUP: 'visitor:group_visit',
  CAB: 'visitor:cab_auto',
  DELIVERY: 'visitor:delivery',
  SERVICE: 'visitor:service_staff',
});

const GRANULAR_PASS_PERMISSIONS = Object.values(PASS_TYPE_PERMISSION_MAP);

const hasAnyGranularPassPermission = (actor) =>
  Array.isArray(actor?.permissions) &&
  actor.permissions.some((entry) => GRANULAR_PASS_PERMISSIONS.includes(String(entry).toLowerCase().replace(/\./g, ':')));

export const canCreateResidentPass = (actor) => {
  const role = normalized(actor?.role);
  return isVisitorManager(actor) || hasPermission(actor, 'visitor:resident') ||
    hasAnyGranularPassPermission(actor) ||
    (hasNoPermissionData(actor) &&
      (role.includes('resident') || role.includes('tenant') || role.includes('owner') || role.includes('family')));
};

export const assertPassTypePermission = (actor, passType = 'GUEST') => {
  if (Boolean(actor?.isPlatform) || hasPermission(actor, '*')) return;
  const perms = Array.isArray(actor?.permissions)
    ? actor.permissions.map((p) => String(p).toLowerCase().replace(/\./g, ':'))
    : [];
  const hasGranular = perms.some((p) => GRANULAR_PASS_PERMISSIONS.includes(p));
  // Backwards-compatible fallback: legacy roles without granular pass-type permissions retain access
  if (!hasGranular) return;
  const normalizedType = String(passType || 'GUEST').trim().toUpperCase();
  const requiredPerm = PASS_TYPE_PERMISSION_MAP[normalizedType];
  if (requiredPerm && !perms.includes(requiredPerm)) {
    throw new HttpError(403, `Forbidden. Your role does not have permission to create ${normalizedType} passes.`);
  }
};

export const assertResidentOwnsVilla = (membership, villaId) => {
  if (!villaId) {
    throw new HttpError(400, 'A unit is required when a resident issues a visitor pass.');
  }
  const assignedVillaIds = [
    membership?.villaId,
    ...(Array.isArray(membership?.units) ? membership.units.map((unit) => unit?.villaId) : []),
  ].filter(Boolean).map(String);

  if (!assignedVillaIds.includes(String(villaId))) {
    throw new HttpError(403, 'Forbidden. Residents can only issue passes for one of their assigned units.');
  }
};

export const assertVisitorPermission = (allowed, actor) => {
  const checks = {
    resident: canCreateResidentPass,
    gate: isGateOperator,
    manager: isVisitorManager,
    blocklist: canManageBlacklist,
    security_logs: canViewSecurityLogs,
  };
  if (!allowed.some((scope) => checks[scope]?.(actor))) {
    throw new HttpError(403, 'Forbidden. You do not have permission to perform this visitor operation.');
  }
};

export const canCreateServicePass = (actor) => {
  if (Boolean(actor?.isPlatform) || hasPermission(actor, '*')) return true;
  const perms = Array.isArray(actor?.permissions)
    ? actor.permissions.map((p) => String(p).toLowerCase().replace(/\./g, ':'))
    : [];
  const hasGranular = perms.some((p) => GRANULAR_PASS_PERMISSIONS.includes(p));
  if (hasGranular) {
    return perms.includes(PASS_TYPE_PERMISSION_MAP.SERVICE);
  }
  return canCreateResidentPass(actor) || isGateOperator(actor);
};

export const assertPassAccess = (pass, actor) => {
  if (!pass) throw new HttpError(404, 'Visitor pass not found.');
  if (isVisitorManager(actor) || isGateOperator(actor)) return;
  const actorId = String(getActorId(actor));
  if (String(pass.createdById?._id || pass.createdById) === actorId) return;
  const isTargetedResident = Array.isArray(pass.targetDestinations) &&
    pass.targetDestinations.some((dest) => {
      const targetId = dest?.residentId?._id || dest?.residentId;
      return targetId && String(targetId) === actorId;
    });
  if (isTargetedResident) return;
  throw new HttpError(403, 'Forbidden. This visitor pass belongs to another resident.');
};

export const assertWalkInResolutionAccess = (log, actor) => {
  if (isVisitorManager(actor)) return;
  if (String(log?.residentId?._id || log?.residentId) !== String(getActorId(actor))) {
    throw new HttpError(403, 'Forbidden. Only the invited resident can resolve this request.');
  }
};
