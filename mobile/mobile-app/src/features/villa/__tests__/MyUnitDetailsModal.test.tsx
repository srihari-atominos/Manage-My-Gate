import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import { MyUnitDetailsModal } from '../components/MyUnitDetailsModal';
import { fetchMyUnits } from '../services/villaService';

jest.mock('../services/villaService', () => ({
  fetchMyUnits: jest.fn(),
}));

jest.mock('@/components/ui/Skeleton', () => ({
  Skeleton: () => null,
}));

jest.mock('@/components/ui/BottomSheet', () => ({
  BottomSheet: ({ visible, children }: any) => (visible ? children : null),
}));

jest.mock('@/components/feedback/EmptyState', () => ({
  EmptyState: () => null,
}));

describe('MyUnitDetailsModal (resident self-service without villas:read)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('loads and displays the user unit details and associate members in read-only mode', async () => {
    (fetchMyUnits as jest.Mock).mockResolvedValue({
      data: {
        data: [
          {
            _id: 'v-122',
            unitNumber: '122',
            blockOrBuilding: 'Block B',
            floor: '3',
            floorAreaSqFt: 1400,
            type: 'Apartment',
            status: 'Occupied',
            primaryResidentId: 'u-1',
            residents: [
              {
                userId: { _id: 'u-1', name: 'Naveen PV', email: 'naveen@example.com' },
                residencyType: 'Resident Tenant',
              },
              {
                userId: { _id: 'u-2', name: 'Asha PV', email: 'asha@example.com' },
                residencyType: 'Family',
              },
            ],
          },
        ],
      },
    });

    await render(
      <MyUnitDetailsModal visible onClose={jest.fn()} activeUnitNumber="122" />
    );

    await waitFor(() => {
      expect(screen.getByText('Unit 122')).toBeTruthy();
    });

    expect(screen.getByText('Block B')).toBeTruthy();
    expect(screen.getByText('1400 sq.ft')).toBeTruthy();
    expect(screen.getByText('Naveen PV')).toBeTruthy();
    expect(screen.getByText('Asha PV')).toBeTruthy();
    expect(screen.getByText('Resident Tenant')).toBeTruthy();
    expect(screen.getByText('Primary')).toBeTruthy();

    // Must remain strictly read-only (no admin Edit/Assign/Delete buttons)
    expect(screen.queryByText('Edit Unit')).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
  });

  it('renders empty state when user has no assigned unit', async () => {
    (fetchMyUnits as jest.Mock).mockResolvedValue({ data: { data: [] } });

    await render(<MyUnitDetailsModal visible onClose={jest.fn()} />);

    await waitFor(() => {
      expect(fetchMyUnits).toHaveBeenCalled();
    });
    expect(screen.queryByTestId('my-unit-members-list')).toBeNull();
  });
});
