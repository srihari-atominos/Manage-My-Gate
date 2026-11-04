import {
  getBlockedResidentIds,
  blockResident,
  unblockResident,
  isResidentBlocked,
} from '../utils/blockStorage';
import { storage } from '@/src/utils/storage';

jest.mock('@/src/utils/storage', () => {
  let mockStore: Record<string, string> = {};
  return {
    storage: {
      getItem: jest.fn(async (key: string) => mockStore[key] || null),
      setItem: jest.fn(async (key: string, value: string) => {
        mockStore[key] = value;
      }),
      _reset: () => {
        mockStore = {};
      },
    },
  };
});

describe('blockStorage (Apple Guideline 1.2 Compliance)', () => {
  beforeEach(() => {
    (storage as any)._reset();
    jest.clearAllMocks();
  });

  it('returns an empty array when no residents are blocked', async () => {
    const list = await getBlockedResidentIds();
    expect(list).toEqual([]);
  });

  it('successfully blocks a resident and persists the list', async () => {
    const result = await blockResident('user_123');
    expect(result).toContain('user_123');
    expect(await isResidentBlocked('user_123')).toBe(true);
  });

  it('does not duplicate user IDs when blocking the same user twice', async () => {
    await blockResident('user_abc');
    const result = await blockResident('user_abc');
    expect(result.filter((id) => id === 'user_abc').length).toBe(1);
  });

  it('successfully unblocks a previously blocked resident', async () => {
    await blockResident('user_xyz');
    expect(await isResidentBlocked('user_xyz')).toBe(true);

    const updated = await unblockResident('user_xyz');
    expect(updated).not.toContain('user_xyz');
    expect(await isResidentBlocked('user_xyz')).toBe(false);
  });

  it('handles invalid or empty user IDs gracefully', async () => {
    const result = await blockResident('');
    expect(result).toEqual([]);
    expect(await isResidentBlocked('')).toBe(false);
  });
});
