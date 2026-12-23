import test from 'node:test';
import assert from 'node:assert/strict';
import { rephraseQuery, answerHowTo } from '../src/features/aiAssistant/aiAssistant.queryHelp.js';

const features = [{ route: '/(resident)/visitor', name: 'Visitors' }];

test('everyday phrasings are understood', () => {
  for (const q of ['i need pass for my friend', 'enaku oru pass venum', 'pass create pannanum', 'my son is coming at 5']) {
    assert.equal(rephraseQuery(q), 'create visitor pass', q);
  }
  assert.equal(rephraseQuery('pay my bill'), 'show my maintenance dues');
});

test('questions and ordinary sentences are left alone', () => {
  for (const q of ['where is my pass', 'did my son arrive', 'water leaking in kitchen']) {
    assert.equal(rephraseQuery(q), q);
  }
});

test('how/where answers respect the role', () => {
  assert.equal(answerHowTo('where can i see my pass', features).actions[0].route, '/(resident)/visitor/passes');
  assert.equal(answerHowTo('how do i create a visitor pass?', features).actions[0].route, '/(resident)/visitor');
  assert.equal(answerHowTo('where can i see my pass', []), null);
  assert.equal(answerHowTo('create a pass', features), null);
});

test('booking sentences keep the facility, people, day and time in all three languages', () => {
  const expected = 'book basketball court for 2 people today at 3:00 pm';
  assert.equal(
    rephraseQuery('book a basket ball court today at 3.00pm'),
    'book a basketball court today at 3:00 pm',
  );
  assert.equal(rephraseQuery('Book the swimming pool for tomorrow evening.'), 'Book the swimming pool for tomorrow evening.');
  for (const q of [
    'innaiku 3 manikku basketball court 2 perukku book pannunga',
    'இன்று மாலை 3 மணிக்கு 2 பேருக்கு கூடைப்பந்து மைதானம் புக் பண்ணுங்க',
  ]) assert.equal(rephraseQuery(q), expected, q);
  assert.equal(rephraseQuery('cancel my gym booking'), 'cancel my gym booking');
});

test('reply language follows the person, and translation is skipped for English', async () => {
  const { detectLanguage, toUserLanguage } = await import('../src/features/aiAssistant/aiAssistant.language.js');
  assert.equal(detectLanguage('என் புக்கிங் காட்டு'), 'tamil');
  assert.equal(detectLanguage('enaku oru pass venum'), 'tanglish');
  assert.equal(detectLanguage('show my bookings'), 'english');
  const never = () => { throw new Error('should not be called'); };
  assert.equal(await toUserLanguage('Done', 'show my bookings', 'key', never), 'Done');
  const failing = async () => ({ ok: false, status: 503 });
  assert.equal(await toUserLanguage('Done', 'என் புக்கிங்', 'key', failing), 'Done');
});

test('questions are told apart from commands', async () => {
  const { isQuestion } = await import('../src/features/aiAssistant/aiAssistant.queryHelp.js');
  for (const q of ['is the gym open on sunday?', 'gym timing enna?', 'நீச்சல் குளம் எப்போ திறக்கும்', 'can i bring a guest to the pool']) assert.equal(isQuestion(q), true, q);
  for (const q of ['book the gym', 'enaku oru pass venum', 'can you book the gym?', 'tomorrow 5 pm']) assert.equal(isQuestion(q), false, q);
});

test('asking to complain starts the complaint form', async () => {
  const { complaintFormFor } = await import('../src/features/aiAssistant/aiAssistant.queryHelp.js');
  for (const q of ['raise a complaint', 'raise a complain', 'i want to complain', 'complaint', 'enaku oru complaint podanum']) {
    assert.equal(rephraseQuery(q), 'raise complaint', q);
  }
  for (const q of ['my complaint status', 'raise complaint: corridor light not working']) assert.equal(rephraseQuery(q), q);
  const asking = { status: 'clarification', conversationState: { activeIntent: 'complaint_create' }, data: {} };
  assert.equal(complaintFormFor(asking).priority, 'Medium');
  assert.equal(complaintFormFor({ ...asking, data: { proposalReady: true } }), null);
});

test('admin changes go to their own screen, and residents are told they cannot', async () => {
  const { answerAdminRequest } = await import('../src/features/aiAssistant/aiAssistant.queryHelp.js');
  const admin = ['/(resident)/admin/users', '/(resident)/admin/villas', '/(resident)/admin/role-builder'].map((route) => ({ route }));
  assert.equal(answerAdminRequest('invite a new resident ravi@x.com to A-104', admin).actions[0].route, '/(resident)/admin/users');
  assert.equal(answerAdminRequest('add a new unit B-201', admin).actions[0].route, '/(resident)/admin/villas');
  assert.equal(answerAdminRequest('create a new role called Housekeeping', admin).actions[0].route, '/(resident)/admin/role-builder');
  assert.equal(answerAdminRequest('invite a new resident ravi@x.com', []).actions.length, 0);
  // Can see the users screen but not invite: no button.
  assert.equal(answerAdminRequest('invite a new resident ravi@x.com', admin, ['users:read']).actions.length, 0);
  assert.equal(answerAdminRequest('invite a new resident ravi@x.com', admin, ['users:create']).actions[0].route, '/(resident)/admin/users');
  assert.equal(answerAdminRequest('invite my friend Kumar tomorrow 5 pm', admin), null);
  assert.equal(answerAdminRequest('how many users are there?', admin), null);
});
