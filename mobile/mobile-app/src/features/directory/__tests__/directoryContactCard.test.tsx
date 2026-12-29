import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { DirectoryContactCard } from '../components/DirectoryContactCard';
import { DirectoryMember } from '../types/directoryTypes';

let mockPersona = 'default';
jest.mock('@/src/features/persona/useUiPersona', () => ({ useUiPersona: () => mockPersona }));

// Mock translation
jest.mock('@/src/utils/i18n', () => {
  const React = require('react');
  const I18nContext = React.createContext({
    language: 'en',
    isRTL: false,
    t: (key: string, fallback: string) => fallback || key,
    tRole: (r: string) => r,
    translateText: (text: string) => text,
  });

  return {
    __esModule: true,
    I18nContext,
    default: {
      t: (key: string, fallback: string) => fallback || key,
      tRole: (r: string, fallback: string) => fallback || r,
      translateText: (text: string) => text,
      getCurrentLanguage: () => 'en',
      subscribe: () => () => {},
    },
    useTranslation: () => ({
      t: (key: string, fallback: string) => fallback || key,
      hasKey: () => false,
      translateText: (text: string) => text,
      i18n: { tRole: (r: string) => r },
    }),
    translateText: (text: string) => text,
    t: (key: string, fallback: string) => fallback || key,
    tRole: (role: string, fallback: string) => fallback || role,
    i18n: {
      t: (key: string, fallback: string) => fallback || key,
      tRole: (r: string, fallback: string) => fallback || r,
      translateText: (text: string) => text,
      getCurrentLanguage: () => 'en',
      subscribe: () => () => {},
    },
  };
});

describe('DirectoryContactCard Privacy Redaction', () => {
  const visibleMember: DirectoryMember = {
    id: 'u1',
    userId: 'u1',
    name: 'Alice Resident',
    role: 'resident',
    unitNumber: 'V-101',
    phone: '+91 98765 43210',
    email: 'alice@example.com',
    showPhoneInDirectory: true,
  };

  const hiddenMember: DirectoryMember = {
    id: 'u2',
    userId: 'u2',
    name: 'Bob Private',
    role: 'resident',
    unitNumber: 'V-102',
    phone: null,
    email: 'bob@example.com',
    showPhoneInDirectory: false,
  };

  it('renders phone number and Call button when showPhoneInDirectory is true', async () => {
    await render(<DirectoryContactCard member={visibleMember} />);

    expect(screen.getByText('+91 98765 43210')).toBeTruthy();
    expect(screen.getByLabelText(/^Call /)).toBeTruthy();
    expect(screen.queryByText('Phone number kept private')).toBeNull();
  });

  it('hides phone number and Call button and displays private indicator when showPhoneInDirectory is false', async () => {
    await render(<DirectoryContactCard member={hiddenMember} />);

    expect(screen.queryByText('+91 98765 43210')).toBeNull();
    expect(screen.queryByLabelText(/^Call /)).toBeNull();
    expect(screen.getByText('Phone number kept private')).toBeTruthy();
  });

  it('masks the number for a guard but still lets them call', async () => {
    mockPersona = 'guard';
    await render(<DirectoryContactCard member={visibleMember} />);
    mockPersona = 'default';

    expect(screen.queryByText('+91 98765 43210')).toBeNull();
    expect(screen.getByText('••••••210')).toBeTruthy();
    expect(screen.getByLabelText(/^Call /)).toBeTruthy();
  });
});
