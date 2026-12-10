import React from 'react';
import { render, act } from '@testing-library/react-native';
import { useSelector } from 'react-redux';
import { useReducedMotion } from 'react-native-reanimated';
import { AnimatedSplash } from '../AnimatedSplash';

jest.mock('react-redux', () => ({
  useSelector: jest.fn(),
}));

describe('AnimatedSplash (Orb Awakening)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
    (useSelector as jest.Mock).mockImplementation((selector) =>
      selector({ auth: { isInitialized: false } })
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders deep navy background, official 3D logo layers, NAHOM wordmark, and tagline', async () => {
    const { getByTestId, getByText, getByLabelText } = await render(<AnimatedSplash />);

    const container = getByTestId('animated-splash');
    expect(container.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ backgroundColor: '#101D35' })])
    );

    const fullLogo = getByTestId('splash-logo-full');
    const orbLayer = getByTestId('splash-logo-orb');
    const nLayer = getByTestId('splash-logo-n');

    expect(fullLogo.props.resizeMode).toBe('contain');
    expect(orbLayer.props.resizeMode).toBe('contain');
    expect(nLayer.props.resizeMode).toBe('contain');
    expect(getByLabelText('NAHOM logo')).toBeTruthy();
    expect(getByTestId('splash-wordmark')).toBeTruthy();
    expect(getByTestId('splash-tagline')).toBeTruthy();
    expect(getByTestId('splash-white-screen')).toBeTruthy();
    expect(getByText(/CONNECTED/)).toBeTruthy();
    expect(getByText('COMMUNITY')).toBeTruthy();
  });

  it('stays visible until both auth initialization and minimum 2.15s duration complete', async () => {
    (useSelector as jest.Mock).mockImplementation((selector) =>
      selector({ auth: { isInitialized: true } })
    );

    const { queryByTestId } = await render(<AnimatedSplash />);

    // Before MIN_VISIBLE_MS (2150ms), splash remains mounted even when auth is ready.
    await act(async () => {
      jest.advanceTimersByTime(1800);
    });
    expect(queryByTestId('animated-splash')).toBeTruthy();

    // Once 2150ms elapses with auth initialized, exit runs and unmounts.
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(queryByTestId('animated-splash')).toBeNull();
  });

  it('waits for auth initialization after minimum time, then unmounts at 2.6s safety ceiling', async () => {
    (useSelector as jest.Mock).mockImplementation((selector) =>
      selector({ auth: { isInitialized: false } })
    );

    const { queryByTestId } = await render(<AnimatedSplash />);

    // Past 2150ms, still waits while auth.isInitialized is false.
    await act(async () => {
      jest.advanceTimersByTime(2250);
    });
    expect(queryByTestId('animated-splash')).toBeTruthy();

    // Remains blocked until 2600ms ceiling if auth still uninitialized.
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(queryByTestId('animated-splash')).toBeNull();
  });

  it('dissolves cleanly when auth flips initialized after minimum duration', async () => {
    let isInitialized = false;
    (useSelector as jest.Mock).mockImplementation((selector) =>
      selector({ auth: { isInitialized } })
    );

    const { queryByTestId, rerender } = await render(<AnimatedSplash />);

    await act(async () => {
      jest.advanceTimersByTime(2200);
    });
    expect(queryByTestId('animated-splash')).toBeTruthy();

    isInitialized = true;
    await rerender(<AnimatedSplash />);
    expect(queryByTestId('animated-splash')).toBeNull();
  });

  it('honors Reduce Motion and cross-fades out once ready', async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    (useSelector as jest.Mock).mockImplementation((selector) =>
      selector({ auth: { isInitialized: true } })
    );

    const { queryByTestId } = await render(<AnimatedSplash />);
    expect(queryByTestId('splash-logo-full')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(2200);
    });
    expect(queryByTestId('animated-splash')).toBeNull();
  });
});
