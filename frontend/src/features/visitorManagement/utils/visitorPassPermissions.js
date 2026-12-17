const GRANULAR_KEYS = [
  'visitor:guest_pass',
  'visitor:group_visit',
  'visitor:cab_auto',
  'visitor:delivery',
  'visitor:service_staff',
]

export const getAllowedVisitorPassFlags = (user, scope = 'residentPass') => {
  const allAllowed = { guest: true, group: true, cab: true, delivery: true, service: true }
  if (!user) return allAllowed
  if (user.isPlatform === true) return allAllowed

  const rawPerms = Array.isArray(user.permissions) ? user.permissions : []
  const normalized = rawPerms.map((p) => String(p).toLowerCase().replace(/\./g, ':'))

  if (normalized.includes('*')) return allAllowed

  const hasGranular = normalized.some((p) => GRANULAR_KEYS.includes(p))
  const permFlags = hasGranular
    ? {
        guest: normalized.includes('visitor:guest_pass'),
        group: normalized.includes('visitor:group_visit'),
        cab: normalized.includes('visitor:cab_auto'),
        delivery: normalized.includes('visitor:delivery'),
        service: normalized.includes('visitor:service_staff'),
      }
    : allAllowed

  const scopeConfig = user?.visitorConfig?.[scope]
  if (!scopeConfig || typeof scopeConfig !== 'object') {
    return permFlags
  }

  return {
    guest: permFlags.guest && scopeConfig.guestPass !== false,
    group: permFlags.group && scopeConfig.groupVisit !== false,
    cab: permFlags.cab && scopeConfig.cabAuto?.enabled !== false,
    delivery: permFlags.delivery && scopeConfig.delivery?.enabled !== false,
    service: permFlags.service && scopeConfig.serviceStaff !== false,
  }
}

export const getAllowedWebInviteMethods = (user, scope = 'residentPass') => {
  const flags = getAllowedVisitorPassFlags(user, scope)
  const methods = [
    { id: 'guest', name: 'Guest Invite', icon: 'fa-user-plus', allowed: flags.guest },
    { id: 'group', name: 'Group Invite', icon: 'fa-users', allowed: flags.group },
    {
      id: 'cab_delivery',
      name: 'Cab and Delivery Invite',
      icon: 'fa-truck-ramp-box',
      allowed: flags.cab || flags.delivery,
    },
    {
      id: 'service',
      name: 'Service Invite',
      icon: 'fa-screwdriver-wrench',
      allowed: flags.service,
    },
  ]
  return methods.filter((m) => m.allowed)
}
