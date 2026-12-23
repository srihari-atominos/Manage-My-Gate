import {
  applyGateRosterResponse,
  lookupOfflineGatePass,
  __clearGateRosterMemoryForTests,
} from '../offline/gateRosterCache';

jest.mock('@/src/utils/storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

describe('gateRosterCache offline delta sync and lookup', () => {
  beforeEach(() => {
    __clearGateRosterMemoryForTests();
  });

  it('caches full roster and resolves pass by 6-digit code', async () => {
    await applyGateRosterResponse('org-1', {
      generatedAt: '2026-12-21T06:00:00.000Z',
      delta: false,
      passes: [
        {
          passId: 'pass-1',
          codes: ['449373'],
          passType: 'GUEST',
          status: 'ACTIVE',
          visitorName: 'Aarav',
          validity: {
            startDate: '2026-12-21T00:00:00.000Z',
            endDate: '2026-12-22T00:00:00.000Z',
          },
        },
      ],
    });

    const hit = await lookupOfflineGatePass('org-1', '449373', Date.parse('2026-12-21T10:00:00.000Z'));
    expect(hit?.passId).toBe('pass-1');
    expect(hit?.visitorName).toBe('Aarav');
  });

  it('applies delta updates and removes revoked passes', async () => {
    await applyGateRosterResponse('org-1', {
      generatedAt: '2026-12-21T06:00:00.000Z',
      delta: false,
      passes: [
        { passId: 'pass-1', codes: ['111111'], passType: 'GUEST', status: 'ACTIVE' },
        { passId: 'pass-2', codes: ['222222'], passType: 'DELIVERY', status: 'ACTIVE' },
      ],
    });

    await applyGateRosterResponse('org-1', {
      generatedAt: '2026-12-21T06:05:00.000Z',
      delta: true,
      removedPassIds: ['pass-1'],
      passes: [
        { passId: 'pass-3', codes: ['333333'], passType: 'CAB', status: 'ACTIVE' },
      ],
    });

    expect(await lookupOfflineGatePass('org-1', '111111')).toBeNull();
    expect((await lookupOfflineGatePass('org-1', '222222'))?.passId).toBe('pass-2');
    expect((await lookupOfflineGatePass('org-1', '333333'))?.passId).toBe('pass-3');
  });

  it('rejects expired cached passes', async () => {
    await applyGateRosterResponse('org-1', {
      generatedAt: '2026-12-21T06:00:00.000Z',
      delta: false,
      passes: [
        {
          passId: 'pass-exp',
          codes: ['999999'],
          passType: 'GUEST',
          status: 'ACTIVE',
          validity: { endDate: '2026-12-21T08:00:00.000Z' },
        },
      ],
    });

    expect(await lookupOfflineGatePass('org-1', '999999', Date.parse('2026-12-21T09:00:00.000Z'))).toBeNull();
  });
});
