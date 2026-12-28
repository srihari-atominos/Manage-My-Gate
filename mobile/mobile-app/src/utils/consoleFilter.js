import { LogBox, Platform } from 'react-native';

const IGNORED_WARNINGS = [
  'Listening to push token changes is not yet fully supported on web',
  'props.pointerEvents is deprecated. Use style.pointerEvents',
  '"shadow*" style props are deprecated. Use "boxShadow"',
  'Unknown event handler property',
  'TouchableMixin is deprecated. Please use Pressable.',
  'Animated: `useNativeDriver` is not supported',
  'Reduced motion setting is enabled on this device',
  '[Reanimated] Reading from `value` during component render',
  '[Reanimated] Writing to `value` during component render',
  'Password field is not contained in a form',
  "The action 'GO_BACK' was not handled by any navigator",
  "The action 'ROUTE_NAMES_CHANGED'",
  'ImageBackground is deprecated and will be removed in a future release',
  'Linking found multiple possible URI schemes in your Expo config',
  '[Reanimated] Dependencies should only be used on the web',
  'ExpoNotificationChannelManager.setNotificationChannelAsync',
  'cannot contain a nested <button>',
  'validateDOMNesting',
  'Download the React DevTools for a better development experience',
  'Added non-passive event listener to a scroll-blocking',
  'Expected static flag was missing',
  // React Native internal: a native-driven Animated value reports a change after its JS listener
  // was removed (usually during unmount). Dev-only, harmless, and not raised by app code.
  'Sending `onAnimatedValueUpdate` with no listeners registered',
  // NativeWind runtime (react-native-css-interop): a Dimensions "change" event can fire
  // between a component's render and its mount commit, so the library's viewport observable
  // dispatches a useReducer update against a fiber React has not mounted yet. The update is
  // still applied on mount — dev-only noise, not raised by app code, and unchanged in
  // react-native-css-interop 0.2.7 (verified byte-identical), so there is nothing to upgrade to.
  "Can't perform a React state update on a component that hasn't mounted yet",
  // Expo Go only: push notifications need a development build. The app already
  // degrades gracefully, and the banner covers the bottom navigation on every
  // launch, which makes the simulator unusable for visual checks.
  'expo-notifications: Android Push notifications (remote notifications) functionality',
  '`expo-notifications` functionality is not fully supported in Expo Go',
];

LogBox.ignoreLogs(IGNORED_WARNINGS);

// On the web, react-native's LogBox does nothing: the red error overlay belongs to Expo's own log box,
// which has a separate ignore list. Without this the warnings above still pop up in the browser.
if (Platform.OS === 'web') {
  try {
    require('@expo/log-box/LogBox').default.ignoreLogs(IGNORED_WARNINGS);
  } catch {
    // Not present in this build: the console filters below still apply.
  }
}

const originalConsoleWarn = console.warn;
console.warn = (...args) => {
  const fullMessage = args.map((a) => (typeof a === 'string' ? a : '')).join(' ');
  if (fullMessage && IGNORED_WARNINGS.some((w) => fullMessage.includes(w))) return;
  originalConsoleWarn(...args);
};

const originalConsoleInfo = console.info;
console.info = (...args) => {
  const fullMessage = args.map((a) => (typeof a === 'string' ? a : '')).join(' ');
  if (fullMessage && IGNORED_WARNINGS.some((w) => fullMessage.includes(w))) return;
  originalConsoleInfo(...args);
};

const originalConsoleError = console.error;
console.error = (...args) => {
  const fullMessage = args.map((a) => (typeof a === 'string' ? a : '')).join(' ');
  if (fullMessage && IGNORED_WARNINGS.some((w) => fullMessage.includes(w))) return;
  originalConsoleError(...args);
};
