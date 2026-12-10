import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { VillaCard } from '../components/VillaCard';

describe('VillaCard unit associate members default display', () => {
  const sampleVilla: any = {
    _id: 'v-104',
    unitNumber: '104',
    blockOrBuilding: 'Block B',
    floor: '1',
    type: 'Apartment',
    status: 'Occupied',
    primaryResidentId: 'u-1',
    primaryResident: { _id: 'u-1', name: 'Arjun Menon', email: 'arjun@example.com' },
    residents: [
      { userId: { _id: 'u-1', name: 'Arjun Menon', email: 'arjun@example.com' }, residencyType: 'Resident Owner' },
      { userId: { _id: 'u-2', name: 'Meera Menon', email: 'meera@example.com' }, residencyType: 'Family' },
    ],
  };

  it('hides unit associate members list from the outside of VillaCard and shows member count', async () => {
    await render(<VillaCard villa={sampleVilla} onPress={jest.fn()} />);

    expect(screen.queryByTestId('unit-associate-members')).toBeNull();
    expect(screen.queryByText('Meera Menon')).toBeNull();
    expect(screen.getByText(/Members:\s*2/)).toBeTruthy();
    expect(screen.queryByText('Edit Unit')).toBeNull();
  });

  it('shows Edit Unit cleanly when onEdit is provided for admin', async () => {
    await render(<VillaCard villa={sampleVilla} onPress={jest.fn()} onEdit={jest.fn()} />);

    expect(screen.queryByTestId('unit-associate-members')).toBeNull();
    expect(screen.getByText('Edit Unit')).toBeTruthy();
  });
});
