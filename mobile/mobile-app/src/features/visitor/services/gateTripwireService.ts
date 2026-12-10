import { Platform } from 'react-native';
import Constants from 'expo-constants';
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

export type GateTripwireActionId =
  | typeof GATE_TRIPWIRE_ACTIONS.APPROVE
  | typeof GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE
  | typeof GATE_TRIPWIRE_ACTIONS.DENY;

export interface TripwireResolutionResult {
  success: boolean;
  action: GateTripwireActionId;
  logId: string;
  status: 'INSIDE' | 'LEFT_AT_GATE' | 'REJECTED';
  message: string;
}

let tripwireInitialized = false;

/**
 * Returns the interactive category configuration for iOS Lockscreen / Dynamic Island
 * and Android Interactive Notifications with Zero Phone Unlock Required.
 */
export function getTripwireCategoryDefinition() {
  return {
    identifier: GATE_TRIPWIRE_CATEGORY,
    actions: [
      {
        identifier: GATE_TRIPWIRE_ACTIONS.APPROVE,
        buttonTitle: 'Allow Entry',
        options: {
          opensAppToForeground: false, // ZERO UNLOCK: Clears gate directly from lock screen
        },
      },
      {
        identifier: GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE,
        buttonTitle: 'Leave at Gate',
        options: {
          opensAppToForeground: false,
        },
      },
      {
        identifier: GATE_TRIPWIRE_ACTIONS.DENY,
        buttonTitle: 'Deny',
        options: {
          isDestructive: true,
          opensAppToForeground: false,
        },
      },
    ],
  };
}

/**
 * Checks if a given action identifier belongs to the Gate Tripwire category.
 */
export function isGateApprovalAction(actionIdentifier: string): boolean {
  return (
    actionIdentifier === GATE_TRIPWIRE_ACTIONS.APPROVE ||
    actionIdentifier === GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE ||
    actionIdentifier === GATE_TRIPWIRE_ACTIONS.DENY
  );
}

/**
 * Resolves a gate clearance decision directly via API without needing full app launch.
 */
export async function resolveTripwireAction(
  action: GateTripwireActionId,
  logId: string
): Promise<TripwireResolutionResult> {
  if (!logId) {
    throw new Error('Log ID is required for tripwire resolution');
  }

  let apiStatus: 'APPROVE' | 'LEAVE_AT_GATE' | 'REJECT' = 'APPROVE';
  let finalStatus: 'INSIDE' | 'LEFT_AT_GATE' | 'REJECTED' = 'INSIDE';
  let message = 'Visitor entry approved';

  switch (action) {
    case GATE_TRIPWIRE_ACTIONS.APPROVE:
      apiStatus = 'APPROVE';
      finalStatus = 'INSIDE';
      message = 'Visitor entry approved directly from lockscreen';
      break;
    case GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE:
      apiStatus = 'LEAVE_AT_GATE';
      finalStatus = 'LEFT_AT_GATE';
      message = 'Authorized visitor to deposit parcel at gate/box';
      break;
    case GATE_TRIPWIRE_ACTIONS.DENY:
      apiStatus = 'REJECT';
      finalStatus = 'REJECTED';
      message = 'Visitor entry denied';
      break;
    default:
      throw new Error(`Unknown tripwire action identifier: ${action}`);
  }

  await visitorService.resolveWalkIn(logId, apiStatus);

  return {
    success: true,
    action,
    logId,
    status: finalStatus,
    message,
  };
}

/**
 * Registers interactive notification categories with the OS and attaches
 * the background response listener for zero-unlock lockscreen approvals.
 */
export async function setupGateTripwireNotificationHandlers(
  onResolutionCallback?: (result: TripwireResolutionResult) => void
): Promise<(() => void) | null> {
  if (Platform.OS === 'web' || !Notifications) {
    return null;
  }

  try {
    if (!tripwireInitialized && typeof Notifications.setNotificationCategoryAsync === 'function') {
      const categoryDef = getTripwireCategoryDefinition();
      await Notifications.setNotificationCategoryAsync(categoryDef.identifier, categoryDef.actions);
      tripwireInitialized = true;
    }

    // Attach response listener for background lockscreen taps
    if (typeof Notifications.addNotificationResponseReceivedListener === 'function') {
      const subscription = Notifications.addNotificationResponseReceivedListener(async (response: any) => {
        const actionIdentifier = response?.actionIdentifier;
        if (!actionIdentifier || !isGateApprovalAction(actionIdentifier)) {
          return;
        }

        const data = response?.notification?.request?.content?.data || {};
        const logId = data.logId || data.entityId || data.visitorLogId;

        if (logId) {
          try {
            const result = await resolveTripwireAction(actionIdentifier as GateTripwireActionId, logId);
            onResolutionCallback?.(result);
          } catch (err) {
            console.warn('[GateTripwire] Failed to resolve tripwire action from lockscreen:', err);
          }
        }
      });

      return () => {
        subscription.remove();
      };
    }
  } catch (error) {
    console.warn('[GateTripwire] Error initializing gate tripwire categories:', error);
  }

  return null;
}

export default {
  GATE_TRIPWIRE_CATEGORY,
  GATE_TRIPWIRE_ACTIONS,
  getTripwireCategoryDefinition,
  isGateApprovalAction,
  resolveTripwireAction,
  setupGateTripwireNotificationHandlers,
};
