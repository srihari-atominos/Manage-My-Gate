import config from '../../config/config.js';
import logger from '../../utils/logger.utils.js';
import crypto from 'crypto';

export const FISH_AUDIO_MODELS = {
  jarvis_male: '612b878b113047d9a770c069c8b4fdfe', // Jarvis (MCU) clone
  dynamic_male: '802e3bc2b27e49c2995d23ef70e6ac89', // Energetic / Dynamic Male
};

class FishAudioService {
  constructor() {
    this.cache = new Map();
    this.maxCacheSize = 100;
  }

  /**
   * Resolves a voice identifier to a valid Fish Audio reference_id.
   * Accepts preset names (e.g. 'jarvis_male') or direct 32-character hex model IDs.
   */
  resolveModelId(voiceId) {
    if (!voiceId) {
      return FISH_AUDIO_MODELS.jarvis_male;
    }

    if (FISH_AUDIO_MODELS[voiceId]) {
      return FISH_AUDIO_MODELS[voiceId];
    }

    // Direct 32-hex model ID
    if (/^[a-f0-9]{32}$/i.test(voiceId.trim())) {
      return voiceId.trim();
    }

    return FISH_AUDIO_MODELS.jarvis_male;
  }

  /**
   * Checks if Fish Audio integration is available and configured on the server.
   */
  isConfigured() {
    return Boolean(config.aiAssistant?.fishAudioApiKey);
  }

  /**
   * Synthesizes text to speech using Fish Audio TTS API.
   * Returns base64 encoded audio with caching for rapid repeat playback.
   */
  async synthesizeSpeech({ text, voiceId, format = 'mp3' }) {
    if (!text || typeof text !== 'string' || !text.trim()) {
      return { success: false, error: 'Text is required for speech synthesis' };
    }

    const apiKey = config.aiAssistant?.fishAudioApiKey;
    if (!apiKey) {
      return {
        success: false,
        available: false,
        reason: 'Fish Audio API key is not configured on server (FISH_AUDIO_API_KEY)',
      };
    }

    const trimmedText = text.trim();
    const referenceId = this.resolveModelId(voiceId);
    const cacheKey = crypto
      .createHash('sha256')
      .update(`${referenceId}:${format}:${trimmedText}`)
      .digest('hex');

    // 1. Check in-memory cache
    if (this.cache.has(cacheKey)) {
      return {
        success: true,
        available: true,
        cached: true,
        audioBase64: this.cache.get(cacheKey),
        format,
        modelId: referenceId,
      };
    }

    // 2. Dispatch request to Fish Audio TTS Gateway
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const archModel = config.aiAssistant?.fishAudioModel || 's2.1-pro-free';
      const response = await fetch('https://api.fish.audio/v1/tts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          model: archModel,
        },
        body: JSON.stringify({
          text: trimmedText,
          reference_id: referenceId,
          format: format || 'mp3',
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        logger.warn(`[FishAudio] Synthesis HTTP ${response.status}: ${errorText}`);
        return {
          success: false,
          available: false,
          status: response.status,
          error: errorText || `Fish Audio error (${response.status})`,
        };
      }

      const arrayBuffer = await response.arrayBuffer();
      const audioBase64 = Buffer.from(arrayBuffer).toString('base64');

      // Cache result with LRU bounds
      if (this.cache.size >= this.maxCacheSize) {
        const oldestKey = this.cache.keys().next().value;
        this.cache.delete(oldestKey);
      }
      this.cache.set(cacheKey, audioBase64);

      return {
        success: true,
        available: true,
        cached: false,
        audioBase64,
        format,
        modelId: referenceId,
      };
    } catch (err) {
      const isAbort = err.name === 'AbortError';
      const errorMsg = isAbort ? 'Fish Audio request timed out' : err.message;
      logger.warn(`[FishAudio] Synthesis error: ${errorMsg}`);
      return {
        success: false,
        available: false,
        error: errorMsg,
      };
    }
  }
}

export const fishAudioService = new FishAudioService();
export default fishAudioService;
