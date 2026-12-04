import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { PollPostCard } from '../components/PollPostCard';

describe('PollPostCard', () => {
  const basePoll = {
    _id: 'poll-1',
    question: 'Can we install CCTV camera ?',
    status: 'Active',
    choiceType: 'SINGLE_CHOICE',
    votingMode: 'ONE_PER_PERSON',
    totalVotes: 1,
    hasVoted: false,
    options: [
      { text: 'Yes', votesCount: 1 },
      { text: 'No', votesCount: 0 },
    ],
  };

  it('renders accurate percentages from backend votesCount', async () => {
    await render(<PollPostCard poll={basePoll} onPress={jest.fn()} />);

    expect(screen.getByText('Yes')).toBeTruthy();
    expect(screen.getByText('No')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
  });

  it('calls onVoteOption when tapping Yes/No on an active unvoted single-choice poll', async () => {
    const onPress = jest.fn();
    const onVoteOption = jest.fn();

    await render(<PollPostCard poll={basePoll} onPress={onPress} onVoteOption={onVoteOption} />);

    fireEvent.press(screen.getByLabelText('Vote for Yes'));
    expect(onVoteOption).toHaveBeenCalledWith(basePoll, 0);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('calls onVoteOption when changing vote on an already-voted active poll', async () => {
    const onPress = jest.fn();
    const onVoteOption = jest.fn();
    const votedPoll = { ...basePoll, hasVoted: true, votedOptionIndex: 0 };

    await render(<PollPostCard poll={votedPoll} onPress={onPress} onVoteOption={onVoteOption} />);

    fireEvent.press(screen.getByLabelText('Vote for No'));
    expect(onVoteOption).toHaveBeenCalledWith(votedPoll, 1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('does not navigate or vote when tapping options on a closed poll or when vote change is disabled', async () => {
    const onPress = jest.fn();
    const onVoteOption = jest.fn();
    const lockedPoll = { ...basePoll, hasVoted: true, votedOptionIndex: 0, allowVoteChange: false };

    await render(<PollPostCard poll={lockedPoll} onPress={onPress} onVoteOption={onVoteOption} />);

    fireEvent.press(screen.getByLabelText('Vote for No'));
    expect(onVoteOption).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();

    fireEvent.press(screen.getByLabelText('Cast vote or view results'));
    expect(onPress).toHaveBeenCalledWith(lockedPoll);
  });
});
