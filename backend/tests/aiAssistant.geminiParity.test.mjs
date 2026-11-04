import test from 'node:test';
import assert from 'node:assert/strict';

import {
  analyzeConversationTurn,
  resolveDateExpression,
  resolveTimeRange,
  extractHeadcount,
  INTENTS,
  WORKFLOWS,
  formatAmenityBookingSummary,
} from '../src/features/aiAssistant/aiAssistant.conversation.js';
import {
  executeAssistantTool,
  setTestServices,
  resetTestServices,
} from '../src/features/aiAssistant/aiAssistant.tools.js';
import {
  buildAIAssistantSystemInstruction,
} from '../src/features/aiAssistant/aiAssistant.service.js';

test('Gemini App Parity — Deep Entity Extraction & Multi-Attribute Parsing', async (t) => {
  const refDate = new Date('2026-11-02T10:00:00Z'); // A Monday
  const mockUser = {
    _id: '507f191e810c19729de860ea',
    orgId: 'community_gemini_test',
    role: 'resident',
    roles: ['resident'],
    permissions: ['amenities:my_booking', 'amenities:book', 'view:amenities'],
  };
  const mockTenant = { orgId: 'community_gemini_test', _id: 'community_gemini_test' };

  await t.test('1. One-shot deep entity extraction for compound prompt ("Book basketball court for 20 people 6 am to 7 pm monday to friday")', () => {
    const prompt = 'Book basketball court for 20 people 6 am to 7 pm monday to friday';
    const state = analyzeConversationTurn(prompt, null, [], refDate, {
      user: mockUser,
      tenant: mockTenant,
      authorizedFeatures: [{ id: 'amenities', name: 'Amenities' }],
    });

    assert.equal(state.activeIntent, INTENTS.AMENITY_BOOKING);
    assert.equal(state.workflow, WORKFLOWS.AMENITY_BOOKING_READY);
    assert.equal(state.awaitingConfirmation, true);
    assert.equal(state.collectedDetails.amenityName, 'Basketball');
    assert.equal(state.collectedDetails.headcount, 20);
    assert.equal(state.collectedDetails.slotTime, '06:00');
    assert.equal(state.collectedDetails.endTime, '19:00');
    assert.ok(state.collectedDetails.date, 'Should extract date');
    assert.equal(state.collectedDetails.dateLabel, 'Monday to Friday');
    assert.equal(state.missingFields.length, 0);
  });

  await t.test('2. Weekday and day-of-week range expressions resolution', () => {
    const resM2F = resolveDateExpression('monday to friday', refDate);
    assert.ok(resM2F);
    assert.equal(resM2F.type, 'range');
    assert.equal(resM2F.label, 'Monday to Friday');
    assert.ok(resM2F.startDate);
    assert.ok(resM2F.endDate);
    assert.ok(resM2F.date);

    const resWkdays = resolveDateExpression('weekdays', refDate);
    assert.ok(resWkdays);
    assert.equal(resWkdays.type, 'range');
    assert.equal(resWkdays.label, 'Monday to Friday');

    const resT2T = resolveDateExpression('tuesday to thursday', refDate);
    assert.ok(resT2T);
    assert.equal(resT2T.type, 'range');
    assert.equal(resT2T.label, 'Tuesday to Thursday');
  });

  await t.test('3. Dynamic multi-turn state preservation on single-attribute updates', () => {
    // Initial compound state
    const prompt1 = 'Book basketball court for 20 people 6 am to 7 pm monday to friday';
    const state1 = analyzeConversationTurn(prompt1, null, [], refDate, {
      user: mockUser,
      tenant: mockTenant,
      authorizedFeatures: [{ id: 'amenities', name: 'Amenities' }],
    });

    assert.equal(state1.collectedDetails.headcount, 20);
    assert.equal(state1.collectedDetails.slotTime, '06:00');
    assert.equal(state1.collectedDetails.endTime, '19:00');

    // Turn 2: User updates headcount only ("Actually, make it 15 people")
    const state2 = analyzeConversationTurn('Actually, make it 15 people', state1, [], refDate, {
      user: mockUser,
      tenant: mockTenant,
      authorizedFeatures: [{ id: 'amenities', name: 'Amenities' }],
    });

    assert.equal(state2.activeIntent, INTENTS.AMENITY_BOOKING);
    assert.equal(state2.collectedDetails.amenityName, 'Basketball');
    assert.equal(state2.collectedDetails.headcount, 15, 'Headcount should update to 15');
    assert.equal(state2.collectedDetails.slotTime, '06:00', 'Slot start time must be preserved');
    assert.equal(state2.collectedDetails.endTime, '19:00', 'Slot end time must be preserved');
    assert.equal(state2.collectedDetails.dateLabel, 'Monday to Friday', 'Date must be preserved');

    // Turn 3: User updates time range only ("Change to 7 am to 8 pm")
    const state3 = analyzeConversationTurn('Change to 7 am to 8 pm', state2, [], refDate, {
      user: mockUser,
      tenant: mockTenant,
      authorizedFeatures: [{ id: 'amenities', name: 'Amenities' }],
    });

    assert.equal(state3.collectedDetails.amenityName, 'Basketball');
    assert.equal(state3.collectedDetails.headcount, 15, 'Headcount preserved');
    assert.equal(state3.collectedDetails.slotTime, '07:00', 'Start time updated to 07:00');
    assert.equal(state3.collectedDetails.endTime, '20:00', 'End time updated to 20:00');

    // Turn 4: User updates payment preference ("Pay online")
    const state4 = analyzeConversationTurn('Pay online', state3, [], refDate, {
      user: mockUser,
      tenant: mockTenant,
      authorizedFeatures: [{ id: 'amenities', name: 'Amenities' }],
    });

    assert.equal(state4.collectedDetails.preferredPaymentMethod, 'ONLINE');
    assert.equal(state4.collectedDetails.amenityName, 'Basketball');
  });

  await t.test('4. Authoritative multi-hour duration scaling and dual payment proposal', async () => {
    const mockBasketballAmenity = {
      _id: '507f191e810c19729de860eb',
      name: 'Basketball Court',
      type: 'court',
      status: 'active',
      isDeleted: false,
      capacity: 30,
      pricing: {
        pricingType: 'hourly',
        baseRate: 500, // ₹500/hr
        taxPercentage: 18,
      },
      bookingRules: {
        slotDurationMinutes: 60,
      },
    };

    setTestServices({
      amenityService: {
        getAllAmenities: async () => [mockBasketballAmenity],
        getAvailableSlots: async () => [{ startTime: '06:00', endTime: '19:00' }],
      },
      walletService: {
        getWallet: async () => ({ balance: 1000 }), // User has ₹1,000 in wallet
      },
    });

    const toolResult = await executeAssistantTool(
      mockUser,
      mockTenant,
      'prepare_amenity_booking',
      {
        amenityName: 'Basketball',
        date: '2026-11-02',
        slotTime: '06:00',
        endTime: '19:00', // 13-hour duration: 06:00 to 19:00
        headcount: 20,
      },
      [{ id: 'amenities', name: 'Amenities' }]
    );

    assert.equal(toolResult.success, true);
    assert.equal(toolResult.data.proposalReady, true);
    assert.equal(toolResult.action.actionType, 'CREATE_AMENITY_BOOKING');

    // Verify 13 hours calculation: 13 * 500 = ₹6,500 base, 18% tax = ₹1,170, total = ₹7,670
    assert.ok(toolResult.action.details['Time'].includes('06:00 - 19:00'));
    assert.equal(toolResult.action.details['Booking Fee'], '₹6500');
    assert.equal(toolResult.action.details['Total Amount'], '₹7670');

    // Verify dual payment options
    const paymentOptions = toolResult.action.paymentOptions;
    assert.ok(Array.isArray(paymentOptions));
    assert.equal(paymentOptions.length, 2);

    const walletOpt = paymentOptions.find((p) => p.id === 'WALLET');
    assert.ok(walletOpt);
    assert.equal(walletOpt.isSufficient, false, 'Wallet should be short for ₹7670');
    assert.equal(walletOpt.shortageAmount, 6670, 'Shortage should be ₹6670');

    const onlineOpt = paymentOptions.find((p) => p.id === 'ONLINE');
    assert.ok(onlineOpt);
    assert.equal(onlineOpt.isSufficient, true);
    assert.ok(onlineOpt.route.includes('payOnline=1'));
    assert.ok(onlineOpt.route.includes('endTime=19:00'));

    resetTestServices();
  });

  await t.test('5. Summary format prioritizes baseAmount over single baseRate for multi-hour sessions', () => {
    const summary = formatAmenityBookingSummary(
      {
        amenityName: 'Basketball Court',
        dateLabel: 'Monday to Friday',
        slotTime: '06:00',
        endTime: '19:00',
        headcount: 20,
        rateAmount: 6500,
        walletBalance: 1000,
      },
      {
        baseRate: 500,
        baseAmount: 6500,
        taxPercentage: 18,
        taxAmount: 1170,
        totalAmount: 7670,
      }
    );

    assert.ok(summary.includes('* Booking Fee: ₹6500'), 'Booking fee should show duration-scaled baseAmount');
    assert.ok(summary.includes('* Total Amount: ₹7670'), 'Total amount should show full calculated total');
    assert.ok(summary.includes('* Participants: 20 persons'));
    assert.ok(summary.includes('* Time: 06:00 - 19:00'));
  });

  await t.test('6. Gemini Concierge System Instruction provides deep extraction and dual payment directives', () => {
    const instruction = buildAIAssistantSystemInstruction('Test guidance', '- Amenities (ID: "amenities")');
    assert.ok(instruction?.parts?.[0]?.text);
    const text = instruction.parts[0].text;
    assert.ok(text.includes('Google Gemini app'));
    assert.ok(text.includes('Deep One-Shot Entity Extraction'));
    assert.ok(text.includes('Dual Payment Methods'));
    assert.ok(text.includes('Click to Pay Online'));
    assert.ok(text.includes('Zero Hallucination'));
  });
});
