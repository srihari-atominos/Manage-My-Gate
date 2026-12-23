import test from 'node:test';
import assert from 'node:assert/strict';

import {
  INTENTS,
  WORKFLOWS,
  analyzeConversationTurn,
  attachUniversalInteractiveOptions,
  extractAmenityCreationDetails,
} from '../src/features/aiAssistant/aiAssistant.conversation.js';
import aiAssistantService from '../src/features/aiAssistant/aiAssistant.service.js';

const mockAdminUser = {
  _id: '64d8a1e2f1b4c123456789ab',
  role: 'Community Admin',
  permissions: ['*'],
};

const mockTenant = {
  _id: '64d8a1e2f1b4c123456789aa',
  name: 'Al-Reem Residency',
};

test('AI Amenity Creation Flow - Stage 1: Archetype Selection Cards', async (t) => {
  await t.test('does not extract "An amenity" as facility name for generic prompt "create an amenity"', () => {
    const details = extractAmenityCreationDetails('create an amenity');
    assert.equal(details.name, undefined);
  });

  await t.test('does not extract generic triggers like "add amenity" or "i want to create a new amenity" as name', () => {
    assert.equal(extractAmenityCreationDetails('add an amenity').name, undefined);
    assert.equal(extractAmenityCreationDetails('i want to create a new amenity').name, undefined);
    assert.equal(extractAmenityCreationDetails('create facility').name, undefined);
  });

  await t.test('correctly extracts explicit facility names like "create Badminton Court"', () => {
    const details = extractAmenityCreationDetails('create Badminton Court');
    assert.equal(details.name, 'Badminton Court');
  });

  await t.test('"create an amenity" triggers AMENITY_CREATE with 5 archetype options', () => {
    const turn = analyzeConversationTurn('create an amenity', null, [], null, mockAdminUser);
    assert.equal(turn.activeIntent, INTENTS.AMENITY_CREATE);
    assert.equal(turn.workflow, WORKFLOWS.AMENITY_CREATE_INTAKE);
    assert.deepEqual(turn.missingFields, ['archetype', 'name']);

    const enriched = attachUniversalInteractiveOptions(turn, mockAdminUser, []);
    assert.ok(Array.isArray(enriched.options));
    assert.equal(enriched.options.length, 5);

    // Verify 5 Archetypes
    const archetypes = enriched.options;
    assert.equal(archetypes[0].id, 'SHARED_CAPACITY');
    assert.equal(archetypes[0].label, 'Shared Capacity');
    assert.equal(archetypes[0].badge, 'Headcount');
    assert.ok(archetypes[0].route.includes('archetype=SHARED_CAPACITY'));

    assert.equal(archetypes[1].id, 'EXCLUSIVE_HOURLY');
    assert.equal(archetypes[1].label, 'Exclusive Hourly');
    assert.equal(archetypes[1].badge, 'Slots & Buffer');
    assert.ok(archetypes[1].route.includes('archetype=EXCLUSIVE_HOURLY'));

    assert.equal(archetypes[2].id, 'EVENT_SPACE');
    assert.equal(archetypes[2].label, 'Event Space');
    assert.equal(archetypes[2].badge, 'Admin Approval');
    assert.ok(archetypes[2].route.includes('archetype=EVENT_SPACE'));

    assert.equal(archetypes[3].id, 'ROOM_RESOURCE');
    assert.equal(archetypes[3].label, 'Room Resource');
    assert.equal(archetypes[3].badge, 'Multi-Room');
    assert.ok(archetypes[3].route.includes('archetype=ROOM_RESOURCE'));

    assert.equal(archetypes[4].id, 'INVENTORY_TOOLS');
    assert.equal(archetypes[4].label, 'Community Equipment');
    assert.equal(archetypes[4].badge, 'Deposit & Return');
    assert.ok(archetypes[4].route.includes('archetype=INVENTORY_TOOLS'));
  });
});

test('AI Amenity Creation Flow - Stage 2: Archetype pick shows the creation form in chat', async (t) => {
  const turn1 = analyzeConversationTurn('create an amenity', null, [], null, mockAdminUser);
  const turn1Enriched = attachUniversalInteractiveOptions(turn1, mockAdminUser, []);

  await t.test('selecting "Exclusive Hourly" via speech or text shows the form in chat and keeps the wizard as a button', async () => {
    const turn2 = analyzeConversationTurn('Exclusive Hourly', turn1Enriched, [], null, mockAdminUser);
    assert.equal(turn2.interactionType, 'clarification');
    assert.ok(!turn2.autoNavigate, 'must not jump to another screen');
    assert.ok(turn2.creationTemplate, 'the form is shown in the chat');
    assert.equal(turn2.targetRoute, '/(resident)/amenities/admin-master?openCreate=1&archetype=EXCLUSIVE_HOURLY');
    assert.equal(turn2.collectedDetails.archetype, 'EXCLUSIVE_HOURLY');

    const serviceRes = await aiAssistantService.generateChatResponse(
      mockAdminUser,
      mockTenant,
      { message: 'Exclusive Hourly', context: { conversationState: turn1Enriched } }
    );

    assert.equal(serviceRes.status, 'clarification');
    assert.ok(!serviceRes.autoNavigate);
    assert.ok(serviceRes.data.creationTemplate);
    assert.ok(Array.isArray(serviceRes.actions));
    assert.equal(serviceRes.actions[0].route, '/(resident)/amenities/admin-master?openCreate=1&archetype=EXCLUSIVE_HOURLY');
    assert.equal(serviceRes.toolCall.targetRoute, '/(resident)/amenities/admin-master?openCreate=1&archetype=EXCLUSIVE_HOURLY');
  });

  await t.test('selecting by ordinal "2" resolves Exclusive Hourly and triggers navigation', () => {
    const turn2 = analyzeConversationTurn('2', turn1Enriched, [], null, mockAdminUser);
    assert.equal(turn2.interactionType, 'clarification');
    assert.ok(!turn2.autoNavigate, 'must not jump to another screen');
    assert.ok(turn2.creationTemplate, 'the form is shown in the chat');
    assert.equal(turn2.collectedDetails.archetype, 'EXCLUSIVE_HOURLY');
    assert.equal(turn2.targetRoute, '/(resident)/amenities/admin-master?openCreate=1&archetype=EXCLUSIVE_HOURLY');
  });

  await t.test('selecting by ordinal "1" resolves Shared Capacity and triggers navigation', () => {
    const turn2 = analyzeConversationTurn('1', turn1Enriched, [], null, mockAdminUser);
    assert.equal(turn2.interactionType, 'clarification');
    assert.ok(!turn2.autoNavigate, 'must not jump to another screen');
    assert.ok(turn2.creationTemplate, 'the form is shown in the chat');
    assert.equal(turn2.collectedDetails.archetype, 'SHARED_CAPACITY');
    assert.equal(turn2.targetRoute, '/(resident)/amenities/admin-master?openCreate=1&archetype=SHARED_CAPACITY');
  });

  await t.test('selecting by ordinal "3" resolves Event Space and triggers navigation', () => {
    const turn2 = analyzeConversationTurn('3', turn1Enriched, [], null, mockAdminUser);
    assert.equal(turn2.interactionType, 'clarification');
    assert.ok(!turn2.autoNavigate, 'must not jump to another screen');
    assert.ok(turn2.creationTemplate, 'the form is shown in the chat');
    assert.equal(turn2.collectedDetails.archetype, 'EVENT_SPACE');
    assert.equal(turn2.targetRoute, '/(resident)/amenities/admin-master?openCreate=1&archetype=EVENT_SPACE');
  });

  await t.test('selecting by ordinal "4" resolves Room Resource and triggers navigation', () => {
    const turn2 = analyzeConversationTurn('4', turn1Enriched, [], null, mockAdminUser);
    assert.equal(turn2.interactionType, 'clarification');
    assert.ok(!turn2.autoNavigate, 'must not jump to another screen');
    assert.ok(turn2.creationTemplate, 'the form is shown in the chat');
    assert.equal(turn2.collectedDetails.archetype, 'ROOM_RESOURCE');
    assert.equal(turn2.targetRoute, '/(resident)/amenities/admin-master?openCreate=1&archetype=ROOM_RESOURCE');
  });

  await t.test('selecting by ordinal "5" resolves Community Equipment and triggers navigation', () => {
    const turn2 = analyzeConversationTurn('5', turn1Enriched, [], null, mockAdminUser);
    assert.equal(turn2.interactionType, 'clarification');
    assert.ok(!turn2.autoNavigate, 'must not jump to another screen');
    assert.ok(turn2.creationTemplate, 'the form is shown in the chat');
    assert.equal(turn2.collectedDetails.archetype, 'INVENTORY_TOOLS');
    assert.equal(turn2.targetRoute, '/(resident)/amenities/admin-master?openCreate=1&archetype=INVENTORY_TOOLS');
  });
});
