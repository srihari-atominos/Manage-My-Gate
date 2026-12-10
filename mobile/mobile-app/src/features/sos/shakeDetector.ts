/**
 * Pure shake detection over accelerometer samples (in g). A deliberate shake is several hard direction
 * changes inside a short window; one bump, a pocket jostle or a step does not reach that.
 */
export interface ShakeConfig {
  /** Net acceleration (g, gravity removed) that counts as one hard jolt. */
  threshold: number;
  /** Jolts needed ... */
  requiredJolts: number;
  /** ... within this many milliseconds. */
  windowMs: number;
  /** Minimum gap between two jolts, so one long swing is not counted twice. */
  minGapMs: number;
}

export const DEFAULT_SHAKE_CONFIG: ShakeConfig = {
  threshold: 1.9,
  requiredJolts: 4,
  windowMs: 1500,
  minGapMs: 120,
};

export const createShakeDetector = (config: ShakeConfig = DEFAULT_SHAKE_CONFIG) => {
  let jolts: number[] = [];

  /** Feed one sample; returns true when a shake has just been recognised. */
  return (x: number, y: number, z: number, now: number): boolean => {
    const magnitude = Math.sqrt(x * x + y * y + z * z);
    const net = Math.abs(magnitude - 1); // 1 g is gravity at rest
    if (net < config.threshold) return false;

    const last = jolts[jolts.length - 1];
    if (last !== undefined && now - last < config.minGapMs) return false;

    jolts.push(now);
    jolts = jolts.filter((t) => now - t <= config.windowMs);
    if (jolts.length >= config.requiredJolts) {
      jolts = [];
      return true;
    }
    return false;
  };
};
