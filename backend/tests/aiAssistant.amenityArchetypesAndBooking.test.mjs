import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeConversationTurn,
  attachUniversalInteractiveOptions,
  INTENTS,
  WORKFLOWS,
  isArchetypeKeyword,
} from '../src/features/aiAssistant/aiAssistant.conversation.js';

const FIXED_REF_DATE = new Date('2026-10-26T10:00:00.000Z');

test('isArchetypeKeyword correctly identifies archetypes and protects facility names', () => {
  // Exact or near-exact archetype keywords
  assert.equal(isArchetypeKeyword('Shared Capacity'), true);
  assert.equal(isArchetypeKeyword('shared_capacity'), true);
  assert.equal(isArchetypeKeyword('Event Space'), true);
  assert.equal(isArchetypeKeyword('event_space'), true);
  assert.equal(isArchetypeKeyword('Exclusive Hourly'), true);
  assert.equal(isArchetypeKeyword('Room Resource'), true);
  assert.equal(isArchetypeKeyword('Inventory & Tools'), true);
  assert.equal(isArchetypeKeyword('inventory and tools'), true);
  assert.equal(isArchetypeKeyword('create shared capacity'), true);

  // Real amenity names must NOT be blocked
  assert.equal(isArchetypeKeyword('Olympic Swimming Pool'), false);
  assert.equal(isArchetypeKeyword('Grand Banquet Hall'), false);
  assert.equal(isArchetypeKeyword('Badminton Court 1'), false);
  assert.equal(isArchetypeKeyword('Conference Room A'), false);
  assert.equal(isArchetypeKeyword('Event Lawn'), false);
});

test('Amenity Creation: Selecting Shared Capacity sets archetype without dummy name or proposal', () => {
  // Step 1: User asks to create amenity
  const step1 = analyzeConversationTurn('create a amenity', null, [], FIXED_REF_DATE);
  assert.equal(step1.activeIntent, INTENTS.AMENITY_CREATE);
  assert.equal(step1.workflow, WORKFLOWS.AMENITY_CREATE_INTAKE);
  assert.deepEqual(step1.missingFields, ['archetype', 'name']);

  // Step 2: User clicks/sends "Shared Capacity"
  const step2 = analyzeConversationTurn('Shared Capacity', step1, [], FIXED_REF_DATE);
  assert.equal(step2.activeIntent, INTENTS.AMENITY_CREATE);
  assert.equal(step2.workflow, WORKFLOWS.AMENITY_CREATE_INTAKE);
  assert.equal(step2.collectedDetails.archetype, 'SHARED_CAPACITY');
  // Name must NOT be dummy "Shared Capacity"
  assert.equal(step2.collectedDetails.name, undefined);
  assert.deepEqual(step2.missingFields, ['name']);
  assert.equal(step2.interactionType, 'clarification');
  assert.equal(step2.awaitingConfirmation, false);
  assert.match(step2.targetRoute, /\/\(resident\)\/amenities\/admin-master\?openCreate=1&archetype=SHARED_CAPACITY/);
  assert.match(step2.targetName, /Open Shared Capacity Creation Form/);
  // Verify creationTemplate is attached
  assert.ok(step2.creationTemplate);
  assert.equal(step2.creationTemplate.archetype, 'SHARED_CAPACITY');
  assert.equal(step2.creationTemplate.name, 'Community Swimming Pool');
  assert.equal(step2.creationTemplate.capacity, 30);

  // Verify interactive options: NO presets, ONLY the direct wizard CTA
  const optionsRes = attachUniversalInteractiveOptions(step2, { user: { role: 'Admin' } }, []);
  assert.ok(Array.isArray(optionsRes.options));
  assert.equal(optionsRes.options.length, 1);
  assert.equal(optionsRes.options[0].id, 'open_creation_wizard');
  assert.match(optionsRes.options[0].route, /SHARED_CAPACITY/);
  assert.equal(optionsRes.options[0].badge, '5-Step Wizard');
  assert.equal(optionsRes.interactiveConfig.targetField, 'name');
});

test('Amenity Creation: Selecting Event Space sets archetype without dummy name or proposal', () => {
  const step1 = analyzeConversationTurn('create a amenity', null, [], FIXED_REF_DATE);
  const step2 = analyzeConversationTurn('Event Space', step1, [], FIXED_REF_DATE);
  assert.equal(step2.activeIntent, INTENTS.AMENITY_CREATE);
  assert.equal(step2.workflow, WORKFLOWS.AMENITY_CREATE_INTAKE);
  assert.equal(step2.collectedDetails.archetype, 'EVENT_SPACE');
  assert.equal(step2.collectedDetails.name, undefined);
  assert.deepEqual(step2.missingFields, ['name']);
  assert.match(step2.targetRoute, /archetype=EVENT_SPACE/);
  assert.match(step2.targetName, /Open Event Space Creation Form/);

  const optionsRes = attachUniversalInteractiveOptions(step2, { user: { role: 'Admin' } }, []);
  assert.equal(optionsRes.options.length, 1);
  assert.equal(optionsRes.options[0].id, 'open_creation_wizard');
  assert.match(optionsRes.options[0].route, /EVENT_SPACE/);
});

test('Amenity Booking: Selecting Badminton Court provides direct booking wizard CTA and date selection', () => {
  // Step 1: User asks to book amenity
  const step1 = analyzeConversationTurn('book amenity', null, [], FIXED_REF_DATE);
  assert.equal(step1.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(step1.workflow, WORKFLOWS.AMENITY_BOOKING_INTAKE);

  // Step 2: User selects "Badminton Court"
  const step2 = analyzeConversationTurn('Badminton Court', step1, [], FIXED_REF_DATE);
  assert.equal(step2.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(step2.workflow, WORKFLOWS.AMENITY_BOOKING_INTAKE);
  assert.match(step2.collectedDetails.amenityName, /Badminton/i);
  assert.deepEqual(step2.missingFields, ['date', 'slotTime']);
  assert.match(step2.targetRoute, /\/\(resident\)\/amenities\/booking/);
  assert.match(step2.targetName, /Open Badminton.*Booking Form/);

  // Step 2 Interactive Options: Includes direct booking wizard alongside date presets
  const optionsRes = attachUniversalInteractiveOptions(step2, { user: { role: 'Resident' } }, []);
  assert.ok(Array.isArray(optionsRes.options));
  const wizardOpt = optionsRes.options.find(o => o.id === 'open_booking_wizard');
  assert.ok(wizardOpt, 'open_booking_wizard option must be present');
  assert.match(wizardOpt.label, /Open Badminton.*Booking Form/);
  assert.match(wizardOpt.route, /\/\(resident\)\/amenities\/booking/);

  // Step 3: User specifies "Saturday at 6 PM" -> Transitions to READY with online pay route
  const step3 = analyzeConversationTurn('Saturday at 6 PM', step2, [], FIXED_REF_DATE);
  assert.equal(step3.activeIntent, INTENTS.AMENITY_BOOKING);
  assert.equal(step3.workflow, WORKFLOWS.AMENITY_BOOKING_READY);
  assert.equal(step3.awaitingConfirmation, true);
  assert.match(step3.targetRoute, /step=payment&payOnline=1/);
  assert.match(step3.targetName, /Proceed to Pay Online/);
});

test('End-to-End Chat API: generateChatResponse respects clarification and returns template without dummy proposal', async () => {
  const { default: aiAssistantService } = await import('../src/features/aiAssistant/aiAssistant.service.js');
  const mockAdmin = {
    _id: '507f191e810c19729de860ea',
    id: '507f191e810c19729de860ea',
    role: 'Admin',
    roles: ['Admin'],
    permissions: ['*'],
  };
  const mockTenant = {
    _id: '507f191e810c19729de860eb',
    name: 'Test Community',
  };

  // Turn 1: "create amenity"
  const res1 = await aiAssistantService.generateChatResponse(
    mockAdmin,
    mockTenant,
    {
      message: 'create amenity',
      history: [],
      context: { referenceDate: FIXED_REF_DATE.toISOString() },
    }
  );

  assert.equal(res1.status, 'clarification');
  assert.match(res1.message, /Shared Capacity/);
  assert.match(res1.message, /Exclusive Hourly/);
  assert.ok(Array.isArray(res1.options));
  assert.equal(res1.options.length, 5);

  // Turn 2: User clicks "Shared Capacity"
  const res2 = await aiAssistantService.generateChatResponse(
    mockAdmin,
    mockTenant,
    {
      message: 'Shared Capacity',
      history: [
        { role: 'user', text: 'create amenity' },
        { role: 'assistant', text: res1.message },
      ],
      context: {
        referenceDate: FIXED_REF_DATE.toISOString(),
        conversationState: res1.conversationState,
      },
    }
  );

  // MUST be clarification, NOT confirmation!
  assert.equal(res2.status, 'clarification');
  // MUST NOT contain dummy proposal text
  assert.doesNotMatch(res2.message, /Proposal prepared/i);
  assert.doesNotMatch(res2.message, /Confirm & Proceed/i);
  assert.doesNotMatch(res2.message, /\* \*\*Name:\*\* Shared Capacity/i);
  // MUST contain template instruction and wizard navigation
  assert.match(res2.message, /Shared Capacity.*wizard/i);
  assert.ok(Array.isArray(res2.options));
  assert.equal(res2.options.length, 1);
  assert.equal(res2.options[0].id, 'open_creation_wizard');
  assert.match(res2.options[0].route, /SHARED_CAPACITY/);
  assert.match(res2.actions[0].route, /SHARED_CAPACITY/);
  // Verify creationTemplate is delivered in response payload
  const ct = res2.creationTemplate || res2.data?.creationTemplate;
  assert.ok(ct);
  assert.equal(ct.archetype, 'SHARED_CAPACITY');
  assert.equal(ct.name, 'Community Swimming Pool');
  assert.equal(ct.capacity, 30);
});
