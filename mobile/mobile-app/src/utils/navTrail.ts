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

const clean = (p: string) => (p || '').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';

/** Called from the root layout whenever the pathname changes. */
export function recordPath(raw: string) {
  const p = clean(raw);
  if (!p || p === currentPath) return;
  currentPath = p;
  if (trail.length >= 2 && trail[trail.length - 2] === p) {
    trail.pop(); // the user went back
  } else if (trail[trail.length - 1] !== p) {
    trail.push(p);
    if (trail.length > MAX_TRAIL) trail.shift();
  }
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
  if (!expected || AUTH_OR_ROOT.test(expected) || expected === from) return false;

  if (router.canGoBack()) router.back();
  else {
    router.replace(expected as any);
    return true;
  }

  // Repair: if the stack sent us somewhere other than where the user came from, go there.
  setTimeout(() => {
    if (currentPath !== expected && currentPath !== from) router.replace(expected as any);
    else if (currentPath === from) {
      // Back did nothing (nested stack had no earlier entry).
      router.replace(expected as any);
    }
  }, 450);
  return true;
}
