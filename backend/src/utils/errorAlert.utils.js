import winston from 'winston';

/**
 * Emails ERROR_ALERT_EMAIL when something is logged at `error` level (5xx responses, uncaught
 * exceptions, fatal app crashes). At most one mail per window; errors in between are counted and
 * reported in the next one, so a failing loop (or a failing mail server) cannot flood the inbox.
 * Off when ERROR_ALERT_EMAIL is not set.
 */
const WINDOW_MS = 15 * 60 * 1000;

const escape = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const sendByEmail = async (to, subject, html) => {
  // Imported lazily: email.utils imports the logger, which imports this file.
  const { sendEmail } = await import('./email.utils.js');
  return sendEmail(null, to, subject, html);
};

export class ErrorAlertTransport extends winston.Transport {
  constructor({ to, send = sendByEmail, now = Date.now } = {}) {
    super({ level: 'error' });
    this.to = to;
    this.send = send;
    this.now = now;
    this.lastSentAt = -Infinity;
    this.skipped = 0;
  }

  log(info, callback) {
    callback();
    const at = this.now();
    if (at - this.lastSentAt < WINDOW_MS) {
      this.skipped += 1;
      return;
    }
    const skipped = this.skipped;
    this.lastSentAt = at;
    this.skipped = 0;

    const { level, message, ...details } = info;
    const subject = `[Nahom ${process.env.NODE_ENV || 'development'}] ${String(message).replace(/\s+/g, ' ').slice(0, 120)}`;
    const html =
      `<p><b>${escape(message)}</b></p>` +
      (skipped ? `<p>${skipped} more error(s) were logged since the last alert.</p>` : '') +
      `<pre>${escape(JSON.stringify(details, null, 2).slice(0, 6000))}</pre>`;

    Promise.resolve(this.send(this.to, subject, html)).catch(() => {});
  }
}
