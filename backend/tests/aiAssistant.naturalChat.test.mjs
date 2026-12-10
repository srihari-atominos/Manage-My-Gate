import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../src/config/config.js';
import aiAssistantService, {
  setFetchImplementation,
  getChatModelChain,
  isOpenQuestion,
} from '../src/features/aiAssistant/aiAssistant.service.js';
import { resetTestServices } from '../src/features/aiAssistant/aiAssistant.tools.js';

const user = { id: 'u1', orgId: 'o1', role: 'Community Admin', permissions: ['*'] };
const tenant = { orgId: 'o1' };

let calls;
const modelReplies = (text, { retired = [] } = {}) => async (url, options) => {
  const model = url.match(/models\/([^:]+):/)[1];
  calls.push({ model, body: JSON.parse(options.body) });
  if (retired.includes(model)) return { ok: false, status: 404, text: async () => 'model is not found' };
  return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] }) };
};

const ask = (message, extra = {}) => aiAssistantService.generateChatResponse(user, tenant, { message, ...extra });

test.beforeEach(() => {
  calls = [];
  resetTestServices();
  config.aiAssistant.enabled = true;
  config.aiAssistant.geminiApiKey = 'test-key';
  config.aiAssistant.geminiChatModel = 'gemini-3.6-flash';
});

test.afterEach(() => {
  setFetchImplementation(null);
  resetTestServices();
});

test('how-to questions are answered by the model instead of opening a form', async () => {
  for (const question of ['how do I book the tennis court?', 'how do I raise a complaint?']) {
    calls = [];
    setFetchImplementation(modelReplies('Here is how it works.'));
    const res = await ask(question);
    assert.equal(calls.length, 1, question);
    assert.equal(res.message, 'Here is how it works.', question);
    assert.equal(res.bookingTemplate, undefined, question);
    assert.equal(res.complaintTemplate, undefined, question);
  }
});

test('a message with two requests goes to the model as one message', async () => {
  setFetchImplementation(modelReplies('Both handled.'));
  const res = await ask('my tap is leaking and also what are my dues?');
  assert.equal(res.message, 'Both handled.');
  assert.equal(calls[0].body.contents.at(-1).parts[0].text, 'my tap is leaking and also what are my dues?');
});

test('a retired configured model falls through to a current one', async () => {
  config.aiAssistant.geminiChatModel = 'gemini-2.0-flash';
  setFetchImplementation(modelReplies('Hello!', { retired: ['gemini-2.0-flash'] }));
  const res = await ask('hi');
  assert.equal(res.message, 'Hello!');
  assert.deepEqual(calls.map((c) => c.model), ['gemini-2.0-flash', 'gemini-3.6-flash']);
  assert.equal(calls[1].body.generationConfig.thinkingConfig.thinkingLevel, 'low');
  assert.equal(calls[0].body.generationConfig, undefined);
});

test('the current message is not sent twice when history already ends with it', async () => {
  setFetchImplementation(modelReplies('Sure.'));
  await ask('tell me a joke', { history: [{ role: 'model', text: 'Hi' }, { role: 'user', text: 'tell me a joke' }] });
  assert.equal(calls[0].body.contents.length, 2);
});

test('commands are not treated as open questions', () => {
  for (const command of ['book badminton court tomorrow 6pm', 'can you book the gym', 'show my dues', 'I want to invite my cousin', 'yes confirm']) {
    assert.equal(isOpenQuestion(command), false, command);
  }
  assert.equal(isOpenQuestion('Hi, how do I invite a guest?'), true);
});

test('the model chain has no duplicates or retired defaults', () => {
  assert.deepEqual(getChatModelChain('models/gemini-3.6-flash'), ['gemini-3.6-flash', 'gemini-3.5-flash-lite']);
  assert.deepEqual(getChatModelChain(undefined), ['gemini-3.6-flash', 'gemini-3.5-flash-lite']);
});
