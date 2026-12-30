import * as Notifications from 'expo-notifications';
import { i18n } from '@/src/utils/i18n';
import { ANSWER_WITHIN_MS, GATE_TRIPWIRE_ACTIONS, answerFromNotification, registerGateActions } from '../services/gateTripwireService';
import visitorService from '../services/visitorService';

jest.mock('expo-notifications', () => ({
  setNotificationCategoryAsync: jest.fn().mockResolvedValue(true),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('n'),
  dismissNotificationAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../services/visitorService', () => ({ resolveWalkIn: jest.fn() }));

const resolveWalkIn = visitorService.resolveWalkIn as jest.Mock;
const shown = () => (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map(([n]) => n.content);
let next = 0;
const press = (actionIdentifier: string, data: Record<string, unknown> = {}) => ({
  actionIdentifier,
  notification: {
    request: {
      identifier: 'os-1',
      content: { data: { logId: `log-${++next}`, orgId: 'org1', visitorName: 'Ravi', createdAt: new Date().toISOString(), ...data } },
    },
  },
});

describe('answering a gate request from its notification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resolveWalkIn.mockResolvedValue({ success: true });
  });

  it('offers Approve and Deny, neither of which opens the app or works on a locked iPhone', async () => {
    await registerGateActions();
    const [category, actions] = (Notifications.setNotificationCategoryAsync as jest.Mock).mock.calls[0];
    expect(category).toBe('GATE_APPROVAL');
    expect(actions.map((a: any) => [a.identifier, a.buttonTitle])).toEqual([['APPROVE_VISITOR', 'Approve'], ['DENY_VISITOR', 'Deny']]);
    actions.forEach((a: any) => expect(a.options).toMatchObject({ opensAppToForeground: false, isAuthenticationRequired: true }));

    await i18n.setLanguage('hi');
    const translated = (Notifications.setNotificationCategoryAsync as jest.Mock).mock.calls.at(-1)[1];
    expect(translated[0].buttonTitle).not.toBe('Approve');
    await i18n.setLanguage('en');
  });

  it.each([
    [GATE_TRIPWIRE_ACTIONS.APPROVE, 'APPROVE', 'Ravi is on the way in'],
    [GATE_TRIPWIRE_ACTIONS.DENY, 'REJECT', 'Ravi was not let in'],
    [GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE, 'LEAVE_AT_GATE', 'It will be kept at the gate'],
  ])('%s sends the answer for its own community and says so', async (action, sent, title) => {
    const response = press(action);
    expect(await answerFromNotification(response)).toBe(true);
    expect(resolveWalkIn).toHaveBeenCalledWith(response.notification.request.content.data.logId, sent, 'org1');
    expect(shown()).toEqual([expect.objectContaining({ title, data: { gateAnswer: true, route: 'VisitorWalkIn' } })]);
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('os-1');
  });

  it('leaves an ordinary tap to the caller', async () => {
    expect(await answerFromNotification(press('expo.modules.notifications.actions.DEFAULT'))).toBe(false);
    expect(await answerFromNotification(undefined)).toBe(false);
    expect(resolveWalkIn).not.toHaveBeenCalled();
  });

  it('sends one answer when the same press arrives twice', async () => {
    const response = press(GATE_TRIPWIRE_ACTIONS.APPROVE);
    await Promise.all([answerFromNotification(response), answerFromNotification(response)]);
    expect(resolveWalkIn).toHaveBeenCalledTimes(1);
  });

  it('reads the text form Android gives a background task', async () => {
    const response: any = press(GATE_TRIPWIRE_ACTIONS.DENY);
    response.notification.request.content = { dataString: JSON.stringify({ logId: 'raw-1', orgId: 'org1' }) };
    await answerFromNotification(response);
    expect(resolveWalkIn).toHaveBeenCalledWith('raw-1', 'REJECT', 'org1');
  });

  it('lets nobody in on a request that is too old', async () => {
    const createdAt = new Date(Date.now() - ANSWER_WITHIN_MS - 1000).toISOString();
    expect(await answerFromNotification(press(GATE_TRIPWIRE_ACTIONS.APPROVE, { createdAt }))).toBe(true);
    expect(resolveWalkIn).not.toHaveBeenCalled();
    expect(shown()[0].title).toBe('This request is too old');
  });

  it('says when the answer did not arrive, and lets the button be pressed again', async () => {
    resolveWalkIn.mockRejectedValueOnce(new Error('Network Error'));
    const response = press(GATE_TRIPWIRE_ACTIONS.APPROVE);
    await answerFromNotification(response);
    expect(shown()[0].title).toBe('Your answer was not sent');
    await answerFromNotification(response);
    expect(shown()[1].title).toBe('Ravi is on the way in');
  });

  it('does not claim an answer that somebody else gave', async () => {
    resolveWalkIn.mockRejectedValueOnce({ response: { data: { message: 'Visitor log with ID x is already resolved or not pending.' } } });
    await answerFromNotification(press(GATE_TRIPWIRE_ACTIONS.DENY));
    expect(shown()[0].title).toBe('This request was already answered');
  });
});
