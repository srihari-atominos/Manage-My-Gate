import { rootReducer } from '@/src/store/store';

const user = { _id: 'u1', role: 'Community Admin', activeOrgId: 'org1', orgId: 'org1' };
const withDues = () => {
  const start: any = rootReducer(undefined, { type: '@@init' });
  return {
    ...start,
    auth: { ...start.auth, user, isInitialized: true },
    billing: { ...start.billing, activeDues: { ...start.billing.activeDues, totalPortfolioDue: 7000 } },
  } as any;
};
const switched = (arg: any, nextUser: any = user) => ({
  type: 'auth/switchWorkspaceContext/fulfilled',
  payload: { user: nextUser },
  meta: { arg },
});

describe('dues after a workspace context refresh', () => {
  it('keeps the amount due when the community has not changed (reconnect)', () => {
    const next: any = rootReducer(withDues(), switched({}));
    expect(next.billing.activeDues.totalPortfolioDue).toBe(7000);
  });

  it.each([
    ['community', { targetOrgId: 'org2' }, { ...user, activeOrgId: 'org2', orgId: 'org2' }],
    ['villa', { targetVillaId: 'v2' }, user],
    ['role', { targetRole: 'Resident' }, { ...user, role: 'Resident' }],
  ])('clears the amount due on a real %s switch', (_name, arg, nextUser) => {
    const next: any = rootReducer(withDues(), switched(arg, nextUser));
    expect(next.billing.activeDues.totalPortfolioDue).toBe(0);
  });
});
