import { mapServiceFormToApiPayload } from '../utils/mapServiceFormToApiPayload';

describe('mapServiceFormToApiPayload', () => {
  const baseDateRange = { startDate: '2026-12-01', endDate: '2026-12-31' };
  const baseTimeWindow = { preset: 'FULL_DAY' as const, startTime: '07:00 AM', endTime: '08:00 PM' };

  it('maps BY_WALK mode, optional empty Aadhaar, photoUrl, and multi-villa targetDestinations', () => {
    const payload = mapServiceFormToApiPayload(
      {
        staffName: 'Ramesh',
        phone: '',
        aadhaarNumber: '',
        arrivalMode: 'BY_WALK',
        vehicleNo: 'KA-01-XX-9999', // must be omitted in BY_WALK
        photoUrl: '/uploads/visitors/vis-test123.jpg',
        villaDestinations: [
          { key: 'v1:r1', villaId: '660000000000000000000001', villaName: 'Villa 101', residentId: '660000000000000000000011', residentName: 'Alice' },
          { key: 'v1:r2', villaId: '660000000000000000000001', villaName: 'Villa 101', residentId: '660000000000000000000012', residentName: 'Bob' },
        ],
      },
      'electrician',
      baseDateRange,
      ['MON', 'TUE'],
      baseTimeWindow,
      { orgId: '660000000000000000000099' }
    );

    expect(payload.vehicleDetails).toEqual({ arrivalMode: 'BY_WALK', vehicleType: 'BY_WALK' });
    expect(payload.visitorDetails.photoUrl).toBe('/uploads/visitors/vis-test123.jpg');
    expect(payload.visitorDetails.idProofNumber).toBeUndefined();
    expect(payload.targetDestinations).toHaveLength(2);
    expect(payload.villaId).toBe('660000000000000000000001');
  });

  it('maps VEHICLE mode with uppercased plate number', () => {
    const payload = mapServiceFormToApiPayload(
      {
        staffName: 'Kumar',
        phone: '+919876543210',
        arrivalMode: 'VEHICLE',
        vehicleNo: 'ka-05-mn-4321',
      },
      'driver',
      baseDateRange,
      ['MON', 'TUE', 'WED'],
      baseTimeWindow
    );

    expect(payload.vehicleDetails).toEqual({
      arrivalMode: 'VEHICLE',
      vehicleType: 'VEHICLE',
      number: 'KA-05-MN-4321',
    });
  });
});
