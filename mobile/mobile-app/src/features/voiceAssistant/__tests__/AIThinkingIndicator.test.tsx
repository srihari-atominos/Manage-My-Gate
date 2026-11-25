import React from 'react';
import { render } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { AIThinkingIndicator } from '../components/AIThinkingIndicator';

describe('AIThinkingIndicator Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  it('renders indicator and processing status text when generating text', async () => {
    const { getByTestId, getByText, getByLabelText } = await render(
      <AIThinkingIndicator status="processing" isGeneratingText={true} />
    );

    expect(getByTestId('ai-thinking-indicator')).toBeTruthy();
    expect(getByLabelText(/Nahom AI is thinking/i)).toBeTruthy();
    expect(getByText('NAHOM is processing your request...')).toBeTruthy();
  });

  it('renders speech transcribing text when status is transcribing', async () => {
    const { getByTestId, getByText, getByLabelText } = await render(
      <AIThinkingIndicator status="transcribing" />
    );

    expect(getByTestId('ai-thinking-indicator')).toBeTruthy();
    expect(getByLabelText(/Transcribing speech/i)).toBeTruthy();
    expect(getByText('Transcribing speech...')).toBeTruthy();
  });

  it('renders thinking text when status is thinking', async () => {
    const { getByTestId, getByText, getByLabelText } = await render(
      <AIThinkingIndicator status="thinking" />
    );

    expect(getByTestId('ai-thinking-indicator')).toBeTruthy();
    expect(getByLabelText(/Nahom AI is thinking/i)).toBeTruthy();
    expect(getByText('NAHOM is thinking...')).toBeTruthy();
  });

  it('supports reduced motion mode gracefully without errors', async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);

    const { getByTestId, getByLabelText } = await render(
      <AIThinkingIndicator status="processing" testID="reduced-motion-indicator" />
    );

    expect(getByTestId('reduced-motion-indicator')).toBeTruthy();
    expect(getByLabelText(/Nahom AI is thinking/i)).toBeTruthy();
  });
});
