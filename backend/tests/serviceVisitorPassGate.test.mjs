import test from 'node:test';
import assert from 'node:assert/strict';
import staffAttendanceService from '../src/features/staffAttendance/staffAttendance.service.js';
import visitorLogService from '../src/features/visitorLog/visitorLog.service.js';

test('parseScanPayload extracts staffCode and passId from MMG:SERVICE barcode', () => {
  const parsed = staffAttendanceService.parseScanPayload('MMG:SERVICE:432953:65f0a1b2c3d4e5f60718293a:Ramesh_Plumber');
  assert.equal(parsed.staffCode, '432953');
  assert.equal(parsed.technicianId, '65f0a1b2c3d4e5f60718293a');
});

test('_lookupServicePassForScan maps an active SERVICE VisitorPass to StaffLookup shape', async () => {
  const origFindActive = visitorLogService.findActiveLogForPass;
  visitorLogService.findActiveLogForPass = async () => null;
  try {
    const pass = {
      _id: '65f0a1b2c3d4e5f60718293a',
      orgId: '65f0a1b2c3d4e5f60718293b',
      visitorName: 'Ramesh Plumber',
      visitorPhone: '+919876543210',
      serviceCategory: 'Plumber',
      companyName: 'QuickFix',
      shortCode: '432953',
      status: 'ACTIVE',
      validFrom: new Date(Date.now() - 3600_000),
      validUntil: new Date(Date.now() + 86400_000),
    };

    const result = await staffAttendanceService._lookupServicePassForScan(
      pass,
      { staffCode: '432953' },
      '65f0a1b2c3d4e5f60718293b'
    );

    assert.equal(result.technician.name, 'Ramesh Plumber');
    assert.equal(result.technician.staffCode, '432953');
    assert.equal(result.technician.department, 'Plumber');
    assert.equal(result.canCheckIn, true);
    assert.equal(result.canCheckOut, false);
  } finally {
    visitorLogService.findActiveLogForPass = origFindActive;
  }
});

test('_lookupServicePassForScan rejects expired SERVICE VisitorPass with 403', async () => {
  const origFindActive = visitorLogService.findActiveLogForPass;
  visitorLogService.findActiveLogForPass = async () => null;
  try {
    const pass = {
      _id: '65f0a1b2c3d4e5f60718293a',
      orgId: '65f0a1b2c3d4e5f60718293b',
      visitorName: 'Expired Worker',
      shortCode: '432953',
      status: 'ACTIVE',
      validFrom: new Date(Date.now() - 172800_000),
      validUntil: new Date(Date.now() - 3600_000),
    };

    await assert.rejects(
      () =>
        staffAttendanceService._lookupServicePassForScan(
          pass,
          { staffCode: '432953' },
          '65f0a1b2c3d4e5f60718293b'
        ),
      (err) => err.statusCode === 403 && /expired/i.test(err.message)
    );
  } finally {
    visitorLogService.findActiveLogForPass = origFindActive;
  }
});
