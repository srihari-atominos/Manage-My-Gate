// The few chai assertions these tests use, on top of Node's own assert.
import nodeAssert from 'node:assert';

export const assert = {
  equal: (actual, expected, message) => nodeAssert.equal(actual, expected, message),
  notEqual: (actual, expected, message) => nodeAssert.notEqual(actual, expected, message),
  ok: (value, message) => nodeAssert.ok(value, message),
  include: (haystack, needle, message) =>
    nodeAssert.ok(haystack != null && haystack.includes(needle), message || `expected ${JSON.stringify(haystack)} to include ${JSON.stringify(needle)}`),
};
