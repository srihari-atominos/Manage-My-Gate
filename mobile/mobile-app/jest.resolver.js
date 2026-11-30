/**
 * Composed Jest module resolver.
 *
 * Two resolvers need to apply at once and neither can simply replace the other:
 *
 *  1. `@react-native/jest-preset/jest/resolver` — the resolver `jest-expo` installs by
 *     default. It strips `react-native`'s `exports` map so Jest can resolve and mock
 *     react-native subpaths. Dropping it breaks react-native resolution.
 *
 *  2. `react-native-reanimated/jest/resolver` — ships with Reanimated 4. It filters the
 *     `.native` extensions for Reanimated and `react-native-worklets` internals so Jest
 *     loads their web (plain JS) implementations instead. Without it, requiring
 *     Reanimated pulls in `initializers.native.ts`, which calls
 *     `initializeReanimatedModule()` -> `setCSSEventHandler()` and throws
 *     "[Reanimated] `setCSSEventHandler` is not available in JSReanimated.",
 *     failing every suite that transitively imports Reanimated.
 *
 * Reanimated's resolver performs its extension filtering and then delegates to
 * `options.defaultResolver`, so we hand it a `defaultResolver` that routes through the
 * React Native resolver before reaching Jest's real one. Both behaviours then apply, and
 * we keep using Reanimated's own module list rather than duplicating it here (so it stays
 * correct as Reanimated is upgraded).
 */

'use strict';

const reanimatedResolver = require('react-native-reanimated/jest/resolver');
const reactNativeResolver = require('@react-native/jest-preset/jest/resolver');

/** @type {import('jest-resolve').SyncResolver} */
module.exports = (request, options) =>
  reanimatedResolver(request, {
    ...options,
    // Reanimated calls this after filtering `extensions`; preserve whatever it passes and
    // finish resolution through React Native's resolver, then Jest's default.
    defaultResolver: (innerRequest, innerOptions) =>
      reactNativeResolver(innerRequest, {
        ...innerOptions,
        defaultResolver: options.defaultResolver,
      }),
  });
