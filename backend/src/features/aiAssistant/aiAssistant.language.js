/** Keeps replies in the language the person used. Rule-based replies are written in English. */
import config from '../../config/config.js';
import logger from '../../utils/logger.utils.js';

const TAMIL = /[\u0B80-\u0BFF]/;
const TANGLISH = /\b(?:enaku|enakku|unga|ungalukku|venum|vendum|irukku|irukka|iruka|illa|illai|evlo|evalo|enna|eppadi|enga|kaatu|kattu|pannunga|pannu|pannanum|sollunga|manikku|perukku|innaiku|inniku|naalaikku|aaguthu|aagala|aachu)\b/i;

export function detectLanguage(text = '') {
  if (TAMIL.test(text)) return 'tamil';
  return TANGLISH.test(text) ? 'tanglish' : 'english';
}

export async function toUserLanguage(reply, userMessage, apiKey, fetchImpl = globalThis.fetch) {
  const language = detectLanguage(userMessage);
  if (language === 'english' || !reply || !apiKey || detectLanguage(reply) === language) return reply;
  const target = language === 'tamil' ? 'simple spoken Tamil in Tamil script' : 'Tanglish (spoken Tamil written in English letters, common English words kept)';
  const prompt = `Rewrite this app assistant reply in ${target}. Keep the line breaks and markdown. Keep names, amounts, dates, times, codes and button names unchanged. Return only the rewritten reply.\n\n${reply}`;
  const model = (config.aiAssistant?.geminiChatModel || 'gemini-3.5-flash-lite').replace(/^models\//, '');
  try {
    const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const out = (await res.json())?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
    return out || reply;
  } catch (err) {
    logger.warn(`[AIAssistant] Reply translation skipped: ${err.message}`);
    return reply;
  }
}
