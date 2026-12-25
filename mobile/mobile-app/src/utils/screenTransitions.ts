/**
 * Screen Transition Animations
 *
 * Every navigator in the app spreads one of these into its Stack
 * `screenOptions`, so transition feel is set in this file and nowhere else.
 *
 * The app-wide default is a soft 400ms cross-fade: pages dissolve into one
 * another instead of sliding, which keeps the shared header band and the global
 * bottom navigation bar visually still while only the page content changes.
 */
import { Platform } from 'react-native';

/** How long a page cross-fade runs, in ms. */
export const PAGE_FADE_DURATION = 400;

/**
 * The app-wide page transition: a smooth 400ms cross-fade.
 *
 * Fading rather than sliding means the persistent chrome (header band, bottom
 * nav) does not appear to travel with the page, and a screen that opens on a
 * skeleton dissolves into its loaded content without a lateral jump.
 */
export const pageFadeTransition: any = Platform.select({
  ios: {
    animation: 'fade',
    animationDuration: PAGE_FADE_DURATION,
    gestureEnabled: true,
    gestureDirection: 'horizontal',
    fullScreenGestureEnabled: true,
  },
  android: {
    animation: 'fade',
    animationDuration: PAGE_FADE_DURATION,
    gestureEnabled: true,
    gestureDirection: 'horizontal',
  },
  web: {
    animation: 'fade',
    animationDuration: PAGE_FADE_DURATION,
    gestureEnabled: false,
  },
  default: {
    animation: 'fade',
    animationDuration: PAGE_FADE_DURATION,
    gestureEnabled: true,
  },
}) as any;

/**
 * Kept as the name every navigator already imports. It now resolves to the
 * shared 400ms cross-fade above.
 */
export const premiumScreenTransition: any = pageFadeTransition;

/**
 * Fade for modal-like or overlay screens. Same curve and duration as a page so
 * overlays and pages feel like one system.
 */
export const fadeScreenTransition: any = {
  animation: 'fade',
  gestureEnabled: true,
  animationDuration: PAGE_FADE_DURATION,
};

/**
 * Slide-up transition for bottom-sheet-style screens.
 */
export const slideUpTransition: any = {
  animation: 'slide_from_bottom',
  gestureEnabled: true,
  gestureDirection: 'vertical',
  animationDuration: 220,
};

/**
 * Previously "no animation", used for tab-style switches between the dashboard
 * and its sibling root screens. Those now cross-fade with every other page so
 * the whole app transitions alike; the export stays for call sites.
 */
export const instantTransition: any = pageFadeTransition;
