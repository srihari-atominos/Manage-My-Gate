/** Removes invite/handoff tokens, query strings and JWTs from app crash reports before logging. */
export const scrubSecrets = (value) =>
  typeof value !== 'string'
    ? value
    : value
        .replace(/(\/invite\/(?:(?:app|web|handoff)\/)?)(?!(?:app|web|handoff)\b)[^/?#\s):]+/gi, '$1[REDACTED]')
        .replace(/\?[\w.[\]-]+=[^\s):]*/g, '')
        .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[REDACTED]');
