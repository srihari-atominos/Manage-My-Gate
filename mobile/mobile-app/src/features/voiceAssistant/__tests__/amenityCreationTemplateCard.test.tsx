import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { AIAmenityCreationTemplateCard, AIAmenityCreationTemplateData } from '../components/AIAmenityCreationTemplateCard';
import { amenityManagementService } from '@/src/features/amenities/services/amenityManagementService';

jest.mock('@/src/features/amenities/services/amenityManagementService', () => ({
  amenityManagementService: {
    createFacility: jest.fn(),
  },
  generateFacilityCode: jest.fn(() => 'FAC-POOL-01'),
}));

describe('AIAmenityCreationTemplateCard', () => {
  const mockSharedCapacityTemplate: AIAmenityCreationTemplateData = {
    archetype: 'SHARED_CAPACITY',
    archetypeLabel: 'Shared Capacity',
    name: 'Community Swimming Pool',
    category: 'Pool & Spa',
    location: 'Community Campus',
    capacity: 30,
    openTime: '06:00',
    closeTime: '21:00',
    slotDurationMinutes: 60,
    bufferTimeMinutes: 15,
    isPaid: false,
    ratePerHour: 0,
    route: '/(resident)/amenities/admin-master?openCreate=1&archetype=SHARED_CAPACITY',
    availableCategories: ['Pool & Spa', 'Gym & Fitness', 'Club Lounge', 'General'],
    capacityPresets: [15, 25, 30, 50],
    slotPresets: [30, 60, 90],
    bufferPresets: [0, 10, 15, 30],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders archetype header, pre-filled inputs, category chips, and capacity presets', async () => {
    const { getByText, getAllByText, getByDisplayValue } = await render(
      <AIAmenityCreationTemplateCard template={mockSharedCapacityTemplate} />
    );

    // Archetype header
    expect(getAllByText(/Shared Capacity/).length).toBeGreaterThanOrEqual(1);

    // Inputs with defaults
    expect(getByDisplayValue('Community Swimming Pool')).toBeTruthy();
    expect(getByDisplayValue('Community Campus')).toBeTruthy();
    expect(getByDisplayValue('06:00')).toBeTruthy();
    expect(getByDisplayValue('21:00')).toBeTruthy();

    // Presets
    expect(getByText('Pool & Spa')).toBeTruthy();
    expect(getByText('Gym & Fitness')).toBeTruthy();
    expect(getByText('30 members')).toBeTruthy();
    expect(getByText('Confirm & Create Amenity')).toBeTruthy();
  });

  it('allows user to modify facility name, category, and capacity before creating', async () => {
    const { getByTestId, getByText } = await render(
      <AIAmenityCreationTemplateCard template={mockSharedCapacityTemplate} />
    );

    // Modify name
    const nameInput = getByTestId('amenity-name-input');
    await act(async () => {
      fireEvent.changeText(nameInput, 'Rooftop Olympic Pool');
    });
    expect(nameInput.props.value).toBe('Rooftop Olympic Pool');

    // Switch category
    const gymChip = getByText('Gym & Fitness');
    await act(async () => {
      fireEvent.press(gymChip);
    });

    // Switch capacity preset
    const cap50 = getByText('50');
    await act(async () => {
      fireEvent.press(cap50);
    });
    expect(getByText('50 members')).toBeTruthy();
  });

  it('calls amenityManagementService.createFacility on Confirm & Create and displays success card', async () => {
    (amenityManagementService.createFacility as jest.Mock).mockResolvedValueOnce({
      success: true,
      data: {
        _id: 'facility_123',
        name: 'Community Swimming Pool',
        code: 'FAC-POOL-01',
        category: 'Pool & Spa',
        capacity: 30,
      },
    });

    const onCreatedSuccess = jest.fn();
    const onNavigate = jest.fn();

    const { getByTestId, getByText } = await render(
      <AIAmenityCreationTemplateCard
        template={mockSharedCapacityTemplate}
        onCreatedSuccess={onCreatedSuccess}
        onNavigate={onNavigate}
      />
    );

    const submitBtn = getByTestId('confirm-create-amenity-cta');
    await act(async () => {
      fireEvent.press(submitBtn);
    });

    expect(amenityManagementService.createFacility).toHaveBeenCalledTimes(1);
    expect(onCreatedSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Community Swimming Pool',
        code: 'FAC-POOL-01',
      })
    );

    // Success card appears
    expect(getByText('Facility Created Successfully!')).toBeTruthy();
    expect(getByText('FAC-POOL-01')).toBeTruthy();
    expect(getByText('View in Amenity Master')).toBeTruthy();

    // Tap View in Amenity Master calls onNavigate
    const viewBtn = getByText('View in Amenity Master');
    fireEvent.press(viewBtn);
    expect(onNavigate).toHaveBeenCalledWith('/(resident)/amenities/admin-master');
  });

  it('navigates to full wizard when Open Full 5-Step Wizard is clicked', async () => {
    const onNavigate = jest.fn();
    const { getByText } = await render(
      <AIAmenityCreationTemplateCard
        template={mockSharedCapacityTemplate}
        onNavigate={onNavigate}
      />
    );

    const wizardBtn = getByText('Open 5-Step Wizard');
    fireEvent.press(wizardBtn);
    expect(onNavigate).toHaveBeenCalledWith(
      '/(resident)/amenities/admin-master?openCreate=1&archetype=SHARED_CAPACITY'
    );
  });
});
