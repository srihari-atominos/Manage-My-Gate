/**
 * Where on screen the assistant was opened from, so it can grow out of the
 * button that was touched. Read once: opening it any other way (a deep link,
 * a header button) must not replay the last button's position.
 */
export interface LaunchOrigin {
  x: number;
  y: number;
}

let origin: LaunchOrigin | null = null;

export function setLaunchOrigin(next: LaunchOrigin) {
  origin = next;
}

export function takeLaunchOrigin(): LaunchOrigin | null {
  const current = origin;
  origin = null;
  return current;
}
