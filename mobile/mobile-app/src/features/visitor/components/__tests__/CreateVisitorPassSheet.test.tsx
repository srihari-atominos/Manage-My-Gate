import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { CreateVisitorPassSheet } from '../CreateVisitorPassSheet';

const setup = async (props = {}) => {
  const onSubmit = jest.fn().mockResolvedValue(undefined);
  const onClose = jest.fn();
  const utils = await render(
    <CreateVisitorPassSheet visible onClose={onClose} onSubmit={onSubmit} {...props} />
  );
  return { onSubmit, onClose, ...utils };
};

describe('CreateVisitorPassSheet', () => {
  it('shows the form with every pass type', async () => {
    const { getByText } = await setup();
    expect(getByText(/Visitor Full Name/)).toBeTruthy();
    ['Guest', 'Delivery', 'Cab / Taxi', 'Service'].forEach((l) => expect(getByText(l)).toBeTruthy());
    expect(getByText('Generate Pass')).toBeTruthy();
  });

  // Interaction tests last: a press in one test can leave the next render empty.
  it('does not submit an empty form and shows the name error', async () => {
    const { getByText, onSubmit, onClose } = await setup();
    await fireEvent.press(getByText('Generate Pass'));
    await waitFor(() => expect(getByText('Visitor Name is required')).toBeTruthy());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
