import test from 'node:test';
import assert from 'node:assert/strict';

import config from '../src/config/config.js';
import HttpError from '../src/utils/httpError.utils.js';
import {
  INTENTS,
  WORKFLOWS,
  detectDirectIntent,
  resolveDateExpression,
  resolveTimeExpression,
  extractAmenityName,
  analyzeConversationTurn,
  sanitizeConversationState,
  buildPromptContextInstruction,
  formatDate,
  handleMultiTurnConversationalActivity,
  extractHeadcount,
  extractVisitorPassIntentAndCount,
  extractRecordLimit,
  extractInvoiceNumber,
  extractTargetBlock,
  extractStaffDepartment,
  extractMultipleVisitors,
  extractInvoiceQueryDetails,
} from '../src/features/aiAssistant/aiAssistant.conversation.js';

import aiAssistantService, {
  setFetchImplementation,
} from '../src/features/aiAssistant/aiAssistant.service.js';

import {
  setTestServices,
  resetTestServices,
  executeAssistantTool,
} from '../src/features/aiAssistant/aiAssistant.tools.js';

// Fixed reference date: Wednesday, October 28, 2026
const FIXED_REF_DATE = new Date('2026-10-28T10:00:00+05:30');

test.beforeEach(() => {
  resetTestServices();
  setFetchImplementation(null);
  config.aiAssistant.enabled = true;
  config.aiAssistant.geminiApiKey = 'test-secret-server-key-xyz123';
  config.aiAssistant.geminiModel = 'gemini-2.0-flash';
});

test.afterEach(() => {
  resetTestServices();
  setFetchImplementation(null);
});

// -------------------------------------------------------------
// 1. Natural Language Intent Understanding across Phrasings & Typos
// -------------------------------------------------------------
test('1. NLU: Recognizes resident maintenance & dues across varied phrasings', () => {
  const duesQueries = [
    'How much maintenance do I need to pay?',
    'Show my pending dues.',
    'Any unpaid bills?',
    "What is my current month's maintenance amount?",
    'how much do i owe for maintenance',
    'pay my dues',
    'what are my unpaid invoices',
  ];

  for (const q of duesQueries) {
    const intent = detectDirectIntent(q);
    assert.equal(intent, INTENTS.RESIDENT_DUES, `Failed for query: "${q}"`);
  }
});

test('2. NLU: Recognizes community finance & society expenses across phrasings', () => {
  const financeQueries = [
    'How much did our community spend this month?',
    'Show the expenses for October.',
    'What is our total community expenses?',
    'How much was spent by society in October 2026?',
    'Community budget and balance',
    'what is our current month community expesnses',
    'out community have expense but it does not taken the data properly',
    'show all community expenses',
  ];

  for (const q of financeQueries) {
    const intent = detectDirectIntent(q);
    assert.equal(intent, INTENTS.COMMUNITY_FINANCE, `Failed for query: "${q}"`);
  }
});

test('3. NLU: Recognizes personal expense tracking queries', () => {
  const personalQueries = [
    'How much did I spend on groceries?',
    'Show my personal expense summary',
    'What did I spend this month?',
    'Check my personal budget and wallet balance',
  ];

  for (const q of personalQueries) {
    const intent = detectDirectIntent(q);
    assert.equal(intent, INTENTS.PERSONAL_EXPENSE, `Failed for query: "${q}"`);
  }
});

test('4. NLU: Recognizes amenity inquiry, availability, and bookings', () => {
  assert.equal(detectDirectIntent('What amenities can I book?'), INTENTS.AMENITY_INQUIRY);
  assert.equal(detectDirectIntent('What sports facilities do we have?'), INTENTS.AMENITY_INQUIRY);

  assert.equal(detectDirectIntent('Is badminton available tomorrow?'), INTENTS.AMENITY_AVAILABILITY);
  assert.equal(detectDirectIntent('Check gym timings'), INTENTS.AMENITY_AVAILABILITY);

  assert.equal(detectDirectIntent('I want to book an amenity'), INTENTS.AMENITY_BOOKING);
  assert.equal(detectDirectIntent('Book badminton court'), INTENTS.AMENITY_BOOKING);
  assert.equal(detectDirectIntent('Reserve the clubhouse'), INTENTS.AMENITY_BOOKING);

  assert.equal(detectDirectIntent('Show me my bookings'), INTENTS.MY_BOOKINGS);
  assert.equal(detectDirectIntent('Do I have any bookings?'), INTENTS.MY_BOOKINGS);
});

test('5. NLU: Recognizes complaints and maintenance helpdesk requests', () => {
  const complaintsQueries = [
    'Show my complaints',
    'Water leakage ticket status',
    'Raise a maintenance request for plumbing',
    'Check status of my helpdesk ticket',
  ];

  for (const q of complaintsQueries) {
    const intent = detectDirectIntent(q);
    assert.equal(intent, INTENTS.COMPLAINTS_HELPDESK, `Failed for query: "${q}"`);
  }
});

test('6. NLU: Recognizes visitor management requests', () => {
  const visitorQueries = [
    'Who visited today?',
    'Create a visitor pass for Rahul',
    'Invite a guest to my villa',
    'Show gate entry console',
  ];

  for (const q of visitorQueries) {
    const intent = detectDirectIntent(q);
    assert.equal(intent, INTENTS.VISITOR_MANAGEMENT, `Failed for query: "${q}"`);
  }
});

// -------------------------------------------------------------
// 2. Relative Date & Time Interpretation
// -------------------------------------------------------------
test('7. Date Resolution: Correctly resolves relative date expressions from reference date', () => {
  // FIXED_REF_DATE is Wednesday, Oct 28, 2026

  const todayRes = resolveDateExpression('today', FIXED_REF_DATE);
  assert.equal(todayRes.date, '2026-10-28');

  const tmrRes = resolveDateExpression('tomorrow', FIXED_REF_DATE);
  assert.equal(tmrRes.date, '2026-10-29');

  const datRes = resolveDateExpression('day after tomorrow', FIXED_REF_DATE);
  assert.equal(datRes.date, '2026-10-30');

  // Next week: Wednesday -> Next Monday (Nov 02) to Next Sunday (Nov 08)
  const nextWeekRes = resolveDateExpression('what about next week?', FIXED_REF_DATE);
  assert.equal(nextWeekRes.type, 'range');
  assert.equal(nextWeekRes.startDate, '2026-11-02');
  assert.equal(nextWeekRes.endDate, '2026-11-08');

  // This weekend: Saturday (Oct 31) to Sunday (Nov 01)
  const weekendRes = resolveDateExpression('this weekend', FIXED_REF_DATE);
  assert.equal(weekendRes.type, 'range');
  assert.equal(weekendRes.startDate, '2026-10-31');
  assert.equal(weekendRes.endDate, '2026-11-01');

  // Weekday: "Saturday" -> Oct 31, 2026
  const satRes = resolveDateExpression('Saturday', FIXED_REF_DATE);
  assert.equal(satRes.date, '2026-10-31');
});

test('8. Time Resolution: Resolves 12-hour, 24-hour, and approximate times', () => {
  assert.equal(resolveTimeExpression('Saturday at 6 PM'), '18:00');
  assert.equal(resolveTimeExpression('6:30 pm'), '18:30');
  assert.equal(resolveTimeExpression('9 AM'), '09:00');
  assert.equal(resolveTimeExpression('10:15 am'), '10:15');
  assert.equal(resolveTimeExpression('18:00'), '18:00');
  assert.equal(resolveTimeExpression('morning'), '09:00');
  assert.equal(resolveTimeExpression('evening'), '18:00');
});

test('9. Amenity Extraction: Identifies canonical amenities and aliases', () => {
  assert.equal(extractAmenityName('The clubhouse'), 'Clubhouse');
  assert.equal(extractAmenityName('Book badminton court 2'), 'Badminton');
  assert.equal(extractAmenityName('Can I use the swimming pool?'), 'Swimming Pool');
  assert.equal(extractAmenityName('Check the gym'), 'Gym');
  assert.equal(extractAmenityName('Tennis court booking'), 'Tennis');
});

// -------------------------------------------------------------
// 3. Multi-Turn Clarification vs. Confirmation State Machine
// -------------------------------------------------------------
test('10. Multi-Turn: Step-by-step intake for amenity booking with clarification and confirmation', () => {
  // Step 1: User expresses booking intent without details
  const step1 = analyzeConversationTurn('I want to book an amenity', null, [], FIXED_REF_DATE);
  assert.equal(step1.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(step1.workflow, WORKFLOWS.AMENITY_BOOKING_INTAKE);
  assert.deepEqual(step1.missingFields, ['amenityName', 'date', 'slotTime']);
  assert.equal(step1.interactionType, 'clarification');
  assert.match(step1.nextQuestion, /Which amenity would you like to book/i);
  assert.equal(step1.awaitingConfirmation, false);

  // Step 2: User responds with amenity name ("The clubhouse")
  const step2 = analyzeConversationTurn('The clubhouse.', step1, [], FIXED_REF_DATE);
  assert.equal(step2.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(step2.workflow, WORKFLOWS.AMENITY_BOOKING_INTAKE);
  assert.equal(step2.collectedDetails.amenityName, 'Clubhouse');
  assert.deepEqual(step2.missingFields, ['date', 'slotTime']);
  assert.equal(step2.interactionType, 'clarification');
  assert.match(step2.nextQuestion, /(?:What date would you like to book the Clubhouse|Clubhouse.*Booking Template)/i);
  assert.equal(step2.awaitingConfirmation, false);

  // Step 3: User responds with date and time ("Saturday at 6 PM")
  const step3 = analyzeConversationTurn('Saturday at 6 PM.', step2, [], FIXED_REF_DATE);
  assert.equal(step3.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(step3.workflow, WORKFLOWS.AMENITY_BOOKING_READY);
  assert.equal(step3.collectedDetails.amenityName, 'Clubhouse');
  assert.equal(step3.collectedDetails.date, '2026-10-31');
  assert.equal(step3.collectedDetails.slotTime, '18:00');
  assert.deepEqual(step3.missingFields, []);
  assert.equal(step3.interactionType, 'confirmation');
  assert.equal(step3.awaitingConfirmation, true);
});

// -------------------------------------------------------------
// 4. Task Switching
// -------------------------------------------------------------
test('11. Task Switching: Cleanly resets in-progress booking workflow when user pivots to dues', () => {
  // Start in-progress booking workflow
  const bookingState = {
    activeIntent: INTENTS.AMENITY_BOOKING,
    workflow: WORKFLOWS.AMENITY_BOOKING_INTAKE,
    collectedDetails: { amenityName: 'Clubhouse' },
    missingFields: ['date', 'slotTime'],
    nextQuestion: 'What date would you like to book the Clubhouse for?',
    interactionType: 'clarification',
    awaitingConfirmation: false,
  };

  // User pivots to an unrelated task: "Wait, how much maintenance do I need to pay?"
  const switchedState = analyzeConversationTurn(
    'Wait, how much maintenance do I need to pay?',
    bookingState,
    [],
    FIXED_REF_DATE
  );

  assert.equal(switchedState.activeIntent, INTENTS.RESIDENT_DUES);
  assert.equal(switchedState.workflow, null);
  assert.deepEqual(switchedState.collectedDetails, {});
  assert.deepEqual(switchedState.missingFields, []);
  assert.equal(switchedState.interactionType, 'answering');
  assert.equal(switchedState.awaitingConfirmation, false);
});

// -------------------------------------------------------------
// 5. Follow-Up Queries referencing Prior Context
// -------------------------------------------------------------
test('12. Follow-Up: "What about next week?" retains my_bookings intent with resolved date range', () => {
  const previousState = {
    activeIntent: INTENTS.MY_BOOKINGS,
    workflow: null,
    collectedDetails: {},
    missingFields: [],
    nextQuestion: null,
    interactionType: 'answering',
    awaitingConfirmation: false,
  };

  const followUpState = analyzeConversationTurn('What about next week?', previousState, [], FIXED_REF_DATE);

  assert.equal(followUpState.activeIntent, INTENTS.MY_BOOKINGS);
  assert.equal(followUpState.collectedDetails.dateRangeLabel, 'Next week');
  assert.equal(followUpState.collectedDetails.startDate, '2026-11-02');
  assert.equal(followUpState.collectedDetails.endDate, '2026-11-08');
  assert.equal(followUpState.interactionType, 'answering');
});

// -------------------------------------------------------------
// 6. Tool Calling with Date Range & Empty Result Distinction
// -------------------------------------------------------------
test('13. Tool Calling: get_my_bookings tool accepts startDate and endDate filters', async () => {
  let passedFilters = null;
  setTestServices({
    amenityBookingService: {
      getMyBookings: async (userId, orgId, filters) => {
        passedFilters = filters;
        return [
          {
            _id: 'book_101',
            amenityName: 'Badminton Court 1',
            bookingDate: '2026-11-03',
            startTime: '07:00',
            endTime: '08:00',
            status: 'confirmed',
            qrCode: 'qr_pass_123',
          },
        ];
      },
    },
  });

  const user = { id: 'user_test', orgId: 'org_test' };
  const tenant = { orgId: 'org_test' };

  const result = await executeAssistantTool(
    user,
    tenant,
    'get_my_bookings',
    {
      startDate: '2026-11-02',
      endDate: '2026-11-08',
      dateRangeLabel: 'Next week',
    },
    [{ id: 'amenities_my_booking', route: '/(resident)/amenities/my-bookings' }]
  );

  assert.equal(result.success, true);
  assert.deepEqual(passedFilters, { startDate: '2026-11-02', endDate: '2026-11-08' });
  assert.equal(result.data.count, 1);
  assert.equal(result.data.dateRangeLabel, 'Next week');
  assert.equal(result.data.bookings[0].amenityName, 'Badminton Court 1');
});

test('14. Result Discrimination: Distinguishes empty bookings from service error', async () => {
  // Case A: Genuine empty dataset (user has 0 bookings for next week)
  setTestServices({
    amenityBookingService: {
      getMyBookings: async () => [],
    },
  });

  const user = { id: 'user_test', orgId: 'org_test' };
  const tenant = { orgId: 'org_test' };

  const emptyResult = await executeAssistantTool(
    user,
    tenant,
    'get_my_bookings',
    { startDate: '2026-11-02', endDate: '2026-11-08', dateRangeLabel: 'Next week' }
  );

  assert.equal(emptyResult.success, true);
  assert.equal(emptyResult.data.count, 0);
  assert.match(emptyResult.data.emptyMessage, /do not have any active amenity bookings Next week/i);

  // Case B: Backend service failure
  setTestServices({
    amenityBookingService: null, // Service unavailable
  });

  const failureResult = await executeAssistantTool(
    user,
    tenant,
    'get_my_bookings',
    { startDate: '2026-11-02' }
  );

  assert.equal(failureResult.success, false);
  assert.match(failureResult.error, /service is currently unavailable/i);
});

// -------------------------------------------------------------
// 7. Sanitization & Resilience
// -------------------------------------------------------------
test('15. Security: Sanitizes conversation state to prevent prototype pollution and bound lengths', () => {
  const maliciousState = {
    __proto__: { polluted: true },
    activeIntent: 'a'.repeat(500),
    workflow: 'valid_workflow',
    interactionType: 'invalid_type',
    awaitingConfirmation: 'truthy_value',
    missingFields: ['field1', 'b'.repeat(1000)],
    collectedDetails: {
      amenityName: 'Clubhouse',
      ['c'.repeat(200)]: 'value',
    },
  };

  const clean = sanitizeConversationState(maliciousState);

  assert.equal(clean.activeIntent.length, 50);
  assert.equal(clean.interactionType, 'answering'); // Falls back to safe default
  assert.equal(clean.awaitingConfirmation, true);
  assert.equal(clean.missingFields[1].length, 50);
  assert.equal(clean.collectedDetails.amenityName, 'Clubhouse');
  assert.equal(Object.prototype.polluted, undefined);
});

// -------------------------------------------------------------
// 8. End-to-End Chat Generation with Conversation State Flow
// -------------------------------------------------------------
test('16. End-to-End: generateChatResponse returns conversationState and handles multi-turn clarification', async () => {
  // Mock Gemini responding to booking clarification
  setFetchImplementation(async (url, opts) => {
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: 'Which amenity would you like to book? We have Badminton Courts, Tennis Courts, Clubhouse, and the Swimming Pool available.',
                },
              ],
            },
          },
        ],
      }),
    };
  });

  const user = { id: 'u1', orgId: 'org1', permissions: ['amenities:my_booking'] };
  const tenant = { orgId: 'org1' };

  const res = await aiAssistantService.generateChatResponse(user, tenant, {
    message: 'I want to book an amenity',
    history: [],
    context: { referenceDate: '2026-10-28T10:00:00+05:30' },
  });

  assert.equal(res.status, 'clarification');
  assert.ok(res.conversationState);
  assert.equal(res.conversationState.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(res.conversationState.workflow, WORKFLOWS.AMENITY_BOOKING_INTAKE);
  assert.deepEqual(res.conversationState.missingFields, ['amenityName', 'date', 'slotTime']);
  assert.match(res.message, /Which amenity would you like to book/i);
});

test('17. End-to-End: Task Switching resets state on live assistant call', async () => {
  // Mock Gemini responding to dues question
  setTestServices({
    invoiceServices: {
      getUserDuesOverview: async () => ({
        personalDues: { totalOutstanding: 2500, overdueAmount: 0 },
        recentInvoices: [{ invoiceNumber: 'INV-2026-10-01', totalAmount: 2500, status: 'UNPAID' }],
      }),
    },
  });

  setFetchImplementation(async (url, opts) => {
    const body = JSON.parse(opts.body);
    const hasFunctionResponse = body.contents.some((c) => (c.role === 'function' || c.role === 'user') && c.parts?.some((p) => p.functionResponse));

    if (!hasFunctionResponse) {
      // Step 1: Model calls get_resident_dues_and_invoices
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    functionCall: {
                      name: 'get_resident_dues_and_invoices',
                      args: {},
                    },
                  },
                ],
              },
            },
          ],
        }),
      };
    }

    // Step 2: Final response
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: 'You have a pending maintenance charge of ₹2,500 on invoice INV-2026-10-01.',
                },
              ],
            },
          },
        ],
      }),
    };
  });

  const user = { id: 'u1', orgId: 'org1', permissions: ['billing:my_invoices'] };
  const tenant = { orgId: 'org1' };

  // Previous state was in amenity booking intake
  const priorBookingState = {
    activeIntent: INTENTS.AMENITY_BOOKING,
    workflow: WORKFLOWS.AMENITY_BOOKING_INTAKE,
    collectedDetails: { amenityName: 'Clubhouse' },
    missingFields: ['date', 'slotTime'],
    nextQuestion: 'What date would you like to book the Clubhouse for?',
    interactionType: 'clarification',
    awaitingConfirmation: false,
  };

  const res = await aiAssistantService.generateChatResponse(user, tenant, {
    message: 'Wait, how much maintenance do I need to pay?',
    history: [],
    context: {
      conversationState: priorBookingState,
      referenceDate: '2026-10-28T10:00:00+05:30',
    },
  });

  assert.equal(res.status, 'success');
  assert.equal(res.conversationState.activeIntent, INTENTS.RESIDENT_DUES);
  assert.equal(res.conversationState.workflow, null);
  assert.deepEqual(res.conversationState.collectedDetails, {});
  assert.match(res.message, /2,500/i);
});

test('18. Realistic Workflows: Accurately detects and maps all 9 Priority 4 real-world queries', () => {
  const cases = [
    { text: 'What were my community expenses this month?', expected: INTENTS.COMMUNITY_FINANCE },
    { text: 'Show my pending maintenance dues.', expected: INTENTS.RESIDENT_DUES },
    { text: 'Show my complaints.', expected: INTENTS.COMPLAINTS_HELPDESK },
    { text: 'Show the latest community notices.', expected: INTENTS.COMMUNITY_NOTICES },
    { text: 'Who is assigned to my unit?', expected: INTENTS.STAFF_DIRECTORY },
    { text: 'Show the active community polls.', expected: INTENTS.COMMUNITY_POLLS },
    { text: 'Vote for option 2 in this poll.', expected: INTENTS.COMMUNITY_POLLS },
    { text: 'Book the gym tomorrow at 6 PM.', expected: INTENTS.AMENITY_BOOKING },
    { text: 'Record a personal expense of 450 rupees for groceries.', expected: INTENTS.PERSONAL_EXPENSE_CREATE },
  ];

  for (const c of cases) {
    const detected = detectDirectIntent(c.text);
    assert.equal(detected, c.expected, `Query "${c.text}" should map to intent "${c.expected}", got "${detected}"`);
  }
});

test('19. NLU & Intent: Correctly detects Amenity Facility Creation for complex natural language admin prompt', () => {
  const query = 'create one amenities in ameniities in amenity master Basketball Court slot based with per slot rupees of 500 for the maximum member of 10';
  const detected = detectDirectIntent(query);
  assert.equal(detected, INTENTS.AMENITY_CREATE);

  const turnState = analyzeConversationTurn(query, null, [], FIXED_REF_DATE);
  assert.equal(turnState.activeIntent, INTENTS.AMENITY_CREATE);
  assert.equal(turnState.workflow, WORKFLOWS.AMENITY_CREATE_READY);
  assert.equal(turnState.collectedDetails.name, 'Basketball');
  assert.equal(turnState.collectedDetails.ratePerHour, 500);
  assert.equal(turnState.collectedDetails.capacity, 10);
  assert.equal(turnState.awaitingConfirmation, true);
});

test('20. NLU & Intent: Correctly detects Maintenance Assessment Creation for user prompt with typo', () => {
  const query = 'create a new assestement for the billing and invoice page for all users name november maintenance amount of 10000';
  const detected = detectDirectIntent(query);
  assert.equal(detected, INTENTS.ASSESSMENT_CREATE);

  const turnState = analyzeConversationTurn(query, null, [], FIXED_REF_DATE);
  assert.equal(turnState.activeIntent, INTENTS.ASSESSMENT_CREATE);
  assert.equal(turnState.workflow, WORKFLOWS.ASSESSMENT_CREATE_READY);
  assert.equal(turnState.collectedDetails.name, 'November maintenance');
  assert.equal(turnState.collectedDetails.flatAmount, 10000);
  assert.equal(turnState.collectedDetails.targetScopeType, 'ALL_COMMUNITY');
  assert.equal(turnState.awaitingConfirmation, true);
});

test('21. NLU & Intent: Correctly detects Amenity Facility Creation with user typo "create a amentity"', () => {
  const query = 'create a amentity for tennis court';
  const detected = detectDirectIntent(query);
  assert.equal(detected, INTENTS.AMENITY_CREATE);

  const turnState = analyzeConversationTurn(query, null, [], FIXED_REF_DATE);
  assert.equal(turnState.activeIntent, INTENTS.AMENITY_CREATE);
  assert.equal(turnState.workflow, WORKFLOWS.AMENITY_CREATE_READY);
  assert.equal(turnState.collectedDetails.name, 'Tennis');
});

test('22. NLU & Intent: Correctly detects Community Poll Creation and extracts question and options', () => {
  const query = 'create a poll on whether to renovate the pool with options Yes, No, Maybe';
  const detected = detectDirectIntent(query);
  assert.equal(detected, INTENTS.POLL_CREATE);

  const turnState = analyzeConversationTurn(query, null, [], FIXED_REF_DATE);
  assert.equal(turnState.activeIntent, INTENTS.POLL_CREATE);
  assert.equal(turnState.workflow, WORKFLOWS.POLL_CREATE_READY);
  assert.match(turnState.collectedDetails.question, /whether to renovate the pool/i);
  assert.deepEqual(turnState.collectedDetails.options, ['Yes', 'No', 'Maybe']);
  assert.equal(turnState.awaitingConfirmation, true);
});

test('23. NLU & Intent: Correctly detects Notice Board Publication and extracts title and priority', () => {
  const query = 'post a notice on water shutdown tomorrow at 10am priority high';
  const detected = detectDirectIntent(query);
  assert.equal(detected, INTENTS.NOTICE_CREATE);

  const turnState = analyzeConversationTurn(query, null, [], FIXED_REF_DATE);
  assert.equal(turnState.activeIntent, INTENTS.NOTICE_CREATE);
  assert.equal(turnState.workflow, WORKFLOWS.NOTICE_CREATE_READY);
  assert.match(turnState.collectedDetails.title, /water shutdown/i);
  assert.equal(turnState.collectedDetails.priority, 'High');
  assert.equal(turnState.collectedDetails.category, 'Maintenance');
  assert.equal(turnState.awaitingConfirmation, true);
});

test('24. Phase 3 NL Requests: All 12 primary voice requests resolve to intended canonical intents', () => {
  const testMatrix = [
    { query: 'Show my outstanding maintenance dues.', expected: INTENTS.RESIDENT_DUES },
    { query: 'How much did I spend on groceries this month?', expected: INTENTS.PERSONAL_EXPENSE },
    { query: 'Show my open complaints.', expected: INTENTS.COMPLAINTS_HELPDESK },
    { query: 'Show my visitor passes.', expected: INTENTS.VISITOR_MANAGEMENT },
    { query: 'Check swimming pool availability tomorrow.', expected: INTENTS.AMENITY_AVAILABILITY },
    { query: 'Book the swimming pool at 6 PM.', expected: INTENTS.AMENITY_BOOKING },
    { query: 'Cancel my booking.', expected: INTENTS.AMENITY_CANCELLATION },
    { query: 'Report a water leakage complaint.', expected: INTENTS.COMPLAINT_CREATE },
    { query: 'Create a poll about clubhouse renovation.', expected: INTENTS.POLL_CREATE },
    { query: "Publish a notice about tomorrow's water interruption.", expected: INTENTS.NOTICE_CREATE },
    { query: 'How much did our community spend this month?', expected: INTENTS.COMMUNITY_FINANCE },
    { query: 'Open the amenities screen.', expected: INTENTS.AMENITY_INQUIRY },
  ];

  for (const item of testMatrix) {
    const detected = detectDirectIntent(item.query);
    assert.equal(
      detected,
      item.expected,
      `Failed to match intent for "${item.query}". Expected ${item.expected}, got ${detected}`
    );
  }
});

test('25. One-Message Checklist: Bare "Create a new amenity" triggers AMENITY_CREATE_INTAKE with all-in-one checklist prompt', () => {
  const result = analyzeConversationTurn('Create a new amenity.', null, [], FIXED_REF_DATE);

  assert.equal(result.workflow, WORKFLOWS.AMENITY_CREATE_INTAKE);
  assert.equal(result.awaitingConfirmation, false);
  assert.ok(result.nextQuestion.includes('Amenity name:'));
  assert.ok(result.nextQuestion.includes('Amenity type:'));
  assert.ok(result.nextQuestion.includes('Maximum capacity:'));
  assert.ok(result.nextQuestion.includes('Booking rate:'));
});

test('26. One-Message Multi-Field Parse: Complete one-line answer satisfies all fields and transitions to AMENITY_CREATE_READY', () => {
  const activeState = {
    workflow: WORKFLOWS.AMENITY_CREATE_INTAKE,
    activeIntent: INTENTS.AMENITY_CREATE,
    missingFields: ['name', 'type', 'capacity', 'pricing', 'operatingHours'],
    collectedDetails: {},
    awaitingConfirmation: false,
  };

  const result = analyzeConversationTurn(
    'Create Sky Lounge, a clubhouse for 50 people, ₹2,000 per slot, open from 6 AM to 10 PM every day.',
    activeState,
    [],
    FIXED_REF_DATE
  );

  assert.equal(result.workflow, WORKFLOWS.AMENITY_CREATE_READY);
  assert.equal(result.awaitingConfirmation, true);
  assert.equal(result.collectedDetails.name, 'Sky Lounge');
  assert.equal(result.collectedDetails.type, 'clubhouse');
  assert.equal(result.collectedDetails.capacity, 50);
  assert.equal(result.collectedDetails.pricing?.rate, 2000);
  assert.equal(result.collectedDetails.operatingHours?.open, '06:00');
  assert.equal(result.collectedDetails.operatingHours?.close, '22:00');
  assert.ok(result.nextQuestion.includes('Sky Lounge'));
  assert.ok(result.nextQuestion.includes('confirm'));
});

test('27. One-Message Checklist: Bare "Create a notice" triggers NOTICE_CREATE_INTAKE with all-in-one prompt', () => {
  const result = analyzeConversationTurn('Create a notice.', null, [], FIXED_REF_DATE);

  assert.equal(result.workflow, WORKFLOWS.NOTICE_CREATE_INTAKE);
  assert.equal(result.awaitingConfirmation, false);
  assert.ok(/Notice title:/i.test(result.nextQuestion));
  assert.ok(/Announcement Message:/i.test(result.nextQuestion));
  assert.ok(/Priority:/i.test(result.nextQuestion));
  assert.ok(/Category:/i.test(result.nextQuestion));
});

test('28. Corrections Handling: User can update details without resetting or starting over', () => {
  const readyState = {
    workflow: WORKFLOWS.AMENITY_CREATE_READY,
    activeIntent: INTENTS.AMENITY_CREATE,
    missingFields: [],
    collectedDetails: {
      name: 'Sky Lounge',
      type: 'clubhouse',
      capacity: 50,
      pricing: { rate: 2000, type: 'hourly' },
      ratePerHour: 2000,
      operatingHours: { open: '06:00', close: '22:00' },
    },
    awaitingConfirmation: true,
  };

  // User corrects capacity to 75 people and rate to ₹1500
  const result = analyzeConversationTurn(
    'Actually make it 75 people and rate ₹1,500.',
    readyState,
    [],
    FIXED_REF_DATE
  );

  assert.equal(result.workflow, WORKFLOWS.AMENITY_CREATE_READY);
  assert.equal(result.awaitingConfirmation, true);
  assert.equal(result.collectedDetails.name, 'Sky Lounge');
  assert.equal(result.collectedDetails.capacity, 75);
  assert.equal(result.collectedDetails.pricing?.rate, 1500);
});

test('29. Visitor Pass Intake: Bare query asks friendly and natural conversational question', () => {
  const result = analyzeConversationTurn('Invite a guest.', null, [], FIXED_REF_DATE);

  assert.equal(result.workflow, WORKFLOWS.VISITOR_PASS_INTAKE);
  assert.equal(result.awaitingConfirmation, false);
  assert.ok(/who is visiting/i.test(result.nextQuestion));
});

test('30. Multi-Attribute Natural Visitor Pass: "Rahul tomorrow at 5 PM" resolves directly to READY with confirmation', () => {
  const result = analyzeConversationTurn('Invite Rahul tomorrow at 5 PM.', null, [], FIXED_REF_DATE);

  assert.equal(result.workflow, WORKFLOWS.VISITOR_PASS_READY);
  assert.equal(result.awaitingConfirmation, true);
  assert.equal(result.collectedDetails.visitorName, 'Rahul');
  assert.equal(result.collectedDetails.date, '2026-10-29');
  assert.equal(result.collectedDetails.slotTime, '17:00');
});

test('31. NLU Expansion: Diverse conversational phrasings map accurately', () => {
  assert.equal(detectDirectIntent("What's available in our community?"), INTENTS.AMENITY_INQUIRY);
  assert.equal(detectDirectIntent('What is available in our community?'), INTENTS.AMENITY_INQUIRY);
  assert.equal(detectDirectIntent('Where is most of our maintenance money going?'), INTENTS.COMMUNITY_FINANCE);
  assert.equal(detectDirectIntent('What are our biggest expenses?'), INTENTS.COMMUNITY_FINANCE);
  assert.equal(detectDirectIntent('I need the clubhouse on Sunday'), INTENTS.AMENITY_BOOKING);
});

test('32. Multi-Turn Context: Ordinal resolution ("the second one") from recent assistant history', () => {
  const history = [
    { role: 'user', content: 'What amenities do we have?' },
    { role: 'assistant', content: 'We have: 1. Tennis Court, 2. Swimming Pool, 3. Clubhouse.' },
  ];

  const result = analyzeConversationTurn(
    'Is the second one available tomorrow?',
    null,
    history,
    FIXED_REF_DATE
  );

  assert.equal(result.activeIntent, INTENTS.AMENITY_AVAILABILITY);
  assert.equal(result.collectedDetails.amenityName?.toLowerCase(), 'swimming pool');
  assert.equal(result.collectedDetails.date, '2026-10-29');
});

test('33. Multi-Turn Context: Time span ("from 6 to 7") and cancellation ("cancel that") resolution', () => {
  const bookingState = {
    workflow: WORKFLOWS.AMENITY_BOOKING_READY,
    activeIntent: INTENTS.AMENITY_BOOKING,
    collectedDetails: {
      amenityName: 'Badminton Court',
      date: '2026-10-29',
      slotTime: '18:00',
    },
    awaitingConfirmation: true,
  };

  // User says cancel that
  const cancelResult = analyzeConversationTurn('Cancel that please', bookingState, [], FIXED_REF_DATE);
  assert.equal(cancelResult.actionCancelled, true);
  assert.equal(cancelResult.workflow, null);

  // Time span resolution
  const timeRes = resolveTimeExpression('from 6 to 7 pm');
  assert.equal(timeRes, '18:00');
});

test('34. Amenity Booking: Natural language attendee counts & multiple people correctly parsed', () => {
  const t1 = analyzeConversationTurn('Book the clubhouse for 2 members.', null, [], FIXED_REF_DATE);
  assert.equal(t1.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(t1.collectedDetails.amenityName, 'Clubhouse');
  assert.equal(t1.collectedDetails.headcount, 2);

  const t2 = analyzeConversationTurn('Book the gym for me and my friend.', null, [], FIXED_REF_DATE);
  assert.equal(t2.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(t2.collectedDetails.amenityName, 'Gym');
  assert.equal(t2.collectedDetails.headcount, 2);

  const t3 = analyzeConversationTurn('We are four people. Can we book the party hall?', null, [], FIXED_REF_DATE);
  assert.equal(t3.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(t3.collectedDetails.amenityName, 'Clubhouse');
  assert.equal(t3.collectedDetails.headcount, 4);

  const t4 = analyzeConversationTurn('I need a badminton court for two players tomorrow evening.', null, [], FIXED_REF_DATE);
  assert.equal(t4.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(t4.collectedDetails.amenityName, 'Badminton');
  assert.equal(t4.collectedDetails.headcount, 2);
  assert.equal(t4.collectedDetails.date, '2026-10-29');

  const t5 = analyzeConversationTurn('Reserve the clubhouse for 5 people on Sunday at 6 PM.', null, [], FIXED_REF_DATE);
  assert.equal(t5.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(t5.collectedDetails.amenityName, 'Clubhouse');
  assert.equal(t5.collectedDetails.headcount, 5);
  assert.equal(t5.collectedDetails.date, '2026-11-01');
  assert.equal(t5.collectedDetails.slotTime, '18:00');
  assert.equal(t5.awaitingConfirmation, true);
});

test('35. Amenity Booking: Attendee count correction in-flight without restarting workflow', () => {
  const readyState = {
    workflow: WORKFLOWS.AMENITY_BOOKING_READY,
    activeIntent: INTENTS.AMENITY_BOOKING,
    collectedDetails: {
      amenityName: 'Clubhouse',
      headcount: 2,
      date: '2026-10-29',
      slotTime: '18:00',
    },
    missingFields: [],
    awaitingConfirmation: true,
  };

  const updated = analyzeConversationTurn('Change the booking to 4 members.', readyState, [], FIXED_REF_DATE);
  assert.equal(updated.workflow, WORKFLOWS.AMENITY_BOOKING_READY);
  assert.equal(updated.collectedDetails.amenityName, 'Clubhouse');
  assert.equal(updated.collectedDetails.headcount, 4);
  assert.equal(updated.awaitingConfirmation, true);
});

test('36. Visitor Pass: Group vs separate pass extraction & process inquiry understanding', () => {
  const v1 = extractVisitorPassIntentAndCount('Create a visitor pass for 2 people.');
  assert.equal(v1.count, 2);
  assert.equal(v1.isGroup, true);
  assert.equal(v1.isSeparate, false);

  const v2 = extractVisitorPassIntentAndCount('Create separate passes for three visitors.');
  assert.equal(v2.count, 3);
  assert.equal(v2.isSeparate, true);

  const v3 = extractVisitorPassIntentAndCount('Create one pass for me and two guests.');
  assert.equal(v3.count, 2);
  assert.equal(v3.isGroup, true);

  const v4 = extractVisitorPassIntentAndCount('My family of four is coming. How do I register them?');
  assert.equal(v4.count, 4);
  assert.equal(v4.isInfo, true);

  const v5 = extractVisitorPassIntentAndCount('Add another visitor to the pass.');
  assert.equal(v5.isAddAnother, true);

  const v6 = extractVisitorPassIntentAndCount('Change the visitor count from 2 to 3.');
  assert.equal(v6.count, 3);
});

test('37. Reusable Entity Extraction: Record limits across Billing, Notices, and Complaints', () => {
  const limitPayments = extractRecordLimit('Show my last three payments.');
  assert.equal(limitPayments, 3);

  const limitNotices = extractRecordLimit('Show the latest three notices.');
  assert.equal(limitNotices, 3);

  const limitComplaints = extractRecordLimit('Check my last three complaints.');
  assert.equal(limitComplaints, 3);

  const limitDefault = extractRecordLimit('Show notices.');
  assert.equal(limitDefault, 5);
});

test('38. Reusable Entity Extraction: Invoices, Staff Dept, and Target Block scoping', () => {
  const inv = extractInvoiceNumber('Find invoice number 102.');
  assert.equal(inv, '102');

  const dept = extractStaffDepartment('Show me the security staff.');
  assert.equal(dept, 'Security');

  const block = extractTargetBlock('Show notices for Block B.');
  assert.equal(block, 'B');

  const staffBlock = extractTargetBlock('How many staff members are assigned to Block B?');
  assert.equal(staffBlock, 'B');
});

test('39. Scenario A & D: Booking without amenity + Ordinal resolution preserves all details', () => {
  // Scenario A: User specifies details without amenity name
  const turn1 = analyzeConversationTurn('Book an amenity for four members tomorrow evening.', null, [], FIXED_REF_DATE);
  assert.equal(turn1.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(turn1.workflow, WORKFLOWS.AMENITY_BOOKING_INTAKE);
  assert.equal(turn1.collectedDetails.headcount, 4);
  assert.equal(turn1.collectedDetails.date, '2026-10-29');
  assert.equal(turn1.collectedDetails.timePreference, 'evening');
  assert.equal(turn1.missingFields.includes('amenityName'), true);

  // Scenario D: Assistant presented options: 1. Swimming Pool, 2. Badminton Court
  const history = [
    { role: 'user', text: 'Book an amenity for four members tomorrow evening.' },
    { role: 'model', text: 'Here are the available community amenities you can book:\n1. Swimming Pool\n2. Badminton Court\n3. Clubhouse' }
  ];
  turn1.presentedAmenities = ['Swimming Pool', 'Badminton Court', 'Clubhouse'];

  const turn2 = analyzeConversationTurn('The second one.', turn1, history, FIXED_REF_DATE);
  assert.equal(turn2.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(turn2.workflow, WORKFLOWS.AMENITY_BOOKING_INTAKE);
  assert.equal(turn2.collectedDetails.amenityName, 'Badminton Court');
  assert.equal(turn2.collectedDetails.headcount, 4);
  assert.equal(turn2.collectedDetails.date, '2026-10-29');
  assert.equal(turn2.collectedDetails.timePreference, 'evening');
});

test('40. Scenario B: Amenity specified with time range resolves to READY', () => {
  const t = analyzeConversationTurn('Book the badminton court tomorrow from 6 PM to 7 PM for four members.', null, [], FIXED_REF_DATE);
  assert.equal(t.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(t.workflow, WORKFLOWS.AMENITY_BOOKING_READY);
  assert.equal(t.collectedDetails.amenityName, 'Badminton');
  assert.equal(t.collectedDetails.date, '2026-10-29');
  assert.equal(t.collectedDetails.slotTime, '18:00');
  assert.equal(t.collectedDetails.endTime, '19:00');
  assert.equal(t.collectedDetails.headcount, 4);
  assert.equal(t.awaitingConfirmation, true);
});

test('41. Scenario C: Several details in one message including time range and family notes', () => {
  const t = analyzeConversationTurn('Reserve the swimming pool this Sunday from 7 to 8 AM for six people, and include my family members.', null, [], FIXED_REF_DATE);
  assert.equal(t.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(t.workflow, WORKFLOWS.AMENITY_BOOKING_READY);
  assert.equal(t.collectedDetails.amenityName, 'Swimming Pool');
  assert.equal(t.collectedDetails.slotTime, '07:00');
  assert.equal(t.collectedDetails.endTime, '08:00');
  assert.equal(t.collectedDetails.headcount, 6);
  assert.equal(t.collectedDetails.includeFamily, true);
  assert.equal(t.awaitingConfirmation, true);
});

test('42. Scenario E: User changes time and participant count in-flight without restarting', () => {
  const readyState = {
    activeIntent: INTENTS.AMENITY_BOOKING,
    workflow: WORKFLOWS.AMENITY_BOOKING_READY,
    collectedDetails: {
      amenityName: 'Badminton',
      headcount: 4,
      date: '2026-10-29',
      dateLabel: 'Tomorrow',
      slotTime: '18:00',
    },
    missingFields: [],
    nextQuestion: null,
    interactionType: 'confirmation',
    awaitingConfirmation: true,
  };

  const updated = analyzeConversationTurn('Change it to 7:30 PM and make it five people.', readyState, [], FIXED_REF_DATE);
  assert.equal(updated.workflow, WORKFLOWS.AMENITY_BOOKING_READY);
  assert.equal(updated.collectedDetails.amenityName, 'Badminton');
  assert.equal(updated.collectedDetails.date, '2026-10-29');
  assert.equal(updated.collectedDetails.slotTime, '19:30');
  assert.equal(updated.collectedDetails.headcount, 5);
  assert.equal(updated.awaitingConfirmation, true);
});

test('43. Scenario G: Incomplete hall booking asks for missing date and time together', () => {
  const t = analyzeConversationTurn('Book the hall for my family.', null, [], FIXED_REF_DATE);
  assert.equal(t.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(t.workflow, WORKFLOWS.AMENITY_BOOKING_INTAKE);
  assert.equal(t.collectedDetails.amenityName, 'Clubhouse');
  assert.equal(t.collectedDetails.headcount, 4);
  assert.equal(t.missingFields.includes('date'), true);
  assert.equal(t.missingFields.includes('slotTime'), true);
  assert.equal(t.nextQuestion.includes('Clubhouse'), true);
});

test('44. Scenario H: Multiple amenities requested in one message are guided sequentially', () => {
  const t = analyzeConversationTurn('Book the badminton court on Saturday and the party hall on Sunday for eight people.', null, [], FIXED_REF_DATE);
  assert.equal(t.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(t.workflow, WORKFLOWS.AMENITY_BOOKING_INTAKE);
  assert.equal(t.collectedDetails.multipleAmenities.length, 2);
  assert.equal(t.collectedDetails.multipleAmenities.includes('Badminton'), true);
  assert.equal(t.collectedDetails.multipleAmenities.includes('Clubhouse'), true);
  assert.equal(t.nextQuestion.includes('individually'), true);
});

test('45. Multi-Participant natural language variations', () => {
  const h1 = extractHeadcount('Book for four adults and two children.');
  assert.equal(h1, 6);

  const h2 = extractHeadcount('Book for six people, including me.');
  assert.equal(h2, 6);

  const h3 = extractHeadcount('Book for six guests besides me.');
  assert.equal(h3, 7);

  const h4 = extractHeadcount('Add my wife and two children.');
  assert.equal(h4, 3);
});

test('46. Multi-Visitor extraction and Invoice query filtering', () => {
  const visitors = extractMultipleVisitors('Rahul (9876543210), Amit (9876543211), and Priya (9876543212)');
  assert.equal(visitors.length, 3);
  assert.equal(visitors[0].name, 'Rahul');
  assert.equal(visitors[0].phone, '9876543210');
  assert.equal(visitors[2].name, 'Priya');

  const invQuery = extractInvoiceQueryDetails('Show me all unpaid maintenance invoices for my flat this month.');
  assert.equal(invQuery.status, 'UNPAID');
  assert.equal(invQuery.period, 'current_month');

  const invExplain = extractInvoiceQueryDetails('Explain invoice INV-123.');
  assert.equal(invExplain.invoiceNumber, 'INV-123');
  assert.equal(invExplain.action, 'explain');
});

test('47. Voice Assistant: Natural resident voice requests & conversational preambles', () => {
  // Conversational wake-word and preamble stripping
  assert.equal(detectDirectIntent('Hey Jarvis, what is my wallet balance?'), INTENTS.WALLET_BALANCE);
  assert.equal(detectDirectIntent('Jarvis, book badminton court tomorrow at 6 PM'), INTENTS.AMENITY_BOOKING);
  assert.equal(detectDirectIntent('Please check society expenses'), INTENTS.COMMUNITY_FINANCE);
  assert.equal(detectDirectIntent('Can you please show my unpaid bills'), INTENTS.RESIDENT_DUES);

  // Spoken breakdowns & maintenance requests
  assert.equal(detectDirectIntent('Water is leaking in the bathroom'), INTENTS.MAINTENANCE_CREATE);
  assert.equal(detectDirectIntent('water leaking from ceiling'), INTENTS.MAINTENANCE_CREATE);
  assert.equal(detectDirectIntent('the ac is making strange noise'), INTENTS.MAINTENANCE_CREATE);
  assert.equal(detectDirectIntent('power cut in my flat'), INTENTS.MAINTENANCE_CREATE);
  assert.equal(detectDirectIntent('corridor lights are flickering'), INTENTS.MAINTENANCE_CREATE);
  assert.equal(detectDirectIntent('lift is stuck on 4th floor'), INTENTS.MAINTENANCE_CREATE);

  // Spoken complaints with past-tense verbs
  assert.equal(detectDirectIntent('security guard was sleeping at the gate'), INTENTS.COMPLAINT_CREATE);
  assert.equal(detectDirectIntent('garbage not collected since morning'), INTENTS.COMPLAINT_CREATE);

  // Emergency safety contacts & amenity rules
  assert.equal(detectDirectIntent('emergency security contact'), INTENTS.EMERGENCY_CONTACTS);
  assert.equal(detectDirectIntent('what are the clubhouse rules'), INTENTS.AMENITY_INQUIRY);
  assert.equal(detectDirectIntent('can I bring guests to the pool'), INTENTS.AMENITY_INQUIRY);
});

test('48. Universal Visitor Pass: Compulsory fields & custom date/time across all 5 archetypes', () => {
  // 1. GUEST Pass: Compulsory visitorName
  const bareGuest = analyzeConversationTurn('Guest pass for tomorrow at 5 PM', null, [], FIXED_REF_DATE);
  assert.equal(bareGuest.workflow, WORKFLOWS.VISITOR_PASS_INTAKE);
  assert.ok(bareGuest.missingFields.includes('visitorName'));
  assert.ok(/visitor name is compulsory/i.test(bareGuest.nextQuestion));
  assert.ok(bareGuest.visitorTemplate);
  assert.equal(bareGuest.visitorTemplate.passType, 'GUEST');

  // Complete Guest Pass with custom date YYYY-MM-DD and 12-hr time
  const fullGuest = analyzeConversationTurn('Invite Suresh on 2026-11-15 at 04:30 PM', null, [], FIXED_REF_DATE);
  assert.equal(fullGuest.workflow, WORKFLOWS.VISITOR_PASS_READY);
  assert.equal(fullGuest.collectedDetails.visitorName, 'Suresh');
  assert.equal(fullGuest.collectedDetails.date, '2026-11-15');
  assert.equal(fullGuest.collectedDetails.slotTime, '16:30');

  // 2. CAB Pass: Compulsory vendor
  const bareCab = analyzeConversationTurn('Pre-approve cab tomorrow at 10 AM', null, [], FIXED_REF_DATE);
  assert.equal(bareCab.workflow, WORKFLOWS.VISITOR_PASS_INTAKE);
  assert.ok(bareCab.missingFields.includes('vendor'));
  assert.ok(/cab provider/i.test(bareCab.nextQuestion));
  assert.equal(bareCab.visitorTemplate.passType, 'CAB');

  // Complete Cab Pass: Uber tomorrow at 10 AM -> vendor: 'Uber', visitorName: 'Uber Driver'
  const fullCab = analyzeConversationTurn('Pre-approve Uber tomorrow at 10 AM', null, [], FIXED_REF_DATE);
  assert.equal(fullCab.workflow, WORKFLOWS.VISITOR_PASS_READY);
  assert.equal(fullCab.collectedDetails.vendor, 'Uber');
  assert.equal(fullCab.collectedDetails.visitorName, 'Uber Driver');
  assert.equal(fullCab.collectedDetails.slotTime, '10:00');

  // 3. DELIVERY Pass: Compulsory deliveryPartner
  const bareDel = analyzeConversationTurn('Delivery pass today at 2 PM', null, [], FIXED_REF_DATE);
  assert.equal(bareDel.workflow, WORKFLOWS.VISITOR_PASS_INTAKE);
  assert.ok(bareDel.missingFields.includes('deliveryPartner'));
  assert.ok(/delivery partner/i.test(bareDel.nextQuestion));
  assert.equal(bareDel.visitorTemplate.passType, 'DELIVERY');

  // Complete Delivery Pass: Swiggy in 20 mins -> deliveryPartner: 'Swiggy'
  const fullDel = analyzeConversationTurn('Swiggy delivery in 20 mins', null, [], FIXED_REF_DATE);
  assert.equal(fullDel.workflow, WORKFLOWS.VISITOR_PASS_READY);
  assert.equal(fullDel.collectedDetails.deliveryPartner, 'Swiggy');
  assert.equal(fullDel.collectedDetails.visitorName, 'Swiggy Delivery');

  // 4. SERVICE Pass: Compulsory serviceCategory AND visitorName
  const bareService = analyzeConversationTurn('Service pass tomorrow at 11 AM', null, [], FIXED_REF_DATE);
  assert.equal(bareService.workflow, WORKFLOWS.VISITOR_PASS_INTAKE);
  assert.ok(bareService.missingFields.includes('serviceCategory') || bareService.missingFields.includes('visitorName'));
  assert.equal(bareService.visitorTemplate.passType, 'SERVICE');

  // Complete Service Pass: Service pass for Electrician Ramesh tomorrow at 11 AM
  const fullService = analyzeConversationTurn('Service pass for Electrician Ramesh tomorrow at 11 AM', null, [], FIXED_REF_DATE);
  assert.equal(fullService.workflow, WORKFLOWS.VISITOR_PASS_READY);
  assert.equal(fullService.collectedDetails.serviceCategory, 'Electrician');
  assert.equal(fullService.collectedDetails.visitorName, 'Ramesh');
  assert.equal(fullService.collectedDetails.slotTime, '11:00');

  // 5. GROUP Pass: Compulsory visitorName (group title) and visitorCount >= 2
  const bareGroup = analyzeConversationTurn('Group pass on Saturday at 7 PM', null, [], FIXED_REF_DATE);
  assert.equal(bareGroup.workflow, WORKFLOWS.VISITOR_PASS_INTAKE);
  assert.ok(bareGroup.missingFields.includes('visitorName') || bareGroup.missingFields.includes('visitorCount'));
  assert.equal(bareGroup.visitorTemplate.passType, 'GROUP');

  // Complete Group Pass: Group pass for Birthday Party with 10 guests on Saturday at 7 PM
  const fullGroup = analyzeConversationTurn('Group pass for Birthday Party with 10 guests on Saturday at 7 PM', null, [], FIXED_REF_DATE);
  assert.equal(fullGroup.workflow, WORKFLOWS.VISITOR_PASS_READY);
  assert.equal(fullGroup.collectedDetails.visitorCount, 10);
  assert.ok(fullGroup.collectedDetails.visitorName);
  assert.equal(fullGroup.collectedDetails.slotTime, '19:00');
});
