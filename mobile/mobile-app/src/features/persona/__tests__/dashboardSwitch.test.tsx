import React from 'react';
import { render } from '@testing-library/react-native';
import DashboardScreen from '@/app/(resident)/(home)/dashboard';

let mockUser: any = null;
jest.mock('@/src/features/auth/hooks/useAuth', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('@/components/dashboard/GuardHome', () => {
  const { Text } = require('react-native');
  return { __esModule: true, default: () => <Text>guard home</Text> };
});
jest.mock('@/components/dashboard/DefaultHome', () => {
  const { Text } = require('react-native');
  return { __esModule: true, default: () => <Text>default home</Text> };
});

const shown = async (user: any) => {
  mockUser = user;
  const view = await render(<DashboardScreen />);
  return view.queryByText('guard home') ? 'guard' : view.queryByText('default home') ? 'default' : 'nothing';
};

describe('Home per persona', () => {
  it('gives guards the gate desk and everyone else the existing Home', async () => {
    expect(await shown({ role: 'Security Guard', permissions: ['visitor:guard', 'visitor:gate_console'] })).toBe('guard');
    expect(await shown({ role: 'Resident Owner', permissions: ['visitor:resident'] })).toBe('default');
    expect(await shown({ role: 'Community Admin', permissions: ['*'] })).toBe('default');
  });
});
