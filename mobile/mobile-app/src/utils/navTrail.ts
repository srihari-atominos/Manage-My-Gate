/**
 * Navigation trail: the pages the user actually visited, in order.
 *
 * expo-router's own stack can drop entries (nested-stack resets, tab `replace`, web refresh), which
 * made Back land on the dashboard instead of the page the user came from. The trail is the source
 * of truth for "where did I come from"; `goBackToPrevious` pops the stack normally and then repairs
 * the result if it landed anywhere else.
 */
const MAX_TRAIL = 60;
const trail: string[] = [];
let currentPath = '';
let currentSince = 0;
let replacedPath: string | null = null;
let replacedAt = 0;

/**
 * A page left again this fast was never looked at. `<Redirect>` and a
 * redirecting effect both resolve within a frame or two; a person has to read
 * a screen before they can tap anything on it.
 */
const PASS_THROUGH_MS = 400;

/** A replace that never changed the page must not mark a later, unrelated push. */
const REPLACE_TTL_MS = 2000;

/** The dock switches tabs with `replace`, but a tab is a place the user was, not a step. */
const TAB_ROOTS = /^\/(dashboard|all-features|directory|settings|profile|gate-walk-ins|gate-logs)$/;

/**
 * Called by `safeRouter` before a `replace`. A replaced page did not stay in
 * history, so it must not stay in the trail either.
 *
 * The page is read one microtask later on purpose. A gateway replaces itself
 * from its own mount effect, and child effects run before the root layout's
 * `recordPath`, so at this moment `currentPath` is still the page before the
 * gateway. Reading it now dropped View All from the trail and kept `/billing`.
 */
export function markReplace() {
  queueMicrotask(() => {
    replacedPath = currentPath;
    replacedAt = Date.now();
  });
}

let repairTimer: ReturnType<typeof setTimeout> | null = null;
let pendingExpected: string | null = null;
/** A redirect-only gateway was just crossed, so the pending `replace` was the gateway's, not the page before it. */
let crossedGateway = false;

const clean = (p: string) => (p || '').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';

// Redirect-only gateway routes that immediately `replace` to a real screen. Recording them in
// the trail causes Back to bounce into the gateway and redirect right back to the same page.
const REDIRECT_ONLY_PATHS = new Set(['/billing']);

function clearRepairTimer() {
  if (repairTimer) {
    clearTimeout(repairTimer);
    repairTimer = null;
  }
  pendingExpected = null;
}

/** Called from the root layout whenever the pathname changes. */
export function recordPath(raw: string) {
  const p = clean(raw);
  if (!p || p === currentPath) return;
  if (REDIRECT_ONLY_PATHS.has(p)) {
    crossedGateway = true;
    return;
  }

  const dwell = currentSince ? Date.now() - currentSince : Number.POSITIVE_INFINITY;
  const left = currentPath;
  const wasReplace =
    !crossedGateway && replacedPath === left && Date.now() - replacedAt < REPLACE_TTL_MS && !TAB_ROOTS.test(left);
  replacedPath = null;
  crossedGateway = false;
  currentPath = p;
  currentSince = Date.now();
  if (pendingExpected && p === pendingExpected) {
    clearRepairTimer();
  }

  if (trail.length >= 2 && trail[trail.length - 2] === p) {
    trail.pop(); // the user went back
    return;
  }
  if (trail[trail.length - 1] === p) return;

  // A gateway route (`/billing` → `/admin/billing`, `/wallet`, `/complaints`)
  // takes the new page's place instead of sitting behind it. Left in, Back
  // landed on the gateway, which redirected forward again — so Back looked
  // dead. This is why the Billing Overview back button did nothing.
  if ((wasReplace || dwell < PASS_THROUGH_MS) && trail.length > 0 && trail[trail.length - 1] === left) {
    trail.pop();
  }

  trail.push(p);
  if (trail.length > MAX_TRAIL) trail.shift();
}

export const getPreviousPath = (): string | null =>
  trail.length >= 2 ? trail[trail.length - 2] : null;

const AUTH_OR_ROOT = /^\/(login|otp|no-community|pending-invitations)?$/;

type RouterLike = {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: any) => void;
};

/**
 * Go back to the page the user came from. Returns false when there is nothing to go back to
 * (the caller then applies its own parent/dashboard fallback).
 */
export function goBackToPrevious(router: RouterLike): boolean {
  const expected = getPreviousPath();
  const from = currentPath;
  if (
    !expected ||
    AUTH_OR_ROOT.test(expected) ||
    REDIRECT_ONLY_PATHS.has(expected) ||
    expected === from
  ) {
    return false;
  }

  clearRepairTimer();
  if (router.canGoBack()) router.back();
  else {
    router.replace(expected as any);
    return true;
  }

  // Repair: if the stack sent us somewhere other than where the user came from, go there.
  pendingExpected = expected;
  repairTimer = setTimeout(() => {
    const target = pendingExpected;
    clearRepairTimer();
    if (!target) return;
    if (currentPath !== target && currentPath !== from) router.replace(target as any);
    else if (currentPath === from) {
      // Back did nothing (nested stack had no earlier entry) or bounced off a gateway route.
      router.replace(target as any);
    }
  }, 450);
  return true;
}
