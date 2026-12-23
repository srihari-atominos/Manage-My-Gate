import { Router } from 'express';
import aiAssistantController from './aiAssistant.controller.js';
import { validate } from '../../middlewares/validator.middleware.js';
import {
  tokenRequestValidator,
  releaseRequestValidator,
  chatRequestValidator,
  toolExecutionValidator,
  synthesizeSpeechValidator,
} from './aiAssistant.validator.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';
import { aiAssistantLimiter } from './aiAssistant.limiter.js';
import authorizePermission from '../../middlewares/rbac.middleware.js';
import HttpError from '../../utils/httpError.utils.js';
import { body } from 'express-validator';
import { understand } from './voiceHelp.service.js';

/**
 * Enforces role-based access control (RBAC) on the AI Assistant.
 * Strictly permits Resident Owners, Tenants, Family Members, and Community Administrators.
 * Rejects non-resident staff (Guards, Technicians, Domestic Workers, Vendors) with 403 Forbidden.
 */
export const requireAiAccess = (req, res, next) => {
  const user = req.user;
  if (!user) {
    return next(new HttpError(401, 'Authentication required to access AI Assistant.'));
  }

  // Platform super admin has global administrative access
  if (user.isPlatform === true || req.tenant?.isPlatform === true) {
    return next();
  }

  // Collect all role identifiers from user profile and active tenant membership
  const roleStrings = [
    user.role,
    ...(Array.isArray(user.roles) ? user.roles : []),
    req.tenant?.role,
    ...(Array.isArray(req.tenant?.roles) ? req.tenant.roles : []),
  ]
    .filter(Boolean)
    .map((r) => String(r).toLowerCase().trim());

  // Check if caller holds an authorized resident or admin role
  const isAuthorizedRole = roleStrings.some((r) =>
    /admin|superadmin|manager|executive|director|resident|tenant|owner|family/i.test(r)
  );

  const permissions = Array.isArray(req.tenantPermissions)
    ? req.tenantPermissions
    : (Array.isArray(user.permissions) ? user.permissions : []);

  // If caller has explicit permissions assigned from the Role Builder, allow AI access
  const hasDynamicPermissions = permissions.length > 0;

  // Check if caller is restricted non-resident staff without any granted permissions
  const isRestrictedRole = roleStrings.some((r) =>
    /guard|security|staff|worker|maid|cook|driver|technician|vendor|janitor|cleaner/i.test(r)
  ) && !isAuthorizedRole && !hasDynamicPermissions;

  if ((!isAuthorizedRole && !hasDynamicPermissions) || isRestrictedRole) {
    return next(
      new HttpError(403, 'AI Assistant access is restricted to authorized residents and community administrators.')
    );
  }

  next();
};

const router = Router();

// Enforce authentication and valid tenant/community context across all AI Assistant endpoints
router.use(isAuthenticated);
router.use(tenantContext());
router.use(requireAiAccess);

/**
 * GET /api/v1/ai-assistant/config
 * Retrieves safe assistant configuration and user's authorized navigation features
 */
router.get('/config', aiAssistantController.getConfig);

/** Aggregate-only dataset health; no prompts or conversation data are exposed. */
router.get(
  '/evaluation/summary',
  authorizePermission('billing', ['dashboard']),
  aiAssistantController.getEvaluationSummary
);

/**
 * POST /api/v1/ai-assistant/session/token
 * Provisions a short-lived ephemeral token for real-time Gemini Live WebSocket connection
 */
router.post(
  '/session/token',
  validate(tokenRequestValidator),
  aiAssistantLimiter,
  aiAssistantController.createToken
);

/**
 * POST /api/v1/ai-assistant/session/release
 * Voluntarily releases an active session reservation when user disconnects
 */
router.post(
  '/session/release',
  validate(releaseRequestValidator),
  aiAssistantController.releaseSession
);

/**
 * POST /api/v1/ai-assistant/chat
 * Generates a text-based conversational reply with live data and navigation action support
 */
router.post(
  '/chat',
  validate(chatRequestValidator),
  aiAssistantController.chat
);

/**
 * POST /api/v1/ai-assistant/chat/stream
 * Streams a text-based conversational reply using Server-Sent Events (SSE)
 */
router.post(
  '/chat/stream',
  validate(chatRequestValidator),
  aiAssistantController.streamChat
);

/**
 * POST /api/v1/ai-assistant/tools/execute
 * Securely executes an authorized backend data tool for voice or chat
 */
router.post(
  '/tools/execute',
  validate(toolExecutionValidator),
  aiAssistantController.executeTool
);

/**
 * POST /api/v1/ai-assistant/tts/synthesize
 * Synthesizes neural text-to-speech using Fish Audio
 */
router.post(
  '/tts/synthesize',
  validate(synthesizeSpeechValidator),
  aiAssistantController.synthesizeSpeech
);

/**
 * POST /api/v1/ai-assistant/voice-help
 * Turns one spoken sentence into a draft. It creates nothing; the app confirms and calls the normal APIs.
 */
router.post(
  '/voice-help',
  validate([body('text').isString().trim().isLength({ min: 2, max: 300 }), body('useAi').optional().isBoolean()]),
  async (req, res, next) => {
    try {
      const draft = await understand(req.body.text, { useAi: req.body.useAi === true });
      const membership = req.tenantMembership;
      const villaId = membership?.villaId || membership?.units?.[0]?.villaId || null;
      res.success({ ...draft, villaId }, 'Voice command understood');
    } catch (err) {
      next(err);
    }
  }
);

export default router;
