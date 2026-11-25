import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import {
  VisitorInvitationTypeSheet,
  INVITATION_OPTIONS,
} from '../components/shared/VisitorInvitationTypeSheet';

// Mock safe area insets
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 40, bottom: 20, left: 0, right: 0 }),
}));

describe('VisitorInvitationTypeSheet - Five Pass Features Responsiveness & Accessibility', () => {
  const mockOnClose = jest.fn();
  const mockOnSelectType = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('contains exactly five visitor feature options', () => {
    expect(INVITATION_OPTIONS).toHaveLength(5);
    const types = INVITATION_OPTIONS.map((o) => o.type);
    expect(types).toEqual(['GUEST', 'GROUP', 'CAB', 'DELIVERY', 'SERVICE']);
  });

  it('renders all 5 features with titles, descriptions, and badges when visible', async () => {
    const { getByText } = await render(
      <VisitorInvitationTypeSheet
        visible={true}
        onClose={mockOnClose}
        onSelectType={mockOnSelectType}
      />
    );

    // 1. Guest Pass
    expect(getByText('Guest Pass')).toBeTruthy();
    expect(getByText('Pre-approve individual friends, family, or personal visitors')).toBeTruthy();

    // 2. Group Visit
    expect(getByText('Group Visit')).toBeTruthy();
    expect(getByText('Multi-Guest')).toBeTruthy();
    expect(getByText('Host events, parties, or bulk visitors with a single pass')).toBeTruthy();

    // 3. Cab / Auto
    expect(getByText('Cab / Auto')).toBeTruthy();
    expect(getByText('Pre-approve Uber, Ola, or taxi vehicles for auto gate barrier opening')).toBeTruthy();

    // 4. Delivery
    expect(getByText('Delivery')).toBeTruthy();
    expect(getByText('Quick entry pass for Swiggy, Zomato, Amazon, courier agents')).toBeTruthy();

    // 5. Service / Staff
    expect(getByText('Service / Staff')).toBeTruthy();
    expect(getByText('Recurring')).toBeTruthy();
    expect(getByText('Long-term entry pass for maid, driver, electrician, daily staff')).toBeTruthy();
  });

  it('calls onSelectType and onClose when an archetype card is pressed', async () => {
    const { getByText } = await render(
      <VisitorInvitationTypeSheet
        visible={true}
        onClose={mockOnClose}
        onSelectType={mockOnSelectType}
      />
    );

    // Press Cab / Auto option
    fireEvent.press(getByText('Cab / Auto'));
    expect(mockOnSelectType).toHaveBeenCalledWith('CAB');
    expect(mockOnClose).toHaveBeenCalledTimes(1);

    // Press Group Visit option
    fireEvent.press(getByText('Group Visit'));
    expect(mockOnSelectType).toHaveBeenCalledWith('GROUP');
    expect(mockOnClose).toHaveBeenCalledTimes(2);

    // Press Service / Staff option
    fireEvent.press(getByText('Service / Staff'));
    expect(mockOnSelectType).toHaveBeenCalledWith('SERVICE');
    expect(mockOnClose).toHaveBeenCalledTimes(3);
  });
});
