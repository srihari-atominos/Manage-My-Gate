import { storage } from '@/src/utils/storage';

const BLOCKED_RESIDENTS_KEY = 'nahom_blocked_residents';

/**
 * Retrieves the array of blocked resident/user IDs.
 */
export async function getBlockedResidentIds(): Promise<string[]> {
  try {
    const raw = await storage.getItem(BLOCKED_RESIDENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn('[blockStorage] Failed to parse blocked resident IDs:', error);
    return [];
  }
}

/**
 * Blocks a resident by adding their user ID to the persisted block list.
 * Returns the updated array of blocked user IDs.
 */
export async function blockResident(userId: string): Promise<string[]> {
  if (!userId || typeof userId !== 'string') return getBlockedResidentIds();
  const trimmed = userId.trim();
  if (!trimmed) return getBlockedResidentIds();

  const current = await getBlockedResidentIds();
  if (!current.includes(trimmed)) {
    const updated = [...current, trimmed];
    await storage.setItem(BLOCKED_RESIDENTS_KEY, JSON.stringify(updated));
    return updated;
  }
  return current;
}

/**
 * Unblocks a resident by removing their user ID from the block list.
 * Returns the updated array of blocked user IDs.
 */
export async function unblockResident(userId: string): Promise<string[]> {
  if (!userId) return getBlockedResidentIds();
  const trimmed = userId.trim();
  const current = await getBlockedResidentIds();
  const updated = current.filter((id) => id !== trimmed);
  await storage.setItem(BLOCKED_RESIDENTS_KEY, JSON.stringify(updated));
  return updated;
}

/**
 * Checks whether a specific resident/user ID is currently blocked.
 */
export async function isResidentBlocked(userId: string): Promise<boolean> {
  if (!userId) return false;
  const current = await getBlockedResidentIds();
  return current.includes(userId.trim());
}
