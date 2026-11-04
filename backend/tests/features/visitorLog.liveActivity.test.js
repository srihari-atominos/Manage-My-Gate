import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TRIPWIRE_CATEGORIES,
  TRIPWIRE_ACTIONS,
  buildLiveActivityAttributes,
  buildLiveActivityContentState,
  buildTripwirePushPayload,
} from '../../src/features/visitorLog/visitorLog.liveActivity.js';
import VisitorLog from '../../src/features/visitorLog/visitorLog.model.js';

describe('VisitorLog Live Activity & Gate Tripwire Service', () => {
  const sampleLog = {
    _id: '64f123456789abcdef012345',
    orgId: '64f987654321fedcba543210',
    residentId: '64fa1b2c3d4e5f6a7b8c9d0e',
    guardId: '64fb1b2c3d4e5f6a7b8c9d0f',
    entryType: 'WALK_IN',
    logStatus: 'PENDING',
    gateName: 'Gate 2 - North Barrier',
    snapshot: {
      visitorName: 'Swiggy Delivery - Rajesh',
      phone: '+919876543210',
      vehicleNumber: 'KA 03 MX 8812',
      idProofNumber: 'AADH-9912',
    },
    createdAt: new Date('2026-11-02T10:30:00Z'),
  };

  it('exports stable category and action identifiers', () => {
    assert.equal(TRIPWIRE_CATEGORIES.GATE_APPROVAL, 'GATE_APPROVAL');
    assert.equal(TRIPWIRE_ACTIONS.APPROVE, 'APPROVE_VISITOR');
    assert.equal(TRIPWIRE_ACTIONS.LEAVE_AT_GATE, 'LEAVE_AT_GATE');
    assert.equal(TRIPWIRE_ACTIONS.DENY, 'DENY_VISITOR');
  });

  it('builds Apple ActivityKit static attributes with category detection', () => {
    const attributes = buildLiveActivityAttributes(sampleLog);

    assert.equal(attributes.activityType, 'GATE_TRIPWIRE');
    assert.equal(attributes.logId, '64f123456789abcdef012345');
    assert.equal(attributes.category, 'Delivery');
    assert.equal(attributes.visitorName, 'Swiggy Delivery - Rajesh');
    assert.equal(attributes.gateName, 'Gate 2 - North Barrier');
    assert.equal(attributes.vehicleNumber, 'KA 03 MX 8812');
  });

  it('builds real-time content states for PENDING, INSIDE, LEFT_AT_GATE, and REJECTED', () => {
    // 1. Pending
    const pendingState = buildLiveActivityContentState({ ...sampleLog, logStatus: 'PENDING' });
    assert.equal(pendingState.status, 'PENDING');
    assert.equal(pendingState.bannerTitle, 'Gate Clearance Required');

    // 2. Inside (Approved)
    const approvedState = buildLiveActivityContentState({ ...sampleLog, logStatus: 'INSIDE' });
    assert.equal(approvedState.status, 'INSIDE');
    assert.equal(approvedState.bannerTitle, 'Entry Approved');

    // 3. Left at gate
    const leftAtGateState = buildLiveActivityContentState({ ...sampleLog, logStatus: 'LEFT_AT_GATE' });
    assert.equal(leftAtGateState.status, 'LEFT_AT_GATE');
    assert.equal(leftAtGateState.bannerTitle, 'Parcel Authorized at Gate');

    // 4. Rejected
    const rejectedState = buildLiveActivityContentState({ ...sampleLog, logStatus: 'REJECTED' });
    assert.equal(rejectedState.status, 'REJECTED');
    assert.equal(rejectedState.bannerTitle, 'Entry Denied');
  });

  it('builds complete interactive push payload with GATE_APPROVAL category', () => {
    const payload = buildTripwirePushPayload(sampleLog);

    assert.equal(payload.categoryId, 'GATE_APPROVAL');
    assert.equal(payload.channelId, 'visitors');
    assert.equal(payload.priority, 'high');
    assert.equal(payload.data.type, 'VISITOR_REQUEST');
    assert.equal(payload.data.tripwire, true);
    assert.equal(payload.data.logId, '64f123456789abcdef012345');
    assert.match(payload.title, /Delivery/);
    assert.match(payload.body, /KA 03 MX 8812/);
  });

  it('validates LEFT_AT_GATE in VisitorLog schema enum', () => {
    const logDoc = new VisitorLog({
      orgId: '64f987654321fedcba543210',
      residentId: '64fa1b2c3d4e5f6a7b8c9d0e',
      guardId: '64fb1b2c3d4e5f6a7b8c9d0f',
      entryType: 'WALK_IN',
      logStatus: 'LEFT_AT_GATE',
      actionHistory: [
        {
          action: 'LEFT_AT_GATE',
          actorId: '64fa1b2c3d4e5f6a7b8c9d0e',
        },
      ],
    });

    const validationError = logDoc.validateSync();
    assert.equal(validationError, undefined, 'LEFT_AT_GATE should be a valid schema enum value');
  });
});
