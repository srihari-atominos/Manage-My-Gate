import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVoiceCommand, parseTime } from '../src/features/aiAssistant/voiceHelp.parser.js';
import { clusterComplaints, isSimilar } from '../src/features/complaint/complaint.similarity.js';

test('plumber requests in English, Tamil and Tanglish become plumbing complaints', () => {
  for (const text of ['call plumber', 'பிளம்பர் கூப்பிடு', 'kitchen la thanni leak aaguthu']) {
    assert.equal(parseVoiceCommand(text).category, 'Plumbing', text);
  }
});

test('arriving family becomes a guest pass with an evening time', () => {
  for (const text of ['my son is coming at 5', 'என் மகன் 5 மணிக்கு வருகிறார்', 'en magan 5 mani ku varan']) {
    const draft = parseVoiceCommand(text);
    assert.equal(draft.passType, 'GUEST', text);
    assert.equal(draft.visitorName, 'Son', text);
    assert.equal(draft.time.hour, 17, text);
  }
});

test('time, day and unknown sentences', () => {
  assert.equal(parseTime('at 10 am').hour, 10);
  assert.equal(parseVoiceCommand('courier coming tomorrow').dayOffset, 1);
  assert.equal(parseVoiceCommand('good morning').intent, 'unknown');
});

const complaint = (id, title, extra = {}) => ({ _id: id, residentId: id, category: 'Plumbing', title, status: 'Open', ...extra });

test('similar leaks are grouped, unrelated ones are not', () => {
  const clusters = clusterComplaints([
    complaint('a', 'Water leaking from pipe'),
    complaint('b', 'Pipe leakage water', { meToo: [{ userId: 'd' }] }),
    complaint('c', 'Flush tank broken'),
  ]);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].affectedCount, 3);
  assert.equal(clusters[0].likelyCommonCause, true);
  assert.equal(isSimilar(complaint('a', 'Water leak'), complaint('b', 'Water leak', { category: 'Electrical' })), false);
});
