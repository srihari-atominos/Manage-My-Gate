import apiClient, { injectStore } from '../apiClient';
import visitorService from '@/src/features/visitor/services/visitorService';

it('answers for the community in the notification, even when another one is open or none is loaded', async () => {
  const seen: any[] = [];
  apiClient.defaults.adapter = async (config: any) => {
    seen.push(config.headers['x-organization-id']);
    return { data: { success: true }, status: 200, statusText: 'OK', headers: {}, config };
  };
  injectStore({ getState: () => ({ auth: { token: 't', user: { orgId: 'open', availableWorkspaces: [{ orgId: 'open' }] } } }) });
  await expect(visitorService.resolveWalkIn('l1', 'APPROVE', 'other')).resolves.toEqual({ success: true });
  await visitorService.resolveWalkIn('l1', 'APPROVE');
  injectStore({ getState: () => ({ auth: { token: 't', user: null } }) });
  await expect(visitorService.resolveWalkIn('l1', 'APPROVE', 'other')).resolves.toEqual({ success: true });
  expect(seen).toEqual(['other', 'open', 'other']);
});
