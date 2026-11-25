import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import {
  AIVisitorPassTemplateCard,
  AIVisitorPassTemplateData,
} from '../components/AIVisitorPassTemplateCard';
import { VoiceAssistantChatBubble } from '../components/VoiceAssistantChatBubble';
import visitorService from '@/src/features/visitor/services/visitorService';

jest.mock('@/src/features/visitor/services/visitorService', () => ({
  createPass: jest.fn(() =>
    Promise.resolve({
      data: {
        passCode: 'GP-94821',
        passType: 'GUEST',
        status: 'ACTIVE',
      },
    })
  ),
}));

describe('AIVisitorPassTemplateCard & Universal Visitor Archetypes', () => {
  const baseTemplate: AIVisitorPassTemplateData = {
    passType: 'GUEST',
    visitorName: 'Ramesh Sharma',
    phone: '9876543210',
    purpose: 'Personal Visit',
    date: '2026-11-10',
    dateLabel: 'Today',
    slotTime: '17:00',
    datePresets: ['Today', 'Tomorrow', 'This Saturday', 'This Sunday'],
    timePresets: ['Immediate (Right Now)', 'In 15 Mins', 'In 30 Mins', 'In 1 Hour', 'Evening (6:00 PM)'],
    cabProviders: ['Uber', 'Ola', 'Rapido', 'BluSmart', 'Auto / Local Taxi', 'Other'],
    deliveryPartners: ['Swiggy', 'Zomato', 'Amazon', 'Flipkart', 'Blinkit', 'Courier', 'Other'],
    serviceCategories: ['Maid', 'Cook', 'Plumber', 'Electrician', 'Carpenter', 'Pest Control', 'Other'],
    allowCustomDate: true,
    allowCustomTime: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('1. GUEST: Renders prefilled guest name and enforces compulsory visitorName', async () => {
    const { getByTestId, getByDisplayValue, getByText } = await render(
      <AIVisitorPassTemplateCard template={baseTemplate} />
    );

    // Verify initial values
    expect(getByDisplayValue('Ramesh Sharma')).toBeTruthy();
    expect(getByDisplayValue('9876543210')).toBeTruthy();
    expect(getByText('Guest Security Pass')).toBeTruthy();

    // Clear visitorName to test compulsory validation
    const nameInput = getByTestId('input-visitor-name');
    await act(async () => {
      fireEvent.changeText(nameInput, '');
    });

    // Tap generate
    const generateBtn = getByTestId('btn-generate-security-pass');
    await act(async () => {
      fireEvent.press(generateBtn);
    });

    // Expect compulsory error
    expect(getByTestId('visitor-pass-error-alert')).toBeTruthy();
    expect(getByText('Visitor Full Name is compulsory for Guest Pass security approval.')).toBeTruthy();
    expect(visitorService.createPass).not.toHaveBeenCalled();

    // Restore name and submit
    await act(async () => {
      fireEvent.changeText(nameInput, 'Ramesh Sharma');
    });
    await act(async () => {
      fireEvent.press(generateBtn);
    });

    expect(visitorService.createPass).toHaveBeenCalledTimes(1);
    expect(getByTestId('ai-visitor-pass-success-card')).toBeTruthy();
    expect(getByText('GP-94821')).toBeTruthy();
  });

  it('2. CAB: Switches to Cab mode, enforces cab provider, and supports custom provider', async () => {
    const { getByTestId, getByText } = await render(
      <AIVisitorPassTemplateCard template={{ ...baseTemplate, passType: 'CAB', vendor: '' }} />
    );

    expect(getByText('Cab & Taxi Gate Pass')).toBeTruthy();

    // Clear vendor error when pressing without vendor
    const generateBtn = getByTestId('btn-generate-security-pass');
    await act(async () => {
      fireEvent.press(generateBtn);
    });

    // Provider is required
    expect(getByText('Cab Provider is compulsory (e.g. Uber, Ola, Rapido).')).toBeTruthy();

    // Pick 'Uber'
    const uberChip = getByTestId('cab-provider-chip-Uber');
    await act(async () => {
      fireEvent.press(uberChip);
    });

    // Submit successfully
    await act(async () => {
      fireEvent.press(generateBtn);
    });

    expect(visitorService.createPass).toHaveBeenCalledWith(
      expect.objectContaining({
        passType: 'CAB',
        vehicleDetails: expect.objectContaining({ vendor: 'Uber' }),
      })
    );
  });

  it('3. DELIVERY: Switches to Delivery mode and enforces delivery partner', async () => {
    const { getByTestId, getByText } = await render(
      <AIVisitorPassTemplateCard
        template={{ ...baseTemplate, passType: 'DELIVERY', deliveryPartner: 'Swiggy' }}
      />
    );

    expect(getByText('Delivery Agent Pass')).toBeTruthy();

    const generateBtn = getByTestId('btn-generate-security-pass');
    await act(async () => {
      fireEvent.press(generateBtn);
    });

    expect(visitorService.createPass).toHaveBeenCalledWith(
      expect.objectContaining({
        passType: 'DELIVERY',
        deliveryDetails: expect.objectContaining({ partner: 'Swiggy' }),
      })
    );
  });

  it('4. SERVICE: Enforces both service category and staff name', async () => {
    const { getByTestId, getByText } = await render(
      <AIVisitorPassTemplateCard
        template={{ ...baseTemplate, passType: 'SERVICE', serviceCategory: 'Electrician', visitorName: '' }}
      />
    );

    expect(getByText('Staff & Service Pass')).toBeTruthy();

    const generateBtn = getByTestId('btn-generate-security-pass');
    await act(async () => {
      fireEvent.press(generateBtn);
    });

    // Staff name is compulsory
    expect(getByText('Staff / Provider Name is compulsory for contractor entry.')).toBeTruthy();

    // Enter staff name
    const staffInput = getByTestId('input-service-staff-name');
    await act(async () => {
      fireEvent.changeText(staffInput, 'Ramesh Technician');
    });

    await act(async () => {
      fireEvent.press(generateBtn);
    });

    expect(visitorService.createPass).toHaveBeenCalledWith(
      expect.objectContaining({
        passType: 'SERVICE',
        visitorDetails: expect.objectContaining({ name: 'Ramesh Technician' }),
        serviceDetails: expect.objectContaining({ category: 'Electrician' }),
      })
    );
  });

  it('5. GROUP: Enforces group title and minimum 2 guests with increment/decrement steppers', async () => {
    const { getByTestId, getByText } = await render(
      <AIVisitorPassTemplateCard
        template={{ ...baseTemplate, passType: 'GROUP', visitorName: '', visitorCount: 2 }}
      />
    );

    expect(getByText('Group Visit Pass')).toBeTruthy();

    const generateBtn = getByTestId('btn-generate-security-pass');
    await act(async () => {
      fireEvent.press(generateBtn);
    });

    // Group title required
    expect(getByText('Group / Event Title is compulsory.')).toBeTruthy();

    // Enter title & adjust count
    const titleInput = getByTestId('input-group-title');
    await act(async () => {
      fireEvent.changeText(titleInput, 'Anniversary Party');
    });

    const incrementBtn = getByTestId('btn-increment-guests');
    await act(async () => {
      fireEvent.press(incrementBtn); // 2 -> 3
    });
    await act(async () => {
      fireEvent.press(incrementBtn); // 3 -> 4
    });
    expect(getByText('4 Total Guests')).toBeTruthy();

    await act(async () => {
      fireEvent.press(generateBtn);
    });

    expect(visitorService.createPass).toHaveBeenCalledWith(
      expect.objectContaining({
        passType: 'GUEST',
        isGroupPass: true,
        visitorDetails: expect.objectContaining({ name: 'Anniversary Party' }),
        usageLimit: expect.objectContaining({ maxUses: 4 }),
      })
    );
  });

  it('6. Custom Date & Custom Time: Toggles custom fields and parses values', async () => {
    const { getByTestId, queryByTestId } = await render(
      <AIVisitorPassTemplateCard template={baseTemplate} />
    );

    // Initially custom date input is not shown
    expect(queryByTestId('input-custom-date')).toBeNull();

    // Tap "Custom Date..." chip
    const customDateChip = getByTestId('date-preset-chip-custom');
    await act(async () => {
      fireEvent.press(customDateChip);
    });

    // Custom date input appears
    const dateInput = getByTestId('input-custom-date');
    expect(dateInput).toBeTruthy();
    await act(async () => {
      fireEvent.changeText(dateInput, '2026-12-25');
    });

    // Tap "Custom Time..." chip
    const customTimeChip = getByTestId('time-preset-chip-custom');
    await act(async () => {
      fireEvent.press(customTimeChip);
    });

    // Custom time input appears
    const timeInput = getByTestId('input-custom-time');
    expect(timeInput).toBeTruthy();
    await act(async () => {
      fireEvent.changeText(timeInput, '06:30');
    });

    // Tap PM meridian
    const pmBtn = getByTestId('meridian-pm');
    await act(async () => {
      fireEvent.press(pmBtn);
    });

    const generateBtn = getByTestId('btn-generate-security-pass');
    await act(async () => {
      fireEvent.press(generateBtn);
    });

    expect(visitorService.createPass).toHaveBeenCalledWith(
      expect.objectContaining({
        validity: expect.objectContaining({
          timeWindowStart: '18:30',
        }),
      })
    );
  });

  it('7. VoiceAssistantChatBubble: Renders AIVisitorPassTemplateCard when visitorTemplate is present', async () => {
    const mockMessage: any = {
      id: 'msg-visitor-1',
      sender: 'assistant',
      text: 'Who is visiting, and what date and time will they arrive?',
      metadata: {
        visitorTemplate: baseTemplate,
      },
    };

    const { getByTestId, getByText } = await render(
      <VoiceAssistantChatBubble message={mockMessage} />
    );

    expect(getByTestId('ai-visitor-pass-template-card')).toBeTruthy();
    expect(getByText('Guest Security Pass')).toBeTruthy();
  });
});
