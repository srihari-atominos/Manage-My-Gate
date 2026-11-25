import { hasAiConsent, grantAiConsent, revokeAiConsent } from '../utils/aiConsent';

jest.mock('@/src/utils/storage', () => {
  const store: Record<string, string> = {};
  return {
    storage: {
      getItem: jest.fn(async (k: string) => (k in store ? store[k] : null)),
      setItem: jest.fn(async (k: string, v: string) => { store[k] = v; }),
      removeItem: jest.fn(async (k: string) => { delete store[k]; }),
    },
  };
});

describe('AI assistant consent (Guideline 5.1.2(i))', () => {
  it('is not granted by default, can be granted, and can be revoked', async () => {
    expect(await hasAiConsent()).toBe(false);
    await grantAiConsent();
    expect(await hasAiConsent()).toBe(true);
    await revokeAiConsent();
    expect(await hasAiConsent()).toBe(false);
  });
});
