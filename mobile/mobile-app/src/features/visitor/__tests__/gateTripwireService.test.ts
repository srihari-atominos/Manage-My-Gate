import {
  GATE_TRIPWIRE_CATEGORY,
  GATE_TRIPWIRE_ACTIONS,
  getTripwireCategoryDefinition,
  isGateApprovalAction,
  resolveTripwireAction,
  setupGateTripwireNotificationHandlers,
} from '../services/gateTripwireService';
import visitorService from '../services/visitorService';

jest.mock('expo-notifications', () => ({
  setNotificationCategoryAsync: jest.fn().mockResolvedValue(true),
  addNotificationResponseReceivedListener: jest.fn().mockReturnValue({ remove: jest.fn() }),
}));

jest.mock('../services/visitorService', () => ({
  resolveWalkIn: jest.fn().mockResolvedValue({ success: true }),
}));

describe('Gate Tripwire & Lockscreen Live Activity Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Category & Action Configuration', () => {
    it('defines stable category identifier GATE_APPROVAL', () => {
      expect(GATE_TRIPWIRE_CATEGORY).toBe('GATE_APPROVAL');
    });

    it('defines 3 zero-unlock interactive lockscreen actions', () => {
      const categoryDef = getTripwireCategoryDefinition();

      expect(categoryDef.identifier).toBe('GATE_APPROVAL');
      expect(categoryDef.actions).toHaveLength(3);

      const [allowAction, leaveAction, denyAction] = categoryDef.actions;

      // 1. Allow entry
      expect(allowAction.identifier).toBe(GATE_TRIPWIRE_ACTIONS.APPROVE);
      expect(allowAction.buttonTitle).toBe('✅ Allow Entry');
      expect(allowAction.options.opensAppToForeground).toBe(false);

      // 2. Leave at gate (parcel drop)
      expect(leaveAction.identifier).toBe(GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE);
      expect(leaveAction.buttonTitle).toBe('📦 Leave at Gate');
      expect(leaveAction.options.opensAppToForeground).toBe(false);

      // 3. Deny entry
      expect(denyAction.identifier).toBe(GATE_TRIPWIRE_ACTIONS.DENY);
      expect(denyAction.buttonTitle).toBe('❌ Deny');
      expect(denyAction.options.isDestructive).toBe(true);
      expect(denyAction.options.opensAppToForeground).toBe(false);
    });

    it('correctly identifies valid tripwire action identifiers', () => {
      expect(isGateApprovalAction(GATE_TRIPWIRE_ACTIONS.APPROVE)).toBe(true);
      expect(isGateApprovalAction(GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE)).toBe(true);
      expect(isGateApprovalAction(GATE_TRIPWIRE_ACTIONS.DENY)).toBe(true);
      expect(isGateApprovalAction('OTHER_ACTION')).toBe(false);
      expect(isGateApprovalAction('')).toBe(false);
    });
  });

  describe('Direct Lockscreen Action Resolution', () => {
    it('resolves APPROVE_VISITOR by calling visitorService with APPROVE', async () => {
      const result = await resolveTripwireAction(GATE_TRIPWIRE_ACTIONS.APPROVE, 'log-101');

      expect(visitorService.resolveWalkIn).toHaveBeenCalledWith('log-101', 'APPROVE');
      expect(result.success).toBe(true);
      expect(result.status).toBe('INSIDE');
      expect(result.logId).toBe('log-101');
    });

    it('resolves LEAVE_AT_GATE by calling visitorService with LEAVE_AT_GATE', async () => {
      const result = await resolveTripwireAction(GATE_TRIPWIRE_ACTIONS.LEAVE_AT_GATE, 'log-202');

      expect(visitorService.resolveWalkIn).toHaveBeenCalledWith('log-202', 'LEAVE_AT_GATE');
      expect(result.success).toBe(true);
      expect(result.status).toBe('LEFT_AT_GATE');
      expect(result.logId).toBe('log-202');
    });

    it('resolves DENY_VISITOR by calling visitorService with REJECT', async () => {
      const result = await resolveTripwireAction(GATE_TRIPWIRE_ACTIONS.DENY, 'log-303');

      expect(visitorService.resolveWalkIn).toHaveBeenCalledWith('log-303', 'REJECT');
      expect(result.success).toBe(true);
      expect(result.status).toBe('REJECTED');
      expect(result.logId).toBe('log-303');
    });

    it('throws error when logId is missing', async () => {
      await expect(
        resolveTripwireAction(GATE_TRIPWIRE_ACTIONS.APPROVE, '')
      ).rejects.toThrow('Log ID is required for tripwire resolution');
    });

    it('attaches listener via setupGateTripwireNotificationHandlers and registers categories', async () => {
      const Notifications = require('expo-notifications');
      const cleanup = await setupGateTripwireNotificationHandlers();

      expect(Notifications.setNotificationCategoryAsync).toHaveBeenCalledWith(
        'GATE_APPROVAL',
        expect.any(Array)
      );
      expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalled();

      if (typeof cleanup === 'function') {
        cleanup();
      }
    });
  });
});
