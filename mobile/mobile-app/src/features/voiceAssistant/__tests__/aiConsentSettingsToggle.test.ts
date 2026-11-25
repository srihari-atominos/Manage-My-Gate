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

describe('AI Assistant Data Sharing Setting Toggle', () => {
  it('starts in ungranted/off state', async () => {
    expect(await hasAiConsent()).toBe(false);
  });

  it('can be enabled via consent modal action', async () => {
    await grantAiConsent();
    expect(await hasAiConsent()).toBe(true);
  });

  it('can be revoked/withdrawn from settings', async () => {
    await revokeAiConsent();
    expect(await hasAiConsent()).toBe(false);
  });
});
