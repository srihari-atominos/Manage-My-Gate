export type ProviderKind = 'cabAuto' | 'delivery';

const toKey = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const isManagerUser = (user: any): boolean => {
  if (user?.isPlatform === true) return true;
  const perms: string[] = Array.isArray(user?.permissions)
    ? user.permissions.map((p: unknown) => String(p).toLowerCase().replace(/\./g, ':'))
    : [];
  return perms.includes('*') || perms.includes('visitor:admin');
};

/**
 * Providers the role's Role Builder configuration allows for this pass type, or null when nothing was
 * configured (every provider stays available).
 */
export const getConfiguredProviderNames = (user: any, kind: ProviderKind): string[] | null => {
  const config = user?.visitorConfig;
  if (!config || typeof config !== 'object') return null;
  // A manager is checked against the community list first, then the resident list: a role such as
  // Community Admin often only has the Resident Pass providers set, and ignoring them showed every provider.
  const scopes = isManagerUser(user) ? ['communityPass', 'residentPass'] : ['residentPass'];
  for (const scopeKey of scopes) {
    const names = config[scopeKey]?.[kind]?.providers;
    if (!Array.isArray(names)) continue;
    const cleaned = names.filter((n: unknown): n is string => typeof n === 'string' && n.trim() !== '');
    if (cleaned.length > 0) return cleaned;
  }
  return null;
};

/**
 * The provider choices to show a resident: the built-in list when the role has no restriction,
 * otherwise exactly the configured providers (custom names such as a local taxi firm included).
 * The generic "Other" entry is dropped on a restricted list so residents cannot step outside it.
 */
export const resolveProviderOptions = <T extends { id: string; label: string }>(
  user: any,
  kind: ProviderKind,
  defaults: T[],
  makeCustom: (id: string, label: string) => T
): T[] => {
  const names = getConfiguredProviderNames(user, kind);
  if (!names) return defaults;

  const seen = new Set<string>();
  const options: T[] = [];
  for (const name of names) {
    const key = toKey(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const match = defaults.find((d) => d.id !== 'other' && (d.id === key || toKey(d.label) === key));
    options.push(match ?? makeCustom(key, name.trim()));
  }
  return options.length > 0 ? options : defaults;
};

export type DeliveryDropOff = 'DOORSTEP' | 'LEAVE_AT_GATE';

/**
 * Drop-off choices the role's Role Builder configuration offers for Delivery passes. Roles that never set
 * them (or set neither) keep both choices, so existing roles behave as before.
 */
export const getAllowedDeliveryDropOffs = (user: any): DeliveryDropOff[] => {
  const all: DeliveryDropOff[] = ['DOORSTEP', 'LEAVE_AT_GATE'];
  const config = user?.visitorConfig;
  if (!config || typeof config !== 'object') return all;
  const scopes = isManagerUser(user) ? ['communityPass', 'residentPass'] : ['residentPass'];
  for (const scopeKey of scopes) {
    const opts = config[scopeKey]?.delivery?.dropOffOptions;
    if (!opts || typeof opts !== 'object') continue;
    const allowed = all.filter((a) => (a === 'DOORSTEP' ? opts.doorstep !== false : opts.leaveAtGate !== false));
    return allowed.length > 0 ? allowed : all;
  }
  return all;
};
