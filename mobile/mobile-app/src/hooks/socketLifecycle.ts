/**
 * Battery rules for the live socket, kept free of React so they can be tested.
 */

type LifecycleSocket = { connected: boolean; connect: () => unknown; disconnect: () => unknown };

/**
 * How long the app may sit in the background before the socket is closed. Short trips (camera,
 * UPI app, a glance at a message) keep the connection; anything longer closes it so a backgrounded
 * Android phone stops waking its radio for every community event. Push notifications still arrive.
 */
export const BACKGROUND_DISCONNECT_DELAY_MS = 30_000;

export const createSocketLifecycle = (
  getSocket: () => LifecycleSocket | null,
  delayMs: number = BACKGROUND_DISCONNECT_DELAY_MS
) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return (state: string) => {
    if (state === 'background') {
      if (!timer) {
        timer = setTimeout(() => {
          timer = null;
          // Also stops any pending reconnect attempts.
          getSocket()?.disconnect();
        }, delayMs);
      }
      return;
    }
    if (state === 'active') {
      cancel();
      const sock = getSocket();
      if (sock && !sock.connected) sock.connect();
    }
    // 'inactive' (iOS control centre, incoming call banner) changes nothing.
  };
};

type VisitorEventUser = { id?: string; _id?: string; permissions?: string[] } | null | undefined;

const isVisitorStaff = (user: VisitorEventUser) => {
  const perms = Array.isArray(user?.permissions) ? user!.permissions! : [];
  return perms.some((p) => p === '*' || p === 'platform:super_admin' || p === 'visitor:guard' || p === 'visitor:admin');
};

/**
 * What a visitor socket event should make this phone reload. The server tells the whole community
 * about every pass and gate entry; only gate staff and admins need all of them. A resident reloads
 * only for their own passes and visitors.
 */
export const visitorRefetchPlan = (payload: any, user: VisitorEventUser) => {
  if (isVisitorStaff(user)) return { passes: true, activeVisitors: true };
  const me = String(user?.id || user?._id || '');
  const owner = payload?.createdById ?? payload?.residentId;
  // Older servers send no owner: reload the pass list as before, never the staff-only list.
  if (owner === undefined) return { passes: true, activeVisitors: false };
  return { passes: Boolean(me) && String(owner) === me, activeVisitors: false };
};
