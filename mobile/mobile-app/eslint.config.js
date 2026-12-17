/**
 * NAHOM ESLint configuration.
 *
 * Context: before this file existed the project had no linter at all, which is the root
 * cause of the design-system drift measured in NAHOM_POST_AUDIT_ANALYSIS.md (214 files
 * with hardcoded hex, two competing Button components, four token sources). Every rule in
 * NAHOM_DESIGN_SYSTEM.md was documentation only, and documentation does not hold.
 *
 * Rollout policy (see NAHOM_IMPLEMENTATION_BACKLOG.md P0-3):
 *   - Rules with a large existing baseline ship as `warn` so `npm run lint` is green and
 *     usable from day one. They are promoted to `error` per directory as the matching
 *     cleanup ticket clears it.
 *   - Rules with a zero or near-zero baseline ship as `error` immediately, so they can
 *     only ever catch a regression.
 *
 * Baselines are recorded in NAHOM_IMPLEMENTATION_BACKLOG.md P0-3 at the time of landing.
 */

const expoConfig = require('eslint-config-expo/flat');
const { defineConfig, globalIgnores } = require('eslint/config');

/** Hardcoded colour literals: `#fff`, `#ffffff`, `#ffffffff`. */
const HEX_COLOR = String.raw`Literal[value=/#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/]`;

/**
 * Physical (direction-bound) Tailwind spacing utilities. NAHOM is already 94% on the
 * logical equivalents (655 logical vs 42 physical), so this is a finishing rule.
 * Use `ms-` / `me-` / `ps-` / `pe-` instead.
 */
const PHYSICAL_SPACING = String.raw`Literal[value=/(?:^|\s)-?(?:ml|mr|pl|pr)-(?:\d|\[)/]`;

/** Direction-bound text alignment. Use `text-start` / `text-end`. */
const PHYSICAL_TEXT_ALIGN = String.raw`Literal[value=/(?:^|\s)text-(?:left|right)(?:\s|$)/]`;

module.exports = defineConfig([
  globalIgnores([
    'node_modules/**',
    'ios/**',
    'android/**',
    '.expo/**',
    'dist/**',
    'build/**',
    'coverage/**',
    'screenshots/**',
    'scripts/**',
    'plugins/**',
    // One-off codemods and harness helpers committed at the project root.
    '*.config.js',
    'jest.setup.js',
    'jest.resolver.js',
    'append.js',
    'fix-jest.js',
    'fix-tests.js',
    'parse_test.js',
    'print-jest.js',
    'update-pkg.js',
  ]),

  expoConfig,

  // ──────────────────────────────────────────────────────────────────────────────
  // NAHOM design-system rules
  // ──────────────────────────────────────────────────────────────────────────────
  {
    name: 'nahom/design-system',
    files: ['app/**/*.{ts,tsx,js,jsx}', 'components/**/*.{ts,tsx,js,jsx}', 'src/**/*.{ts,tsx,js,jsx}'],
    rules: {
      'no-restricted-syntax': [
        'warn',
        {
          selector: HEX_COLOR,
          message:
            'Hardcoded colour literal. A literal cannot respond to light/dark mode — this is the main dark-mode defect vector in NAHOM. Use a semantic NativeWind token (bg-primary, text-foreground, border-border, bg-card, bg-muted) defined in global.css / tailwind.config.js. [NAHOM P1-2]',
        },
        {
          selector: PHYSICAL_SPACING,
          message:
            'Direction-bound spacing utility. Use the logical equivalent: ms- / me- / ps- / pe-. [NAHOM P1-2]',
        },
        {
          selector: PHYSICAL_TEXT_ALIGN,
          message: 'Direction-bound text alignment. Use text-start / text-end. [NAHOM P1-2]',
        },
      ],

      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              // Hard module-resolution failure: this entry point does not exist in
              // react-native-gesture-handler 3.x (only ReanimatedSwipeable ships).
              // Importing it breaks the bundle. Baseline: 0 occurrences.
              name: 'react-native-gesture-handler/Swipeable',
              message:
                'This entry point was removed in react-native-gesture-handler 3.x and will fail to bundle. Use react-native-gesture-handler/ReanimatedSwipeable. [NAHOM P1-9]',
            },
          ],
          patterns: [
            {
              // Removed in Phase 1 (P1-1): the old `src/design-system/tokens/*` were dead
              // token sources. `lib/theme/` is the live theme module and is allowed.
              group: ['**/src/design-system/**', '@/src/design-system/**'],
              message:
                'Removed in Phase 1: these were dead token sources. Define colour in global.css (CSS variables) and consume it via semantic NativeWind classes. [NAHOM P1-1]',
            },
          ],
        },
      ],
    },
  },

  // Rules with an existing baseline ship as `warn` (see the rollout policy above).
  // Promote each back to `error` once its cleanup is done.
  {
    name: 'nahom/baseline',
    rules: {
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/static-components': 'warn',
      'react-hooks/use-memo': 'warn',
      'react/display-name': 'warn',
      'import/export': 'warn',
      // A web/DOM concern: React Native <Text> renders quotes and apostrophes as written.
      'react/no-unescaped-entities': 'off',
    },
  },

  // Known conditional hooks behind values that never change at runtime (platform and
  // environment checks). `rules-of-hooks` stays an error everywhere else.
  {
    name: 'nahom/stable-conditional-hooks',
    files: [
      'components/common/TimePicker.tsx',
      'components/ui/ScreenShell.tsx',
      'src/features/notification/hooks/usePushNotifications.ts',
    ],
    rules: { 'react-hooks/rules-of-hooks': 'warn' },
  },

  // Tests may reach for internals and fixtures that production code must not.
  {
    name: 'nahom/tests',
    files: ['**/__tests__/**/*.{ts,tsx,js,jsx}', '**/*.test.{ts,tsx,js,jsx}', 'e2e/**/*.{ts,tsx,js,jsx}'],
    languageOptions: {
      globals: Object.fromEntries(
        ['describe', 'it', 'test', 'expect', 'jest', 'beforeAll', 'beforeEach', 'afterAll', 'afterEach'].map(
          (name) => [name, 'readonly']
        )
      ),
    },
    rules: {
      // Jest resolves some internal paths that the ESLint resolver cannot.
      'import/no-unresolved': 'off',
      'no-restricted-syntax': 'off',
      'no-restricted-imports': 'off',
    },
  },
]);
