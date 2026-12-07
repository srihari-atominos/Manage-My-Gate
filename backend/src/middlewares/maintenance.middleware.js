/**
 * Planned maintenance switch. Set MAINTENANCE_MODE=true (and optionally MAINTENANCE_MESSAGE and
 * MAINTENANCE_UNTIL as an ISO time) and every API call answers 503 with a readable reason, so the
 * apps can say "Back at 2 PM" instead of a generic "service unavailable".
 *
 * Health checks, the public status/report endpoints, app-update checks and payment webhooks keep
 * working, so load balancers, forced updates and money already in flight are not affected.
 */
const EXEMPT = [
  /^\/(api\/)?(v1\/)?health\b/,
  /^\/(api\/)?(v1\/)?readiness\b/,
  /^\/api\/(v1\/)?public\//,
  /^\/api\/(v1\/)?app-update/,
  /^\/api\/(v1\/)?(webhooks?|payments\/webhook)/,
];

export const getMaintenanceState = (env = process.env) => {
  const active = String(env.MAINTENANCE_MODE || '').toLowerCase() === 'true';
  const untilRaw = env.MAINTENANCE_UNTIL ? new Date(env.MAINTENANCE_UNTIL) : null;
  const until = untilRaw && !Number.isNaN(untilRaw.getTime()) ? untilRaw : null;
  return {
    active,
    until: until ? until.toISOString() : null,
    message:
      env.MAINTENANCE_MESSAGE ||
      'Nahom is undergoing scheduled maintenance. Your information is safe; please try again shortly.',
  };
};

export const maintenanceGuard = (req, res, next) => {
  const state = getMaintenanceState();
  if (!state.active) return next();
  const fullPath = req.originalUrl.split('?')[0];
  if (EXEMPT.some((re) => re.test(fullPath))) return next();
  if (state.until) {
    const seconds = Math.max(60, Math.round((new Date(state.until).getTime() - Date.now()) / 1000));
    res.set('Retry-After', String(seconds));
  }
  return res.status(503).json({
    success: false,
    code: 'MAINTENANCE',
    message: state.message,
    data: { maintenance: true, until: state.until },
  });
};

export default maintenanceGuard;
