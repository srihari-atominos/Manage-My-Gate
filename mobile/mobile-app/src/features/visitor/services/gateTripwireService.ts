import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { i18n } from '@/src/utils/i18n';
import visitorService from './visitorService';

// See pushNotificationService: `expoGoConfig` is non-empty on every real build, so only
// `executionEnvironment` can be trusted to detect Expo Go.
export const isExpoGo = (Constants as any)?.executionEnvironment === 'storeClient';

// Importing expo-notifications safely across environments
let Notifications: any = null;
try {
  if (!(isExpoGo && Platform.OS === 'android')) {
    Notifications = require('expo-notifications');
  }
} catch {
  Notifications = null;
}

export const GATE_TRIPWIRE_CATEGORY = 'GATE_APPROVAL';

export const GATE_TRIPWIRE_ACTIONS = {
  APPROVE: 'APPROVE_VISITOR',
  LEAVE_AT_GATE: 'LEAVE_AT_GATE',
  DENY: 'DENY_VISITOR',
} as const;

export type GateTripwireActionId = (typeof GATE_TRIPWIRE_ACTIONS)[keyof typeof GATE_TRIPWIRE_ACTIONS];

/** A visitor does not wait longer than this. The push service drops the notification after the same time. */
export const ANSWER_WITHIN_MS = 10 * 60_000;

/** The two buttons under a gate request. Neither opens the app. */
export function getTripwireCategoryDefinition() {
  // On an iPhone the buttons ask for Face ID or the passcode: a stranger holding the phone must not
  // open the gate, and the sign-in key cannot be read while the phone is locked.
  const options = { opensAppToForeground: false, isAuthenticationRequired: true };
  return {
    identifier: GATE_TRIPWIRE_CATEGORY,
    actions: [
      { identifier: GATE_TRIPWIRE_ACTIONS.APPROVE, buttonTitle: i18n.t('approve', 'Approve'), options },
      { identifier: GATE_TRIPWIRE_ACTIONS.DENY, buttonTitle: i18n.t('deny', 'Deny'), options: { ...options, isDestructive: true } },
    ],
  };
}

/** Includes "Leave at Gate", which notifications registered by older versions still show. */
export function isGateApprovalAction(actionIdentifier?: string | null): boolean {
  return Object.values(GATE_TRIPWIRE_ACTIONS).includes(actionIdentifier as GateTripwireActionId);
}

const DECISIONS = {
  [GATE_TRIPWIRE_ACTIONS.APPROVE]: 'APPROVE',
  [GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE]: 'LEAVE_AT_GATE',
  [GATE_TRIPWIRE_ACTIONS.DENY]: 'REJECT',
} as const;

export const resolveTripwireAction = (action: GateTripwireActionId, logId: string, orgId?: string) =>
  visitorService.resolveWalkIn(logId, DECISIONS[action], orgId);

/** Android hands a background task the raw notification, with its data still as text. */
const dataOf = (response: any): Record<string, any> => {
  const content = response?.notification?.request?.content;
  if (content?.data && typeof content.data === 'object') return content.data;
  try {
    return JSON.parse(content?.dataString || content?.data || '{}') || {};
  } catch {
    return {};
  }
};

const outcomeOf = (action: GateTripwireActionId, name: string): [string, string] => {
  if (action === GATE_TRIPWIRE_ACTIONS.DENY) {
    return [i18n.t('gate_answer_denied', '{name} was not let in', { name }), i18n.t('gate_answer_told', 'Security has been told.')];
  }
  if (action === GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE) {
    return [i18n.t('gate_answer_left', 'It will be kept at the gate'), i18n.t('gate_answer_told', 'Security has been told.')];
  }
  return [i18n.t('gate_answer_approved', '{name} is on the way in', { name }), i18n.t('gate_answer_told', 'Security has been told.')];
};

/** The app is closed, so only another notification can say how it went. Tapping it opens Walk-ins. */
const notify = async (title: string, body: string, failed: boolean) => {
  try {
    await Notifications?.scheduleNotificationAsync?.({
      content: { title, body, sound: failed ? 'default' : false, data: { gateAnswer: true, route: 'VisitorWalkIn' } },
      trigger: Platform.OS === 'android' ? { channelId: failed ? 'visitors' : 'general' } : null,
    });
  } catch (error) {
    console.warn('[GateTripwire] Could not show the result:', error);
  }
};

/** One press can arrive twice: from the listener, the Android task, or the launch it caused. */
const answered = new Set<string>();

/**
 * Sends the answer behind a pressed notification button. Resolves to false when the response was an
 * ordinary tap, which the caller should follow as usual.
 */
export async function answerFromNotification(response: any): Promise<boolean> {
  const action = response?.actionIdentifier as GateTripwireActionId;
  if (!isGateApprovalAction(action)) return false;

  const data = dataOf(response);
  const logId = String(data.logId || data.visitorLogId || data.entityId || '');
  const press = `${logId}:${data.notificationId || response?.notification?.request?.identifier || ''}`;
  if (answered.has(press)) return true;
  answered.add(press);

  // May run without any screen, so the saved language is not loaded yet.
  await i18n.initLanguage();
  // Android leaves the request on screen after a button is pressed.
  Promise.resolve(Notifications?.dismissNotificationAsync?.(response?.notification?.request?.identifier)).catch(() => {});

  const askedAt = Date.parse(data.createdAt);
  if (!logId || Date.now() - askedAt > ANSWER_WITHIN_MS) {
    await notify(
      i18n.t('gate_answer_late', 'This request is too old'),
      i18n.t('gate_answer_late_body', 'Open the app to see if the visitor is still waiting.'),
      true
    );
    return true;
  }

  try {
    await resolveTripwireAction(action, logId, data.orgId);
    await notify(...outcomeOf(action, data.visitorName || i18n.t('visitor', 'Visitor')), false);
  } catch (error: any) {
    if (/already resolved/i.test(error?.response?.data?.message || '')) {
      await notify(
        i18n.t('gate_answer_already', 'This request was already answered'),
        i18n.t('gate_answer_already_body', 'Open the app to see the answer.'),
        false
      );
    } else {
      // Let the same button work again if the notification is still there.
      answered.delete(press);
      await notify(
        i18n.t('gate_answer_failed', 'Your answer was not sent'),
        i18n.t('gate_answer_failed_body', 'The visitor is still waiting. Tap to open the app and answer.'),
        true
      );
    }
  }
  return true;
}

let followsLanguage = false;

/** Tells the phone which buttons a gate request has, again whenever the app language changes. */
export async function registerGateActions(): Promise<void> {
  if (Platform.OS === 'web' || typeof Notifications?.setNotificationCategoryAsync !== 'function') return;
  if (!followsLanguage) {
    followsLanguage = true;
    i18n.subscribe(() => void registerGateActions());
  }
  try {
    const { identifier, actions } = getTripwireCategoryDefinition();
    await Notifications.setNotificationCategoryAsync(identifier, actions);
  } catch (error) {
    console.warn('[GateTripwire] Could not register the notification buttons:', error);
  }
}
