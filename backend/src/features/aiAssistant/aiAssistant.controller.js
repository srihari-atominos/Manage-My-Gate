import aiAssistantService from './aiAssistant.service.js';
import fishAudioService from './fishAudio.service.js';

class AIAssistantController {
  _resolveUserAndTenant(req) {
    const permissions = Array.isArray(req.tenantPermissions)
      ? req.tenantPermissions
      : (Array.isArray(req.user?.permissions)
        ? req.user.permissions
        : (Array.isArray(req.tenant?.permissions) ? req.tenant.permissions : []));

    const resolvedOrgId = req.tenant?.orgId || req.tenant?._id || req.user?.orgId || req.user?.tenantId;

    const user = {
      ...(req.user || {}),
      orgId: resolvedOrgId,
      permissions,
      tenantPermissions: permissions,
    };

    const tenant = {
      ...(req.tenant || {}),
      orgId: resolvedOrgId,
      permissions,
    };

    return { user, tenant };
  }

  /**
   * GET /api/v1/ai-assistant/config
   * Returns safe client-facing assistant configuration and authorized feature catalog.
   */
  getConfig = async (req, res, next) => {
    try {
      const { user, tenant } = this._resolveUserAndTenant(req);
      const configData = await aiAssistantService.getAssistantConfig(user, tenant);
      res.success(configData, 'Voice assistant configuration retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  getEvaluationSummary = async (req, res, next) => {
    try {
      res.success(aiAssistantService.getEvaluationSummary(), 'AI evaluation summary retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/ai-assistant/session/token
   * Provisions a short-lived ephemeral token for real-time Gemini Live WebSocket connection.
   */
  createToken = async (req, res, next) => {
    try {
      const { user, tenant } = this._resolveUserAndTenant(req);
      const sessionData = await aiAssistantService.createSessionToken(
        user,
        tenant,
        req.body?.context,
        req.aiSessionId
      );
      res.success(sessionData, 'Session token provisioned successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/ai-assistant/session/release
   * Voluntarily releases an active session reservation when the client disconnects.
   * Idempotent and scoped to sessionId if provided.
   */
  releaseSession = async (req, res, next) => {
    try {
      const { user, tenant } = this._resolveUserAndTenant(req);
      const sessionId = req.body?.sessionId || req.body?.context?.sessionId;
      const result = await aiAssistantService.releaseSession(user, tenant, sessionId);
      res.success(result || { released: true }, 'Session released successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/ai-assistant/chat
   * Text-based conversational response with live data access and authorized navigation.
   */
  chat = async (req, res, next) => {
    try {
      const { user, tenant } = this._resolveUserAndTenant(req);
      const response = await aiAssistantService.generateLocalizedResponse(user, tenant, {
        message: req.body?.message,
        history: req.body?.history,
        context: req.body?.context,
        attachments: req.body?.attachments || [],
      });
      res.success(response, 'AI assistant response generated successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/ai-assistant/chat/stream
   * Streaming Server-Sent Events (SSE) conversational response.
   */
  streamChat = async (req, res, next) => {
    try {
      const { user, tenant } = this._resolveUserAndTenant(req);
      const abortController = new AbortController();
      req.on('close', () => abortController.abort());

      await aiAssistantService.streamChatResponse(
        user,
        tenant,
        {
          message: req.body?.message,
          history: req.body?.history,
          context: req.body?.context,
          attachments: req.body?.attachments || [],
        },
        res,
        abortController.signal
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/ai-assistant/tools/execute
   * Executes a declared assistant tool on behalf of voice or chat clients.
   */
  executeTool = async (req, res, next) => {
    try {
      const { user, tenant } = this._resolveUserAndTenant(req);
      const result = await aiAssistantService.executeTool(
        user,
        tenant,
        req.body?.toolName,
        req.body?.toolArgs
      );
      res.success(result, 'Tool executed successfully');
    } catch (error) {
      next(error);
    }
  };
  /**
   * POST /api/v1/ai-assistant/tts/synthesize
   * Synthesizes text to speech using Fish Audio neural voice synthesis.
   */
  synthesizeSpeech = async (req, res, next) => {
    try {
      const { text, voiceId, format } = req.body || {};
      const result = await fishAudioService.synthesizeSpeech({
        text,
        voiceId,
        format,
      });

      res.success(result, 'Speech synthesized successfully');
    } catch (error) {
      next(error);
    }
  };
}

export default new AIAssistantController();
