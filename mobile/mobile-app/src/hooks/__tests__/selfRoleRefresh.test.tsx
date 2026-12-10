import React from 'react';
import { renderHook, act } from '@testing-library/react-native';

const mockDispatch = jest.fn(() => Promise.resolve());
const handlers: Record<string, (p?: any) => void> = {};
const mockSocket = {
  connected: true,
  on: jest.fn((e: string, h: any) => { handlers[e] = h; }),
  off: jest.fn(),
  connect: jest.fn(),
};

jest.mock('react-redux', () => ({
  useDispatch: () => mockDispatch,
  useSelector: (sel: any) =>
    sel({ auth: { isAuthenticated: true, user: { id: 'u1', orgId: 'o1', role: 'Resident Owner', permissions: [] } } }),
}));
jest.mock('../useAppSocket', () => ({ __esModule: true, default: () => ({ socket: mockSocket }), useAppSocket: () => ({ socket: mockSocket }) }));
jest.mock('../../features/auth/store/authSlice', () => ({
  updateTokenAndUser: (p: any) => ({ type: 'update', p }),
  switchWorkspaceContextThunk: (p: any) => ({ type: 'switch', p }),
}));
jest.mock('../../features/integrationHub/store/integrationHubSlice', () => ({}));
jest.mock('../../features/visitor/store/visitorPassSlice', () => ({}));
jest.mock('../../features/visitor/utils/mapBackendWalkInToApprovalItem', () => ({}));
jest.mock('../../features/billing/store/billingSlice', () => ({}));
jest.mock('../../features/complaints/store/complaintSlice', () => ({}));
jest.mock('../../features/noticeBoard/store/noticeBoardSlice', () => ({}));
jest.mock('../../features/directory/store/communityNoteSlice', () => ({}));
jest.mock('../../features/staff/store/staffSlice', () => ({}));

import { useGlobalAppSocket } from '../useGlobalAppSocket';

describe('self role change refresh', () => {
  beforeEach(() => { jest.useFakeTimers(); mockDispatch.mockClear(); });
  afterEach(() => jest.useRealTimers());

  it('reloads session when admin changes own role', async () => {
    await renderHook(() => useGlobalAppSocket());
    await act(async () => { handlers.USER_UPDATED({ userId: 'u1', orgId: 'o1', action: 'roles_updated', roles: ['Guard'] }); });
    await act(async () => { jest.advanceTimersByTime(300); });
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'switch', p: {} });
  });

  it('ignores another user role change', async () => {
    await renderHook(() => useGlobalAppSocket());
    await act(async () => { handlers.USER_UPDATED({ userId: 'other', orgId: 'o1', action: 'roles_updated' }); });
    await act(async () => { jest.advanceTimersByTime(300); });
    expect(mockDispatch).not.toHaveBeenCalled();
  });
});
