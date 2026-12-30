import { act, renderHook } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import visitorService from '../../visitor/services/visitorService';
import { usePushNotifications } from '../hooks/usePushNotifications';

const mockDispatch = jest.fn();
jest.mock('react-redux', () => ({ ...jest.requireActual('react-redux'), useDispatch: () => mockDispatch }));
jest.mock('../../auth/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: false, user: null }) }));
jest.mock('../../visitor/services/visitorService', () => ({ resolveWalkIn: jest.fn().mockResolvedValue({}) }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  AndroidNotificationPriority: {},
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn().mockResolvedValue(null),
  clearLastNotificationResponseAsync: jest.fn().mockResolvedValue(undefined),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('n'),
  dismissNotificationAsync: jest.fn().mockResolvedValue(undefined),
}));

const response = (actionIdentifier: string, logId: string) => ({
  actionIdentifier,
  notification: { request: { identifier: logId, content: { data: { logId, notificationId: logId, orgId: 'org1', actionUrl: '#/visitor-management?tab=walkin' } } } },
});
const routes = () => mockDispatch.mock.calls.map(([a]) => a).filter((a) => /setPendingRoute/.test(a?.type));

describe('notification buttons', () => {
  beforeEach(() => jest.clearAllMocks());

  it('answers from the button without opening a page, and opens one for a tap', async () => {
    await renderHook(() => usePushNotifications());
    const listener = (Notifications.addNotificationResponseReceivedListener as jest.Mock).mock.calls.at(-1)[0];
    await act(async () => { await listener(response('APPROVE_VISITOR', 'a1')); });
    expect(visitorService.resolveWalkIn).toHaveBeenCalledWith('a1', 'APPROVE', 'org1');
    expect(routes()).toEqual([]);

    await act(async () => { await listener(response('expo.modules.notifications.actions.DEFAULT', 'a2')); });
    expect(visitorService.resolveWalkIn).toHaveBeenCalledTimes(1);
    expect(routes()).toEqual([expect.objectContaining({ payload: '/(resident)/visitor/walk-ins' })]);
  });

  it('answers a button pressed while the app was closed', async () => {
    (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValueOnce(response('DENY_VISITOR', 'b1'));
    await renderHook(() => usePushNotifications());
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(visitorService.resolveWalkIn).toHaveBeenCalledWith('b1', 'REJECT', 'org1');
    expect(Notifications.clearLastNotificationResponseAsync).toHaveBeenCalled();
    expect(routes()).toEqual([]);
  });
});
