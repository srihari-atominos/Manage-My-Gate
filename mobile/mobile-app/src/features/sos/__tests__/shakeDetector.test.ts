import { createShakeDetector, DEFAULT_SHAKE_CONFIG } from '../shakeDetector';

// A hard jolt: 3 g net along one axis (magnitude 4 g, gravity 1 g)
const jolt = (detect: ReturnType<typeof createShakeDetector>, at: number, sign = 1) => detect(sign * 4, 0, 0, at);

describe('shake detector', () => {
  it('recognises several hard jolts inside the window', () => {
    const detect = createShakeDetector();
    expect(jolt(detect, 0)).toBe(false);
    expect(jolt(detect, 200, -1)).toBe(false);
    expect(jolt(detect, 400)).toBe(false);
    expect(jolt(detect, 600, -1)).toBe(true);
  });

  it('ignores a phone lying still or carried gently', () => {
    const detect = createShakeDetector();
    for (let t = 0; t < 5000; t += 80) {
      expect(detect(0, 0, 1.05, t)).toBe(false); // resting, slight noise
      expect(detect(0.3, 0.2, 1.3, t + 1)).toBe(false); // walking
    }
  });

  it('does not fire for jolts that are too far apart', () => {
    const detect = createShakeDetector();
    const results = [0, 1000, 2000, 3000, 4000].map((t) => jolt(detect, t));
    expect(results.every((r) => r === false)).toBe(true);
  });

  it('counts one long swing only once (samples closer than the minimum gap)', () => {
    const detect = createShakeDetector();
    const gap = DEFAULT_SHAKE_CONFIG.minGapMs;
    const results = [0, 20, 40, 60, 80].map((t) => jolt(detect, t));
    expect(gap).toBeGreaterThan(80);
    expect(results.every((r) => r === false)).toBe(true);
  });

  it('can trigger again after a recognised shake', () => {
    const detect = createShakeDetector();
    [0, 200, 400].forEach((t) => jolt(detect, t));
    expect(jolt(detect, 600)).toBe(true);
    [5000, 5200, 5400].forEach((t) => jolt(detect, t));
    expect(jolt(detect, 5600)).toBe(true);
  });
});
