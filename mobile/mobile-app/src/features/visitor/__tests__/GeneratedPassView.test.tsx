import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { GeneratedPassView, GeneratedPassData } from '../components/shared/GeneratedPassView';
import * as qrPngGenerator from '@/src/utils/qrPngGenerator';
import * as passDocumentGenerator from '../utils/passDocumentGenerator';

jest.mock('@/src/utils/qrPngGenerator', () => ({
  shareQrImage: jest.fn().mockResolvedValue(true),
  generateUnicodeQr: jest.fn().mockReturnValue(['███']),
}));

jest.mock('../utils/passDocumentGenerator', () => {
  const actual = jest.requireActual('../utils/passDocumentGenerator');
  return {
    ...actual,
    sharePassDocumentPdf: jest.fn().mockResolvedValue(true),
  };
});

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

  it('renders Share QR Pass (Image) and Share Pass Document (PDF) buttons and does not render "Share Pass Message"', async () => {
    const { getByText, queryByText } = await render(
      <GeneratedPassView passData={mockPassData} onDone={mockOnDone} />
    );

    expect(getByText('Share QR Pass (Image)')).toBeTruthy();
    expect(getByText('Share Pass Document (PDF)')).toBeTruthy();

    // Redundant orange Share Pass Message button must NOT be present
    expect(queryByText('Share Pass Message')).toBeNull();

    // Common action buttons
    expect(getByText('Copy Code')).toBeTruthy();
    expect(getByText('Back to Dashboard')).toBeTruthy();
  });

  it('invokes shareQrImage with QR payload and ticket details when Share QR Pass (Image) is pressed', async () => {
    const { getByText } = await render(
      <GeneratedPassView passData={mockPassData} onDone={mockOnDone} />
    );

    const shareButton = getByText('Share QR Pass (Image)');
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

  it('renders service pass photo, category, villa, By Walk mode, and shares PDF document', async () => {
    const servicePass: GeneratedPassData = {
      id: '60c72b2f9b1d8e25d88db699',
      passType: 'SERVICE',
      visitorName: 'Ramesh Electrician',
      phone: '+919876543210',
      code: '849201',
      category: 'Electrician',
      villaLabel: 'Villa 101 - Block A, Villa 202 - Block B',
      arrivalMode: 'BY_WALK',
      photoUrl: '/uploads/visitors/vis-ramesh.jpg',
      aadhaarMasked: 'XXXX XXXX 9012',
      allowedWeekdays: ['MON', 'WED', 'FRI'],
      validFrom: '2026-12-01T00:00:00.000Z',
      validUntil: '2026-12-31T23:59:59.000Z',
    };

    const { getByText, getByLabelText } = await render(
      <GeneratedPassView passData={servicePass} onDone={mockOnDone} />
    );

    expect(getByLabelText('Ramesh Electrician photo')).toBeTruthy();
    expect(getByText('Electrician')).toBeTruthy();
    expect(getByText('By Walk')).toBeTruthy();
    expect(getByText('XXXX XXXX 9012')).toBeTruthy();

    fireEvent.press(getByText('Share Pass Document (PDF)'));

    await waitFor(() => {
      expect(passDocumentGenerator.sharePassDocumentPdf).toHaveBeenCalledTimes(1);
      expect(passDocumentGenerator.sharePassDocumentPdf).toHaveBeenCalledWith(
        expect.objectContaining({
          passCode: '849201',
          visitorName: 'Ramesh Electrician',
          category: 'Electrician',
          arrivalMode: 'BY_WALK',
          photoUrl: '/uploads/visitors/vis-ramesh.jpg',
          aadhaarMasked: 'XXXX XXXX 9012',
        })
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
