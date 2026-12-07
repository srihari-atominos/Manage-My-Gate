import { resolveProviderOptions, getConfiguredProviderNames } from '../utils/configuredProviders';
import { MOCK_CAB_PROVIDERS, MOCK_DELIVERY_PARTNERS } from '../mocks/visitorMocks';

const cab = (user: any) =>
  resolveProviderOptions(user, 'cabAuto', MOCK_CAB_PROVIDERS, (id, label) => ({ id, label, icon: 'Car' }));
const delivery = (user: any) =>
  resolveProviderOptions(user, 'delivery', MOCK_DELIVERY_PARTNERS, (id, label) => ({ id, label, color: '#6b7280' }));

const resident = (visitorConfig: any, extra: any = {}) => ({
  permissions: ['visitor:resident'],
  visitorConfig,
  ...extra,
});

describe('configured visitor providers', () => {
  it('shows every built-in provider when the role has none configured', () => {
    expect(cab(resident({ residentPass: { cabAuto: { enabled: true, providers: [] } } }))).toEqual(MOCK_CAB_PROVIDERS);
    expect(delivery(resident(undefined))).toEqual(MOCK_DELIVERY_PARTNERS);
    expect(cab(null)).toEqual(MOCK_CAB_PROVIDERS);
  });

  it('limits cab / auto choices to the configured providers, keeping custom names', () => {
    const user = resident({ residentPass: { cabAuto: { enabled: true, providers: ['Uber', 'ollama'] } } });
    expect(cab(user).map((p) => p.id)).toEqual(['uber', 'ollama']);
    expect(cab(user)[1].label).toBe('ollama');
  });

  it('applies the configured list to delivery as well, matching built-ins by id', () => {
    const user = resident({ residentPass: { delivery: { enabled: true, providers: ['Swiggy', 'DTDC'] } } });
    const options = delivery(user);
    expect(options.map((p) => p.id)).toEqual(['swiggy', 'dtdc']);
    expect(options[0].color).toBe('#fc8019');
  });

  it('never offers the generic Other entry on a restricted list and drops duplicates', () => {
    const user = resident({ residentPass: { cabAuto: { providers: ['Ola', 'ola', ' OLA '] } } });
    const ids = cab(user).map((p) => p.id);
    expect(ids).toEqual(['ola']);
    expect(ids).not.toContain('other');
  });

  it('a manager with only Resident Pass providers set still gets them (the reported Community Admin case)', () => {
    const admin = {
      permissions: ['visitor:admin', 'visitor:resident'],
      visitorConfig: {
        residentPass: { cabAuto: { enabled: true, providers: ['Uber', 'ollama', 'Red Taxi'] } },
        communityPass: { cabAuto: { enabled: true, providers: [] } },
      },
    };
    expect(cab(admin).map((p) => p.id)).toEqual(['uber', 'ollama', 'red_taxi']);
  });

  it('a resident is never limited by the community pass list', () => {
    const user = resident({ communityPass: { cabAuto: { providers: ['Rapido'] } } });
    expect(cab(user)).toEqual(MOCK_CAB_PROVIDERS);
  });

  it('managers use the community pass list, residents the resident pass list', () => {
    const config = {
      residentPass: { cabAuto: { providers: ['Uber'] } },
      communityPass: { cabAuto: { providers: ['Rapido'] } },
    };
    expect(getConfiguredProviderNames(resident(config), 'cabAuto')).toEqual(['Uber']);
    expect(getConfiguredProviderNames({ permissions: ['visitor:admin'], visitorConfig: config }, 'cabAuto')).toEqual([
      'Rapido',
    ]);
  });
});
