import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { GeneratedPassView, GeneratedPassData } from '../components/shared/GeneratedPassView';
import * as qrPngGenerator from '@/src/utils/qrPngGenerator';

jest.mock('@/src/utils/qrPngGenerator', () => ({
  shareQrImage: jest.fn().mockResolvedValue(true),
  generateUnicodeQr: jest.fn().mockReturnValue(['███']),
}));

describe('GeneratedPassView - Unified Pass Sharing & Actions', () => {
  const mockPassData: GeneratedPassData = {
    id: '60c72b2f9b1d8e25d88db652',
    passType: 'CAB',
    visitorName: 'Red Taxi Driver',
    phone: '9843210987',
    code: '562790',
    validFrom: '2026-11-24T09:00:00.000Z',
    validUntil: '2026-11-24T18:00:00.000Z',
    provider: 'Red Taxi',
    vehicleNo: 'TN-38-BZ-4545',
  };

  const mockOnDone = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders unified "Share Visitor Pass" button and does not render "Share Pass Message"', async () => {
    const { getByText, queryByText } = await render(
      <GeneratedPassView passData={mockPassData} onDone={mockOnDone} />
    );

    // Primary share button must be present
    expect(getByText('Share Visitor Pass')).toBeTruthy();

    // Redundant orange Share Pass Message button must NOT be present
    expect(queryByText('Share Pass Message')).toBeNull();

    // Common action buttons
    expect(getByText('Copy Code')).toBeTruthy();
    expect(getByText('Back to Dashboard')).toBeTruthy();
  });

  it('invokes shareQrImage with QR payload and ticket details when Share Visitor Pass is pressed', async () => {
    const { getByText } = await render(
      <GeneratedPassView passData={mockPassData} onDone={mockOnDone} />
    );

    const shareButton = getByText('Share Visitor Pass');
    fireEvent.press(shareButton);

    await waitFor(() => {
      expect(qrPngGenerator.shareQrImage).toHaveBeenCalledTimes(1);
      expect(qrPngGenerator.shareQrImage).toHaveBeenCalledWith(
        expect.any(String),
        '562790',
        'Nahom Visitor Pass - 562790',
        expect.arrayContaining([
          'NAHOM VISITOR PASS',
          'PASS CODE: 562790',
          'VISITOR: Red Taxi Driver',
          'PRESENT CODE OR SCAN AT COMMUNITY GATE',
        ])
      );
    });
  });

  it('calls onDone when Back to Dashboard button is tapped', async () => {
    const { getByText } = await render(
      <GeneratedPassView passData={mockPassData} onDone={mockOnDone} />
    );

    const doneButton = getByText('Back to Dashboard');
    fireEvent.press(doneButton);

    expect(mockOnDone).toHaveBeenCalledTimes(1);
  });
});
