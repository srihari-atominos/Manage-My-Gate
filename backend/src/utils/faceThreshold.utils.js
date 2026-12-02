import logger from './logger.utils.js';

/**
 * Reads a cosine-similarity setting from the first env var that is set. A value that isn't a number
 * inside [min, 1) is ignored: comparing a score against NaN would otherwise let any face match.
 */
export function readSimilaritySetting(envNames, fallback, { min = 0.2 } = {}) {
  const name = envNames.find((candidate) => process.env[candidate]);
  if (!name) return fallback;

  const value = Number(process.env[name]);
  if (Number.isFinite(value) && value >= min && value < 1) return value;

  logger.warn(`[FaceConfig] Ignoring invalid ${name}="${process.env[name]}"; using ${fallback}.`);
  return fallback;
}
