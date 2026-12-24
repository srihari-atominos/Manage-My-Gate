import * as React from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { EnterView, enter, unlessReducedMotion } from '../motion';

const reduced = useReducedMotion as unknown as jest.Mock;

describe('entrance animations and the OS Reduce Motion setting', () => {
  afterEach(() => reduced.mockReturnValue(false));

  it('attaches the animation when motion is allowed', () => {
    const animation = FadeIn;
    expect(unlessReducedMotion(animation)).toBe(animation);
  });

  it('attaches nothing when motion is reduced, so content is never left at its invisible first frame', async () => {
    reduced.mockReturnValue(true);
    expect(unlessReducedMotion(FadeIn)).toBeUndefined();
    (Object.keys(enter) as (keyof typeof enter)[]).forEach((name) => expect(enter[name](2)).toBeUndefined());

    await render(<EnterView testID="section"><Text>Quick actions</Text></EnterView>);
    expect(screen.getByTestId('section').props.entering).toBeUndefined();
    expect(screen.getByText('Quick actions')).toBeTruthy();
  });
});
