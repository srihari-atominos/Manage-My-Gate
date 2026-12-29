import { getApiBaseUrl } from './apiClient';
import { markServerReachable } from './networkStatus';

const CHECK_TIMEOUT_MS = 8000;
/** What a proxy says when the server behind it is down. Any other answer comes from the server itself. */
const GATEWAY_ERRORS = [502, 503, 504];

/** Asks the server for any answer at all. Clears the connection notice when there is one. */
export async function checkServer(): Promise<boolean> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), CHECK_TIMEOUT_MS);
  try {
    // Not through apiClient: a slow answer there would replace the notice with a different one.
    const res = await fetch(`${getApiBaseUrl()}/health?at=${Date.now()}`, { signal: abort.signal });
    if (GATEWAY_ERRORS.includes(res.status)) return false;
    markServerReachable();
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
