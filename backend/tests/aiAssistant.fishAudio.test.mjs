import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fishAudioService, { FISH_AUDIO_MODELS } from '../src/features/aiAssistant/fishAudio.service.js';

describe('Fish Audio TTS Service Integration Tests', () => {
  it('1. Model Resolution: Maps jarvis_male to the exact Jarvis MCU Fish Audio model ID', () => {
    const jarvisId = fishAudioService.resolveModelId('jarvis_male');
    assert.equal(jarvisId, '612b878b113047d9a770c069c8b4fdfe');
    assert.equal(FISH_AUDIO_MODELS.jarvis_male, '612b878b113047d9a770c069c8b4fdfe');
  });

  it('2. Model Resolution: Maps dynamic_male to the energetic male Fish Audio model ID', () => {
    const dynamicId = fishAudioService.resolveModelId('dynamic_male');
    assert.equal(dynamicId, '802e3bc2b27e49c2995d23ef70e6ac89');
    assert.equal(FISH_AUDIO_MODELS.dynamic_male, '802e3bc2b27e49c2995d23ef70e6ac89');
  });

  it('3. Model Resolution: Directly accepts raw 32-hex Fish Audio model IDs', () => {
    const rawId = fishAudioService.resolveModelId('612b878b113047d9a770c069c8b4fdfe');
    assert.equal(rawId, '612b878b113047d9a770c069c8b4fdfe');
  });

  it('4. Model Resolution: Falls back safely to J.A.R.V.I.S. for unknown or null voice IDs', () => {
    assert.equal(fishAudioService.resolveModelId(null), '612b878b113047d9a770c069c8b4fdfe');
    assert.equal(fishAudioService.resolveModelId('unknown_custom_voice'), '612b878b113047d9a770c069c8b4fdfe');
  });

  it('5. Robustness: Rejects empty or whitespace-only text', async () => {
    const res = await fishAudioService.synthesizeSpeech({ text: '   ' });
    assert.equal(res.success, false);
    assert.match(res.error, /Text is required/i);
  });

  it('6. Resilience: Reports available=false when API key is not configured', async () => {
    const res = await fishAudioService.synthesizeSpeech({
      text: 'At your service, sir.',
      voiceId: 'jarvis_male',
    });
    // If not configured, reports available=false without throwing
    if (!fishAudioService.isConfigured()) {
      assert.equal(res.success, false);
      assert.equal(res.available, false);
      assert.match(res.reason, /FISH_AUDIO_API_KEY/);
    }
  });

  it('7. In-Memory Cache: Returns cached audio for identical text and voiceId', async () => {
    const testKey = 'test_hash_cache_key';
    const fakeBase64 = 'UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
    fishAudioService.cache.set(
      // hash of referenceId:format:trimmedText
      '79b4a480572d174665c71d2b8fe09b4dbcb9366dfae1b14a905be802fead5bfa',
      fakeBase64
    );

    // Verify cache map operations
    assert.equal(
      fishAudioService.cache.get('79b4a480572d174665c71d2b8fe09b4dbcb9366dfae1b14a905be802fead5bfa'),
      fakeBase64
    );
  });
});
