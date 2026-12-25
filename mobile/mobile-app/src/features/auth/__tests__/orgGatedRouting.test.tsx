import React from 'react';
import { render, screen } from '@testing-library/react-native';

const mockUseAuth = jest.fn();

jest.mock('@/src/features/auth/hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));

jest.mock('@/src/features/sos/hooks/useSosSocket', () => ({
  useSosSocket: jest.fn(),
}));

jest.mock('@/components/ui/AppLoader', () => ({
  AppLoader: () => null,
}));

jest.mock('expo-router', () => {
  const mockReact = require('react');
  const mockRN = require('react-native');
  const Redirect = ({ href }: { href: string }) =>
    mockReact.createElement(mockRN.Text, { testID: 'redirect' }, String(href));
  return { Redirect };
});

jest.mock('@/components/navigation/MainTabs', () => {
  const mockReact = require('react');
  const mockRN = require('react-native');
  return { MainTabs: () => mockReact.createElement(mockRN.View, { testID: 'resident-stack' }) };
});

import IndexScreen from '../../../../app/index';
import ResidentLayout from '../../../../app/(resident)/_layout';
import { resolveHomeRoute } from '../utils/landing';

describe('Organization-gated routing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('IndexScreen redirects unauthenticated user to /(auth)/login', async () => {
    mockUseAuth.mockReturnValue({ isInitialized: true, isAuthenticated: false, user: null });
    await render(<IndexScreen />);
    expect(screen.getByTestId('redirect').props.children).toBe('/(auth)/login');
  });

  it('IndexScreen redirects authenticated user without org membership to /(auth)/no-community', async () => {
    mockUseAuth.mockReturnValue({
      isInitialized: true,
      isAuthenticated: true,
      user: { id: 'u1', orgId: null, availableWorkspaces: [], landing: 'no_community' },
    });
    await render(<IndexScreen />);
    expect(screen.getByTestId('redirect').props.children).toBe('/(auth)/no-community');
  });

  it('IndexScreen redirects authenticated user with DB org membership to /(resident)/dashboard', async () => {
    mockUseAuth.mockReturnValue({
      isInitialized: true,
      isAuthenticated: true,
      user: { id: 'u1', orgId: 'org-1', availableWorkspaces: [{ orgId: 'org-1' }], landing: 'member' },
    });
    await render(<IndexScreen />);
    expect(screen.getByTestId('redirect').props.children).toBe('/(resident)/dashboard');
  });

  it('resolveHomeRoute returns /(resident)/dashboard for an active community user', () => {
    expect(resolveHomeRoute({ id: 'u1', orgId: 'org-1', availableWorkspaces: [{ orgId: 'org-1' }] })).toBe('/(resident)/dashboard');
  });

  it('ResidentLayout blocks authenticated user without org membership and redirects to /(auth)/no-community', async () => {
    mockUseAuth.mockReturnValue({
      isInitialized: true,
      isAuthenticated: true,
      user: { id: 'u1', orgId: null, availableWorkspaces: [], landing: 'no_community' },
    });
    await render(<ResidentLayout />);
    expect(screen.getByTestId('redirect').props.children).toBe('/(auth)/no-community');
    expect(screen.queryByTestId('resident-stack')).toBeNull();
  });

  it('ResidentLayout renders resident stack only when user has an active org membership', async () => {
    mockUseAuth.mockReturnValue({
      isInitialized: true,
      isAuthenticated: true,
      user: { id: 'u1', orgId: 'org-1', availableWorkspaces: [{ orgId: 'org-1' }], landing: 'member' },
    });
    await render(<ResidentLayout />);
    expect(screen.getByTestId('resident-stack')).toBeTruthy();
    expect(screen.queryByTestId('redirect')).toBeNull();
  });
});
