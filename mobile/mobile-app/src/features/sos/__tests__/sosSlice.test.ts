import sosReducer, {
  sosSocketAlertReceived,
  setAlarmMuted,
  triggerSosThunk,
  acknowledgeSosThunk,
  resolveSosThunk,
  cancelSosThunk,
  saveNeighborContactsThunk,
  fetchSosAlertByIdThunk,
} from '../store/sosSlice';
import type { SosAlertItem } from '../services/sosService';

const makeAlert = (overrides: Partial<SosAlertItem> = {}): SosAlertItem => ({
  _id: 'alert-1',
  orgId: 'org-1',
  triggeredBy: 'user-1',
  residentName: 'Aarav',
  villaNumber: 'V-101',
  emergencyType: 'GENERAL',
  description: '',
  status: 'ACTIVE',
  createdAt: '2026-11-29T07:00:00.000Z',
  ...overrides,
});

describe('sosSlice', () => {
  it('adds an active SOS alert on socket trigger and resets alarmMuted', () => {
    const initial = sosReducer(undefined, setAlarmMuted(true));
    const next = sosReducer(initial, sosSocketAlertReceived(makeAlert()));
    expect(next.activeAlerts).toHaveLength(1);
    expect(next.activeAlerts[0].villaNumber).toBe('V-101');
    expect(next.alarmMuted).toBe(false);
  });

  it('moves alert from activeAlerts to history on resolve or cancel', () => {
    const active = sosReducer(undefined, sosSocketAlertReceived(makeAlert()));
    const resolved = sosReducer(
      active,
      sosSocketAlertReceived(makeAlert({ status: 'RESOLVED' }))
    );
    expect(resolved.activeAlerts).toHaveLength(0);
    expect(resolved.history).toHaveLength(1);
    expect(resolved.history[0].status).toBe('RESOLVED');
  });

  it('handles trigger, acknowledge, resolve, and cancel thunks', () => {
    let state = sosReducer(undefined, { type: '@@INIT' });
    state = sosReducer(state, {
      type: triggerSosThunk.fulfilled.type,
      payload: { data: makeAlert({ _id: 'a-2', description: '' }) },
    });
    expect(state.activeAlerts[0]._id).toBe('a-2');

    state = sosReducer(state, {
      type: acknowledgeSosThunk.fulfilled.type,
      payload: makeAlert({ _id: 'a-2', status: 'ACKNOWLEDGED', acknowledgedByName: 'Guard 1' }),
    });
    expect(state.activeAlerts[0].status).toBe('ACKNOWLEDGED');

    state = sosReducer(state, {
      type: resolveSosThunk.fulfilled.type,
      payload: makeAlert({ _id: 'a-2', status: 'RESOLVED' }),
    });
    expect(state.activeAlerts).toHaveLength(0);
    expect(state.history[0]._id).toBe('a-2');

    state = sosReducer(state, {
      type: cancelSosThunk.fulfilled.type,
      payload: makeAlert({ _id: 'a-3', status: 'CANCELLED' }),
    });
    expect(state.history[0].status).toBe('CANCELLED');
  });

  it('stores primaryCallPreference and primaryNeighborUserId on saveNeighborContactsThunk', () => {
    const state = sosReducer(undefined, {
      type: saveNeighborContactsThunk.fulfilled.type,
      payload: {
        entries: [],
        primaryCallPreference: 'NEIGHBOR',
        primaryNeighborUserId: 'user-neighbor-1',
      },
    });
    expect(state.primaryCallPreference).toBe('NEIGHBOR');
    expect(state.primaryNeighborUserId).toBe('user-neighbor-1');
  });

  it('stores selectedAlert on fetchSosAlertByIdThunk.fulfilled', () => {
    const state = sosReducer(undefined, {
      type: fetchSosAlertByIdThunk.fulfilled.type,
      payload: makeAlert({ _id: 'a-detail', description: 'Medical help' }),
    });
    expect(state.selectedAlert?._id).toBe('a-detail');
    expect(state.selectedAlert?.description).toBe('Medical help');
  });
});
