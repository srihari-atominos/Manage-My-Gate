import test from 'node:test';
import assert from 'node:assert/strict';
import { ErrorAlertTransport } from '../src/utils/errorAlert.utils.js';
import { scrubSecrets } from '../src/utils/clientErrorScrub.utils.js';

test('alerts are limited to one per window and count what was skipped', () => {
  let time = 0;
  const mails = [];
  const transport = new ErrorAlertTransport({
    to: 'ops@example.com',
    now: () => time,
    send: (to, subject, html) => mails.push({ to, subject, html }),
  });
  const log = (message) => transport.log({ level: 'error', message }, () => {});

  log('<first>');
  log('second');
  log('third');
  assert.equal(mails.length, 1);
  assert.ok(mails[0].html.includes('&lt;first&gt;'));

  time = 15 * 60 * 1000;
  log('later');
  assert.equal(mails.length, 2);
  assert.ok(mails[1].html.includes('2 more error(s)'));
});

test('crash reports are scrubbed of tokens', () => {
  assert.equal(scrubSecrets('/invite/abc123'), '/invite/[REDACTED]');
  assert.equal(scrubSecrets('/invite/app/abc123'), '/invite/app/[REDACTED]');
  assert.equal(scrubSecrets('/invite/handoff/abc123'), '/invite/handoff/[REDACTED]');
  assert.equal(scrubSecrets('at f (https://x.test/a.js?token=abc:1:2)'), 'at f (https://x.test/a.js:1:2)');
  assert.equal(scrubSecrets('bad eyJa.eyJb.sig'), 'bad [REDACTED]');
  assert.equal(scrubSecrets("Cannot read 'a?.b' of /visitor/history"), "Cannot read 'a?.b' of /visitor/history");
});
