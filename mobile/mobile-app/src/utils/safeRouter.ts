import { useMemo } from 'react';
import { useRouter as useExpoRouter } from 'expo-router';
import { markReplace } from './navTrail';
import { resolvePersonaHref } from '@/src/features/persona/personaRoutes';

/**
 * Drop-in replacement for expo-router's useRouter that swallows accidental repeats.
 *
 * Tapping a feature two or three times quickly used to push the same screen two or three
 * times, so Back had to be pressed the same number of times. Identical push/navigate/replace
 * calls inside GUARD_MS are now ignored, and a second Back inside BACK_GUARD_MS is ignored so
 * a double tap cannot skip a screen.
 */
const GUARD_MS = 800;
const BACK_GUARD_MS = 250;

let lastKey = '';
let lastAt = 0;
let lastBackAt = 0;

const isTest = typeof process !== 'undefined' && !!process.env?.JEST_WORKER_ID;

const keyFor = (kind: string, href: unknown) => {
  try {
    return `${kind}:${typeof href === 'string' ? href : JSON.stringify(href)}`;
  } catch {
    return `${kind}:?`;
  }
};

export function useRouter() {
  const router = useExpoRouter();
  return useMemo(() => {
    if (isTest) return router;
    const guard =
      (kind: 'push' | 'navigate' | 'replace') =>
      (target: any, ...rest: any[]) => {
        const href = resolvePersonaHref(target);
        // Keyed on what was asked for: a rewritten link can carry a timestamp.
        const key = keyFor(kind, target);
        const now = Date.now();
        if (key === lastKey && now - lastAt < GUARD_MS) return undefined;
        lastKey = key;
        lastAt = now;
        // The trail has to know a replace from a push: a replaced page is gone
        // from history, so Back must not try to return to it.
        if (kind === 'replace') markReplace();
        return (router as any)[kind](href, ...rest);
      };
    return {
      ...router,
      push: guard('push'),
      navigate: guard('navigate'),
      replace: guard('replace'),
      prefetch: (target: any, ...rest: any[]) => (router as any).prefetch(resolvePersonaHref(target), ...rest),
      back: () => {
        const now = Date.now();
        if (now - lastBackAt < BACK_GUARD_MS) return;
        lastBackAt = now;
        router.back();
      },
    } as typeof router;
  }, [router]);
}

export default useRouter;
