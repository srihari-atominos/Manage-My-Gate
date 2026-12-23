import config from '../../config/config.js';
import logger from '../../utils/logger.utils.js';
import { parseVoiceCommand } from './voiceHelp.parser.js';

const CATEGORIES = ['Plumbing', 'Electrical', 'Civil', 'HVAC', 'Noise', 'Security', 'Other'];

/** Only used when the rules understand nothing. The result is checked before it is trusted. */
async function askModel(text) {
  const { geminiApiKey, geminiChatModel, enabled } = config.aiAssistant || {};
  if (!geminiApiKey || enabled === false) return null;
  const prompt = 'A resident of a gated community said the sentence below in English, Tamil or a mix. Reply with JSON only: ' +
    `{"intent":"complaint"|"visitor"|"unknown","category":one of ${CATEGORIES.join('|')},"title":"short English title",` +
    '"passType":"GUEST"|"DELIVERY"|"CAB","visitorName":"","hour":0-23 or null,"minute":0-59,"dayOffset":0|1}\n' +
    `Sentence: ${JSON.stringify(text)}`;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${geminiChatModel}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiApiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!res.ok) throw new Error(`Gemini returned ${res.status}`);
    const out = JSON.parse((await res.json())?.candidates?.[0]?.content?.parts?.[0]?.text || '{}');
    if (out.intent === 'complaint') {
      return {
        intent: 'complaint',
        category: CATEGORIES.includes(out.category) ? out.category : 'Other',
        title: String(out.title || text).slice(0, 100),
      };
    }
    if (out.intent === 'visitor') {
      const hasTime = Number.isInteger(out.hour) && out.hour >= 0 && out.hour <= 23;
      return {
        intent: 'visitor',
        passType: ['GUEST', 'DELIVERY', 'CAB'].includes(out.passType) ? out.passType : 'GUEST',
        visitorName: String(out.visitorName || 'Guest').slice(0, 60),
        time: hasTime ? { hour: out.hour, minute: Number.isInteger(out.minute) && out.minute < 60 ? out.minute : 0 } : null,
        dayOffset: out.dayOffset === 1 ? 1 : 0,
      };
    }
  } catch (err) {
    logger.warn(`[VoiceHelp] Model fallback failed: ${err.message}`);
  }
  return null;
}

export async function understand(text, { useAi = false } = {}) {
  const parsed = parseVoiceCommand(text);
  if (parsed.intent !== 'unknown' || !useAi) return parsed;
  return (await askModel(text)) || parsed;
}
