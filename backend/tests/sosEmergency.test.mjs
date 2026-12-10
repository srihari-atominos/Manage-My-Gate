import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import {
  normalizeMsg91Phone,
  buildSosVoicePayload,
  dispatchSosVoiceCalls,
} from '../src/features/sosAlert/sosAlert.voice.js';
import sosContactService from '../src/features/sosContact/sosContact.services.js';
import sosContactRepository from '../src/features/sosContact/sosContact.repository.js';
import sosAlertService from '../src/features/sosAlert/sosAlert.services.js';
import sosAlertRepository from '../src/features/sosAlert/sosAlert.repository.js';
import sosAlertEvents from '../src/features/sosAlert/sosAlert.events.js';
import villaService from '../src/features/villa/villa.services.js';
import userService from '../src/features/user/user.services.js';

test('normalizeMsg91Phone and buildSosVoicePayload format MSG91 v5 voice request cleanly', () => {
  assert.equal(normalizeMsg91Phone('9876543210', '91'), '919876543210');
  assert.equal(normalizeMsg91Phone('+91 98765-43210', '91'), '919876543210');
  assert.equal(normalizeMsg91Phone('123', '91'), '');

  const payloadNoDesc = buildSosVoicePayload({
    template: 'sos_alert_tts',
    callerId: '918000000001',
    clientNumber: '919876543210',
    alert: {
      residentName: 'Aarav',
      villaNumber: 'V-102',
      blockOrBuilding: 'Block A',
      emergencyType: 'GENERAL',
      description: '',
    },
  });
  assert.equal(payloadNoDesc.template, 'sos_alert_tts');
  assert.equal(payloadNoDesc.caller_id, '918000000001');
  assert.equal(payloadNoDesc.client_number, '919876543210');
  assert.equal(payloadNoDesc.variables.var1.type, 'number');
  assert.equal(payloadNoDesc.variables.var1.as_digits, true);
  assert.equal(payloadNoDesc.variables.var1.value, '102');
});

test('dispatchSosVoiceCalls sends automated MSG91 voice requests with deduped phones', async () => {
  const prevKey = process.env.MSG91_AUTH_KEY;
  const prevTpl = process.env.MSG91_VOICE_TEMPLATE;
  const prevCaller = process.env.MSG91_CALLER_ID;

  process.env.MSG91_AUTH_KEY = 'msg91testkey';
  process.env.MSG91_VOICE_TEMPLATE = 'sos_emergency_tpl';
  process.env.MSG91_CALLER_ID = '+918000000001';

  const calls = [];
  const mockFetch = async (url, opts) => {
    calls.push({ url, opts });
    return {
      ok: true,
      json: async () => ({ status: 'success' }),
    };
  };

  try {
    const summary = await dispatchSosVoiceCalls(
      {
        orgId: null,
        alert: { residentName: 'Rohan', villaNumber: 'A-12', emergencyType: 'SECURITY', description: '' },
        phoneNumbers: ['+919876543210', '9876543210', '+919999988888', '123'],
      },
      mockFetch
    );

    assert.equal(summary.provider, 'msg91');
    assert.equal(summary.attempted, 2);
    assert.equal(summary.succeeded, 2);
    assert.equal(summary.failed, 0);
    assert.equal(summary.skipped, false);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].url, 'https://control.msg91.com/api/v5/voice/call');
    assert.equal(calls[0].opts.headers.authkey, 'msg91testkey');
    const parsedBody = JSON.parse(calls[0].opts.body);
    assert.equal(parsedBody.template, 'sos_emergency_tpl');
    assert.equal(parsedBody.caller_id, '918000000001');
  } finally {
    process.env.MSG91_AUTH_KEY = prevKey;
    process.env.MSG91_VOICE_TEMPLATE = prevTpl;
    process.env.MSG91_CALLER_ID = prevCaller;
  }
});

test('sosContactService.getResolvedNeighborUsers resolves ALL_MEMBERS and SELECTED_MEMBERS', async () => {
  const orgId = new mongoose.Types.ObjectId();
  const callerId = new mongoose.Types.ObjectId();
  const neighbor1 = new mongoose.Types.ObjectId();
  const neighbor2 = new mongoose.Types.ObjectId();
  const neighbor3 = new mongoose.Types.ObjectId();

  const origFindByUser = sosContactRepository.findByUser;
  const origGetUserById = userService.getUserById;

  sosContactRepository.findByUser = async () => ({
    orgId,
    userId: callerId,
    entries: [
      {
        selectionMode: 'ALL_MEMBERS',
        targetVillaId: {
          _id: new mongoose.Types.ObjectId(),
          residents: [{ userId: neighbor1 }, { userId: neighbor2 }, { userId: callerId }],
        },
      },
      {
        selectionMode: 'SELECTED_MEMBERS',
        targetVillaId: { _id: new mongoose.Types.ObjectId(), residents: [] },
        memberIds: [neighbor2, neighbor3],
      },
    ],
  });

  userService.getUserById = async (id) => ({
    _id: id,
    name: `User-${String(id).slice(-4)}`,
    phone: '+919800000001',
  });

  try {
    const resolved = await sosContactService.getResolvedNeighborUsers(orgId, callerId);
    const ids = resolved.map((u) => String(u._id));
    assert.equal(ids.length, 3);
    assert.ok(ids.includes(String(neighbor1)));
    assert.ok(ids.includes(String(neighbor2)));
    assert.ok(ids.includes(String(neighbor3)));
    assert.ok(!ids.includes(String(callerId)));
  } finally {
    sosContactRepository.findByUser = origFindByUser;
    userService.getUserById = origGetUserById;
  }
});

test('sosAlertService.triggerSos works with optional description and respects cooldown', async () => {
  const orgId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const alertId = new mongoose.Types.ObjectId();

  const origFindRecent = sosAlertRepository.findRecentActiveByUser;
  const origCreate = sosAlertRepository.create;
  const origGetUser = userService.getUserById;
  const origGetVillas = villaService.getUnitsByResidentUserIds;
  const origGetNeighbors = sosContactService.getResolvedNeighborUsers;
  const origGetPref = sosContactService.getPrimaryCallPreference;
  const origGetGuards = sosAlertService.getActiveOrgGuards;
  const origEmit = sosAlertEvents.emit;
  const origStartSession = mongoose.startSession;

  mongoose.startSession = async () => ({
    startTransaction() {},
    commitTransaction: async () => {},
    abortTransaction: async () => {},
    endSession: async () => {},
  });

  const emitted = [];
  sosAlertEvents.emit = (ev, payload) => {
    emitted.push({ ev, payload });
  };
  userService.getUserById = async () => ({ _id: userId, name: 'Kiran', phone: '+919111111111' });
  villaService.getUnitsByResidentUserIds = async () => [
    { _id: new mongoose.Types.ObjectId(), orgId, unitNumber: 'V-14', blockOrBuilding: 'East' },
  ];
  sosContactService.getResolvedNeighborUsers = async () => [
    { _id: new mongoose.Types.ObjectId(), name: 'Neighbor A', phone: '+919333333333' },
  ];
  sosContactService.getPrimaryCallPreference = async () => ({
    primaryCallPreference: 'NEIGHBOR',
    primaryNeighborUserId: null,
  });
  sosAlertService.getActiveOrgGuards = async () => [{ _id: new mongoose.Types.ObjectId(), name: 'Guard 1', phone: '+919222222222' }];

  try {
    // 1. Fresh trigger without description (NEIGHBOR preference)
    sosAlertRepository.findRecentActiveByUser = async () => null;
    sosAlertRepository.create = async (data) => ({ _id: alertId, ...data });

    const res1 = await sosAlertService.triggerSos(orgId, userId, {});
    assert.equal(res1.alreadyActive, false);
    assert.equal(res1.alert.description, '');
    assert.equal(res1.alert.villaNumber, 'V-14');
    assert.equal(res1.alert.residentName, 'Kiran');
    assert.equal(res1.alert.primaryCallTarget, 'NEIGHBOR');
    assert.equal(res1.alert.primaryCallPhone, '+919333333333');
    assert.equal(res1.alert.primaryCallName, 'Neighbor A');
    assert.equal(res1.alert.guardContactPhone, '+919222222222');
    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].ev, 'SOS_TRIGGERED');

    // 2. Cooldown hit returns alreadyActive: true
    sosAlertRepository.findRecentActiveByUser = async () => res1.alert;
    const res2 = await sosAlertService.triggerSos(orgId, userId, {});
    assert.equal(res2.alreadyActive, true);
    assert.equal(emitted.length, 1);
  } finally {
    sosAlertRepository.findRecentActiveByUser = origFindRecent;
    sosAlertRepository.create = origCreate;
    userService.getUserById = origGetUser;
    villaService.getUnitsByResidentUserIds = origGetVillas;
    sosContactService.getResolvedNeighborUsers = origGetNeighbors;
    sosContactService.getPrimaryCallPreference = origGetPref;
    sosAlertService.getActiveOrgGuards = origGetGuards;
    sosAlertEvents.emit = origEmit;
    mongoose.startSession = origStartSession;
  }
});

test('sosAlertService.getAlertById enforces resident/neighbor/responder access', async () => {
  const orgId = new mongoose.Types.ObjectId();
  const ownerId = new mongoose.Types.ObjectId();
  const neighborId = new mongoose.Types.ObjectId();
  const strangerId = new mongoose.Types.ObjectId();
  const alertId = new mongoose.Types.ObjectId();

  const origFindById = sosAlertRepository.findById;
  sosAlertRepository.findById = async () => ({
    _id: alertId,
    orgId,
    triggeredBy: ownerId,
    notifiedNeighborIds: [neighborId],
    status: 'ACTIVE',
  });

  try {
    const byOwner = await sosAlertService.getAlertById(orgId, alertId, ownerId, false);
    assert.equal(String(byOwner._id), String(alertId));

    const byNeighbor = await sosAlertService.getAlertById(orgId, alertId, neighborId, false);
    assert.equal(String(byNeighbor._id), String(alertId));

    const byGuard = await sosAlertService.getAlertById(orgId, alertId, strangerId, true);
    assert.equal(String(byGuard._id), String(alertId));

    await assert.rejects(
      () => sosAlertService.getAlertById(orgId, alertId, strangerId, false),
      (err) => err?.statusCode === 403
    );
  } finally {
    sosAlertRepository.findById = origFindById;
  }
});
