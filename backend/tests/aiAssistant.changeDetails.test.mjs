import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeConversationTurn,
  attachUniversalInteractiveOptions,
  INTENTS,
  WORKFLOWS,
} from '../src/features/aiAssistant/aiAssistant.conversation.js';
import aiAssistantService from '../src/features/aiAssistant/aiAssistant.service.js';

const mockAdminUser = {
  _id: '507f1f77bcf86cd799439011',
  role: 'Admin',
  permissions: ['*'],
  name: 'Admin Naveen',
};

const mockTenant = {
  _id: 'tenant-123',
  name: 'Nexus Communities',
};

test('AI Assistant - Inline "Change Details" Flow', async (t) => {
  await t.test('Amenity Creation: tapping "Change Details" returns populated creationTemplate with custom options', async () => {
    // Turn 1: Amenity creation proposal prepared and awaiting confirmation
    const turn1State = {
      activeIntent: INTENTS.AMENITY_CREATE,
      workflow: WORKFLOWS.AMENITY_CREATE_READY,
      collectedDetails: {
        name: 'Grand Banquet Hall',
        archetype: 'EVENT_SPACE',
        archetypeLabel: 'Event Space',
        category: 'Club Lounge',
        capacity: 100,
        openTime: '08:00',
        closeTime: '23:00',
        isPaid: true,
        ratePerHour: 1500,
        description: 'Premium event space for parties',
      },
      missingFields: [],
      nextQuestion: 'Do you want me to proceed with creating this facility?',
      interactionType: 'confirmation',
      awaitingConfirmation: true,
      pendingAction: {
        id: 'action-amenity-1',
        actionType: 'AMENITY_CREATE',
        details: {
          name: 'Grand Banquet Hall',
          archetype: 'EVENT_SPACE',
          category: 'Club Lounge',
          capacity: 100,
        },
      },
    };

    // User taps "Change Details"
    const turn2 = analyzeConversationTurn('Change Details', turn1State, [], null, mockAdminUser);

    assert.equal(turn2.awaitingConfirmation, false);
    assert.equal(turn2.interactionType, 'clarification');
    assert.ok(turn2.creationTemplate, 'creationTemplate should be attached');
    assert.equal(turn2.creationTemplate.name, 'Grand Banquet Hall');
    assert.equal(turn2.creationTemplate.archetype, 'EVENT_SPACE');
    assert.equal(turn2.creationTemplate.allowCustomCategory, true);
    assert.equal(turn2.creationTemplate.allowCustomCapacity, true);
    assert.equal(turn2.creationTemplate.maxPhotos, 5);
  });

  await t.test('Complaint Creation: tapping "Change Details" returns populated complaintTemplate with custom options and max 5 photos', async () => {
    // Turn 1: Complaint proposal prepared and awaiting confirmation
    const turn1State = {
      activeIntent: INTENTS.COMPLAINT_CREATE,
      workflow: WORKFLOWS.COMPLAINT_READY,
      collectedDetails: {
        title: 'Water pipe leakage in kitchen',
        category: 'Plumbing',
        priority: 'High',
        location: 'Villa 104',
        description: 'Persistent water leaking under kitchen sink pipe',
      },
      missingFields: [],
      nextQuestion: 'Do you want me to proceed with submitting this complaint?',
      interactionType: 'confirmation',
      awaitingConfirmation: true,
      pendingAction: {
        id: 'action-complaint-1',
        actionType: 'COMPLAINT_CREATE',
        details: {
          title: 'Water pipe leakage in kitchen',
          category: 'Plumbing',
          priority: 'High',
        },
      },
    };

    // User taps "Change Details" or speaks "modify details"
    const turn2 = analyzeConversationTurn('modify details', turn1State, [], null, mockAdminUser);

    assert.equal(turn2.awaitingConfirmation, false);
    assert.equal(turn2.interactionType, 'clarification');
    assert.ok(turn2.complaintTemplate, 'complaintTemplate should be attached');
    assert.equal(turn2.complaintTemplate.title, 'Water pipe leakage in kitchen');
    assert.equal(turn2.complaintTemplate.category, 'Plumbing');
    assert.equal(turn2.complaintTemplate.priority, 'High');
    assert.equal(turn2.complaintTemplate.allowCustomCategory, true);
    assert.equal(turn2.complaintTemplate.maxPhotos, 5);
  });

  await t.test('aiAssistantService forwards creationTemplate and complaintTemplate in service response', async () => {
    const turn1State = {
      activeIntent: INTENTS.COMPLAINT_CREATE,
      workflow: WORKFLOWS.COMPLAINT_READY,
      collectedDetails: {
        title: 'Elevator noise',
        category: 'Other',
        priority: 'Medium',
      },
      missingFields: [],
      interactionType: 'confirmation',
      awaitingConfirmation: true,
    };

    const res = await aiAssistantService.generateChatResponse(
      mockAdminUser,
      mockTenant,
      { message: 'Change Details', context: { conversationState: turn1State } }
    );

    assert.equal(res.status, 'clarification');
    assert.ok(res.complaintTemplate || res.data?.complaintTemplate, 'Service response should provide complaintTemplate');
  });

  await t.test('Prompt with attachments: automatically links photos into complaint creation proposal', async () => {
    const photoUrls = ['https://cdn.example.com/burst_pipe.jpg', 'https://cdn.example.com/leak_detail.jpg'];
    const turn = analyzeConversationTurn(
      'Water pipe burst in kitchen, please lodge urgent complaint',
      null,
      [],
      null,
      mockAdminUser,
      null,
      photoUrls
    );

    assert.equal(turn.activeIntent, INTENTS.COMPLAINT_CREATE);
    assert.ok(Array.isArray(turn.collectedDetails.attachments), 'Attachments array should be populated');
    assert.equal(turn.collectedDetails.attachments.length, 2);
    assert.equal(turn.collectedDetails.attachments[0], photoUrls[0]);
    assert.match(turn.nextQuestion, /2 image\(s\) attached/);
  });

  await t.test('Prompt with attachments: automatically links photos into amenity creation proposal', async () => {
    const photoUrls = ['https://cdn.example.com/badminton1.jpg'];
    const turn = analyzeConversationTurn(
      'create Badminton Court',
      null,
      [],
      null,
      mockAdminUser,
      null,
      photoUrls
    );

    assert.equal(turn.activeIntent, INTENTS.AMENITY_CREATE);
    assert.ok(Array.isArray(turn.collectedDetails.images), 'Images array should be populated');
    assert.equal(turn.collectedDetails.images.length, 1);
    assert.equal(turn.collectedDetails.images[0], photoUrls[0]);
  });

  await t.test('Multimodal Vision: buildGeminiUserParts packages attachments into Gemini inlineData parts', async () => {
    const sampleBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const dataUrl = `data:image/png;base64,${sampleBase64}`;
    const attachments = [
      dataUrl,
      { data: sampleBase64, mimeType: 'image/jpeg' },
    ];

    const parts = await aiAssistantService.buildGeminiUserParts(
      'extract all the content in that above image',
      attachments
    );

    assert.equal(parts.length, 3);
    assert.equal(parts[0].text, 'extract all the content in that above image');

    // Part 1: extracted from dataUrl
    assert.ok(parts[1].inlineData, 'Should have inlineData');
    assert.equal(parts[1].inlineData.mimeType, 'image/png');
    assert.equal(parts[1].inlineData.data, sampleBase64);

    // Part 2: extracted from object
    assert.ok(parts[2].inlineData, 'Should have inlineData');
    assert.equal(parts[2].inlineData.mimeType, 'image/jpeg');
    assert.equal(parts[2].inlineData.data, sampleBase64);
  });
});
