// One Role Builder switch per admin tab. Roles saved before the switches existed hold none of them
// and keep every tab.
const TAB_PERMISSION = {
  overview: 'visitor:admin_console',
  create: 'visitor:community_passes',
  walkin: 'visitor:admin_console',
  logs: 'visitor:security_logs',
  blacklist: 'visitor:blocklist',
  settings: 'visitor:admin_console',
}

const SWITCHES = [...Object.values(TAB_PERMISSION), 'visitor:gate_console']

export const getAllowedAdminVisitorTabs = (user) => {
  const tabs = Object.keys(TAB_PERMISSION)
  const perms = (user?.permissions || []).map((p) => String(p).toLowerCase().replace(/\./g, ':'))
  if (user?.isPlatform || perms.includes('*') || !perms.some((p) => SWITCHES.includes(p)))
    return tabs
  return tabs.filter((tab) => perms.includes(TAB_PERMISSION[tab]))
}
