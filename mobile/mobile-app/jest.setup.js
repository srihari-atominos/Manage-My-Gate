require('react-native-gesture-handler/jestSetup');

jest.mock('expo-modules-core', () => {
  const actual = jest.requireActual('expo-modules-core');
  return {
    ...actual,
    requireNativeModule: jest.fn((name) => {
      if (name === 'ExpoFetchModule') {
        return {
          NativeResponse: class NativeResponse {},
          NativeRequest: class NativeRequest {},
        };
      }
      return {};
    }),
  };
});

// expo-crypto's native AES classes cannot load under jest (it fails with "Super expression must either be
// null or a function"). The app only uses randomUUID, so provide a unique-per-call stand-in.
let mockUuidCounter = 0;
jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => {
    mockUuidCounter += 1;
    return `00000000-0000-4000-8000-${String(mockUuidCounter).padStart(12, '0')}`;
  }),
}));

// Global Mocks for Jest environment
jest.mock('react-native-worklets', () => ({
  __esModule: true,
  toggleSlowAnimationsOnUIRuntime: jest.fn(),
  isWorkletFunction: jest.fn(() => false),
  createWorkletRuntime: jest.fn(),
  runOnJS: jest.fn((fn) => fn),
  runOnUI: jest.fn((fn) => fn),
  runOnUISync: jest.fn((fn) => fn),
  scheduleOnUI: jest.fn((fn) => fn),
  createSerializable: jest.fn((val) => val),
  createSynchronizable: jest.fn((val) => val),
  createShareable: jest.fn((val) => val),
  isSynchronizable: jest.fn(() => false),
  isShareable: jest.fn(() => false),
  makeShareable: jest.fn((val) => val),
  makeShareableCloneRecursive: jest.fn((val) => val),
  serializableMappingCache: new Map(),
  makeMutable: jest.fn((val) => ({ value: val })),
}));
// Reanimated 4 is loaded through `./jest.resolver.js`, which forces its web (plain JS)
// implementations under Jest. That is what makes `react-native-reanimated/mock` loadable
// here: previously it pulled in `initializers.native.ts` and threw
// "[Reanimated] `setCSSEventHandler` is not available in JSReanimated.".
// The overrides below keep animation callbacks synchronous so tests can assert on
// post-animation state without timers.
jest.mock('react-native-reanimated', () => {
  const Reanimated = require('react-native-reanimated/mock');
  return {
    ...Reanimated,
    withTiming: (toValue, _, cb) => {
      if (cb) cb(true);
      return toValue;
    },
    withSpring: (toValue, _, cb) => {
      if (cb) cb(true);
      return toValue;
    },
    useReducedMotion: jest.fn(() => false),
  };
});

jest.mock('expo-constants', () => ({
  expoConfig: {
    extra: {
      apiUrl: 'http://localhost:5002/api/v1',
    },
  },
}));

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  getItemAsync: jest.fn().mockResolvedValue('mock-secure-token'),
  setItemAsync: jest.fn().mockResolvedValue(true),
  deleteItemAsync: jest.fn().mockResolvedValue(true),
}));

jest.mock('burnt', () => ({
  toast: jest.fn(),
  alert: jest.fn(),
}));

jest.mock('lucide-react-native', () => {
  const MockIcon = () => null;
  return new Proxy({}, { get: () => MockIcon });
});

// WebView (payment checkout page) is native; screens that can open checkout render it.
jest.mock('react-native-webview', () => ({ WebView: () => null, default: () => null }));

// expo-file-system's File/Directory/Paths extend native classes that don't exist under Jest;
// importing it un-mocked throws "Super expression must either be null or a function".
// Individual tests can still jest.mock() it with their own behaviour.
jest.mock('expo-file-system', () => {
  class File {
    constructor(...parts) { this.uri = parts.map((p) => (p && p.uri) || String(p)).join('/'); this.exists = false; }
    create() {} write() {} delete() {} text() { return Promise.resolve(''); } base64() { return Promise.resolve(''); }
  }
  class Directory {
    constructor(...parts) { this.uri = parts.map((p) => (p && p.uri) || String(p)).join('/'); this.exists = true; }
    create() {} delete() {}
  }
  return { File, Directory, Paths: { cache: new Directory('cache'), document: new Directory('document') } };
});
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  documentDirectory: 'file:///document/',
  EncodingType: { Base64: 'base64', UTF8: 'utf8' },
  writeAsStringAsync: jest.fn().mockResolvedValue(undefined),
  readAsStringAsync: jest.fn().mockResolvedValue(''),
  deleteAsync: jest.fn().mockResolvedValue(undefined),
  getInfoAsync: jest.fn().mockResolvedValue({ exists: false }),
  downloadAsync: jest.fn().mockResolvedValue({ uri: 'file:///cache/download' }),
}));


jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => '10000000-1000-4000-8000-100000000000'),
  getRandomBytes: jest.fn(() => new Uint8Array(16)),
  getRandomBytesAsync: jest.fn().mockResolvedValue(new Uint8Array(16)),
  digestStringAsync: jest.fn().mockResolvedValue('mock-hash'),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  CryptoEncoding: { HEX: 'hex', BASE64: 'base64' },
}));

jest.mock('expo-router', () => ({ useRouter: jest.fn(() => ({ push: jest.fn(), back: jest.fn(), navigate: jest.fn(), replace: jest.fn() })), useLocalSearchParams: jest.fn(() => ({})), usePathname: jest.fn(() => ''), Link: 'Link' }));

// Native safe-area providers are unavailable in Jest; use inert host elements and stable zero insets.
// Keeping this factory free of React Native components avoids NativeWind's transform in Jest.
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: 'MockSafeAreaProvider',
  SafeAreaView: 'MockSafeAreaView',
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 0, height: 0 }),
  initialWindowMetrics: { frame: { x: 0, y: 0, width: 0, height: 0 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } },
}));
// Expo 57 no longer exposes these Metro overlay internals as importable modules.
jest.mock('@expo/metro-runtime/src/error-overlay/Data/LogContext', () => {
  const React = require('react');
  const LogContext = React.createContext({ selectedLogIndex: 0, isDisabled: false, logs: [] });
  return { LogContext, useLogs: () => React.useContext(LogContext) };
}, { virtual: true });
jest.mock('@expo/metro-runtime/src/error-overlay/Data/LogBoxLog', () => ({
  LogBoxLog: class LogBoxLog { constructor(value) { Object.assign(this, value); } },
}), { virtual: true });
