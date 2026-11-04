import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import {
  AIComplaintCreationTemplateCard,
  AIComplaintCreationTemplateData,
} from '../components/AIComplaintCreationTemplateCard';
import { VoiceAssistantChatBubble } from '../components/VoiceAssistantChatBubble';
import complaintService from '@/src/features/complaints/services/complaintService';

jest.mock('@/src/features/complaints/services/complaintService', () => ({
  create: jest.fn(),
  uploadAttachments: jest.fn(() => Promise.resolve({ data: ['https://cdn.example.com/photo1.jpg'] })),
}));

describe('AIComplaintCreationTemplateCard & Inline Change Details', () => {
  const mockTemplate: AIComplaintCreationTemplateData = {
    title: 'Water pipe leak in kitchen',
    category: 'Plumbing',
    priority: 'High',
    location: 'Villa 104',
    description: 'Leaking water pipe under the kitchen sink causing puddles',
    availableCategories: ['Plumbing', 'Electrical', 'Civil & Carpentry', 'HVAC & AC', 'Noise', 'Security'],
    availablePriorities: ['Low', 'Medium', 'High', 'Critical'],
    maxPhotos: 5,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders pre-filled fields, category chips, priority chips, and 5-photo upload section', async () => {
    const { getByDisplayValue, getByText, getByTestId } = await render(
      <AIComplaintCreationTemplateCard template={mockTemplate} />
    );

    // Inputs
    expect(getByDisplayValue('Water pipe leak in kitchen')).toBeTruthy();
    expect(getByDisplayValue('Villa 104')).toBeTruthy();
    expect(getByDisplayValue('Leaking water pipe under the kitchen sink causing puddles')).toBeTruthy();

    // Category and Priority Chips
    expect(getByText('Plumbing')).toBeTruthy();
    expect(getByText('Electrical')).toBeTruthy();
    expect(getByText('+ Custom')).toBeTruthy();
    expect(getByText('High')).toBeTruthy();

    // Photo count
    expect(getByText('0 / 5 photos')).toBeTruthy();
    expect(getByText('Confirm & Submit Ticket')).toBeTruthy();
  });

  it('allows user to select "+ Custom" category and enter a custom category name', async () => {
    const { getByText, getByTestId, queryByTestId } = await render(
      <AIComplaintCreationTemplateCard template={mockTemplate} />
    );

    // Custom input should not be visible initially
    expect(queryByTestId('complaint-custom-category-input')).toBeNull();

    // Tap + Custom
    const customChip = getByText('+ Custom');
    await act(async () => {
      fireEvent.press(customChip);
    });

    // Custom input appears
    const customInput = getByTestId('complaint-custom-category-input');
    expect(customInput).toBeTruthy();

    await act(async () => {
      fireEvent.changeText(customInput, 'Intercom System');
    });
    expect(customInput.props.value).toBe('Intercom System');
  });

  it('submits complaint with payload and displays celebration success card', async () => {
    (complaintService.create as jest.Mock).mockResolvedValueOnce({
      data: {
        _id: 'CMP-2026-004412',
        title: 'Water pipe leak in kitchen',
        category: 'Plumbing',
        priority: 'High',
        status: 'open',
      },
    });

    const onCreatedSuccess = jest.fn();
    const { getByTestId, getByText } = await render(
      <AIComplaintCreationTemplateCard template={mockTemplate} onCreatedSuccess={onCreatedSuccess} />
    );

    const submitBtn = getByTestId('confirm-submit-complaint-cta');
    await act(async () => {
      fireEvent.press(submitBtn);
    });

    expect(complaintService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Water pipe leak in kitchen',
        category: 'Plumbing',
        priority: 'High',
        description: 'Leaking water pipe under the kitchen sink causing puddles',
        location: { unit: 'Villa 104' },
      })
    );

    expect(getByText('Complaint Ticket Raised Successfully!')).toBeTruthy();
    expect(getByText('#CMP-2026-004412')).toBeTruthy();
    expect(onCreatedSuccess).toHaveBeenCalled();
  });

  it('VoiceAssistantChatBubble renders AIComplaintCreationTemplateCard when complaintTemplate is provided', async () => {
    const mockMessage: any = {
      id: 'msg-complaint-1',
      sender: 'assistant',
      text: 'You can modify the complaint details and attach up to 5 photos below:',
      timestamp: Date.now(),
      metadata: {
        complaintTemplate: mockTemplate,
      },
    };

    const { getByDisplayValue, getByText } = await render(
      <VoiceAssistantChatBubble message={mockMessage} />
    );

    expect(getByText('You can modify the complaint details and attach up to 5 photos below:')).toBeTruthy();
    expect(getByDisplayValue('Water pipe leak in kitchen')).toBeTruthy();
    expect(getByText('Confirm & Submit Ticket')).toBeTruthy();
  });

  it('VoiceAssistantChatBubble toggles inline template when user clicks Change Details on an action card', async () => {
    const mockMessageWithActionCard: any = {
      id: 'msg-action-1',
      sender: 'assistant',
      text: 'Proposal prepared. Please review and tap Confirm or Cancel.',
      timestamp: Date.now(),
      metadata: {
        actionCard: {
          actionId: 'act-complaint-99',
          confirmationToken: 'tok-99',
          type: 'confirmation',
          actionType: 'COMPLAINT_CREATE',
          title: 'Raise Maintenance Ticket',
          summary: 'Submit plumbing ticket for Villa 104',
          details: {
            Issue: 'Kitchen sink pipe dripping',
            Category: 'Plumbing',
            Priority: 'Medium',
            Location: 'Villa 104',
          },
          confirmLabel: 'Confirm',
          cancelLabel: 'Cancel',
        },
      },
    };

    const { getByText, getByDisplayValue } = await render(
      <VoiceAssistantChatBubble message={mockMessageWithActionCard} />
    );

    // Initial state: Proposal card is showing "Change Details"
    const changeDetailsBtn = getByText('Change Details');
    expect(changeDetailsBtn).toBeTruthy();

    // Tap Change Details
    await act(async () => {
      fireEvent.press(changeDetailsBtn);
    });

    // The inline complaint template is now revealed directly in the chat bubble!
    expect(getByDisplayValue('Kitchen sink pipe dripping')).toBeTruthy();
    expect(getByText('Confirm & Submit Ticket')).toBeTruthy();
  });
});
