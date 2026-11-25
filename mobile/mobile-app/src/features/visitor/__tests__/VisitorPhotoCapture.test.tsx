import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { VisitorPhotoCapture } from '../components/guard/VisitorPhotoCapture';

// Mock VisitorCameraCaptureModal
jest.mock('../components/guard/VisitorCameraCaptureModal', () => {
  const React = require('react');
  const { View, Text } = require('react-native');
  const MockModal = ({ visible }: any) =>
    visible ? (
      <View testID="visitor-camera-modal">
        <Text>Gate Live Camera</Text>
      </View>
    ) : null;
  return {
    __esModule: true,
    VisitorCameraCaptureModal: MockModal,
    default: MockModal,
  };
});

// Mock expo-image-manipulator
jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn().mockResolvedValue({
    uri: 'file://mock/manipulated_photo.jpg',
    width: 720,
    height: 720,
  }),
  SaveFormat: { JPEG: 'jpeg' },
}));

// Mock expo-image-picker
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  MediaTypeOptions: { Images: 'Images' },
}));

describe('VisitorPhotoCapture Component', () => {
  const mockOnChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders initial empty state with live camera trigger button', async () => {
    const { getByText } = await render(<VisitorPhotoCapture photo={null} onChange={mockOnChange} />);

    expect(getByText('Take Live Photo at Gate')).toBeTruthy();
    expect(getByText('Choose from Gallery')).toBeTruthy();
  });

  it('opens in-app live camera modal when "Take Live Photo at Gate" is pressed', async () => {
    const { getByText } = await render(<VisitorPhotoCapture photo={null} onChange={mockOnChange} />);

    const takePhotoBtn = getByText('Take Live Photo at Gate');
    fireEvent.press(takePhotoBtn);

    await waitFor(() => {
      expect(getByText('Gate Live Camera')).toBeTruthy();
    });
  });

  it('renders attached photo state with badge and remove action', async () => {
    const mockPhoto = {
      uri: 'file://mock/visitor_live_123.jpg',
      name: 'visitor_live_123.jpg',
      type: 'image/jpeg',
    };

    const { getByText } = await render(<VisitorPhotoCapture photo={mockPhoto} onChange={mockOnChange} />);

    expect(getByText('Live Photo Attached')).toBeTruthy();
    expect(getByText('Retake')).toBeTruthy();
    expect(getByText('Remove')).toBeTruthy();

    const removeBtn = getByText('Remove');
    fireEvent.press(removeBtn);
    expect(mockOnChange).toHaveBeenCalledWith(null);
  });
});
