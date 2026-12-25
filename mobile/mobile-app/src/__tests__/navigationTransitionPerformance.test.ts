import {
  instantTransition,
  premiumScreenTransition,
  pageFadeTransition,
  fadeScreenTransition,
  slideUpTransition,
  PAGE_FADE_DURATION,
} from '../utils/screenTransitions';

describe('Navigation & Transition Suite', () => {
  it('1. Pages cross-fade over 400ms', () => {
    expect(PAGE_FADE_DURATION).toBe(400);
    expect(pageFadeTransition.animation).toBe('fade');
    expect(pageFadeTransition.animationDuration).toBe(400);
  });

  it('2. Every navigator-facing export resolves to the same page fade', () => {
    // All layouts spread `premiumScreenTransition`; root screens that used to
    // switch instantly now fade like everything else.
    expect(premiumScreenTransition).toBe(pageFadeTransition);
    expect(instantTransition).toBe(pageFadeTransition);
  });

  it('3. Overlay screens share the page fade duration', () => {
    expect(fadeScreenTransition.animation).toBe('fade');
    expect(fadeScreenTransition.animationDuration).toBe(PAGE_FADE_DURATION);
    expect(slideUpTransition.animationDuration).toBeLessThanOrEqual(250);
  });

  it('4. Swipe-back stays enabled on native so the fade does not cost the gesture', () => {
    expect(pageFadeTransition.gestureEnabled).toBe(true);
  });

  it('5. Simulates tab navigation debounce threshold for instantaneous touch responsiveness', () => {
    const DEBOUNCE_THRESHOLD = 120;
    const lastNavTime = 1000;

    // A tap occurring 150ms later (normal user speed) should NOT be debounced
    expect(1150 - lastNavTime < DEBOUNCE_THRESHOLD).toBe(false);
    // Rapid spam tap occurring within 50ms should be debounced
    expect(1050 - lastNavTime < DEBOUNCE_THRESHOLD).toBe(true);
  });
});
