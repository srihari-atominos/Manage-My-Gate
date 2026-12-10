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

  // Timers chain through state updates (entrance -> jump -> exit), so step in small acts.
  const advance = async (ms: number) => {
    for (let t = 0; t < ms; t += 50) {
      await act(async () => {
        jest.advanceTimersByTime(50);
      });
    }
  };

  it('plays the entrance, then the jump + splash once auth is ready, then unmounts', async () => {
    (useSelector as jest.Mock).mockImplementation((selector) =>
      selector({ auth: { isInitialized: true } })
    );

    const { queryByTestId } = await render(<AnimatedSplash />);

    // Entrance (380ms) + jump/splash (760ms) are still running at 1s.
    await advance(1000);
    expect(queryByTestId('animated-splash')).toBeTruthy();

    // Jump finished and auth ready: exit runs and unmounts.
    await advance(700);
    expect(queryByTestId('animated-splash')).toBeNull();
  });

  it('holds while auth is not ready, then exits at the 1.7s safety ceiling', async () => {
    (useSelector as jest.Mock).mockImplementation((selector) =>
      selector({ auth: { isInitialized: false } })
    );

    const { queryByTestId } = await render(<AnimatedSplash />);

    // Auth not ready: the splash holds until the ceiling.
    await advance(1650);
    expect(queryByTestId('animated-splash')).toBeTruthy();

    // Ceiling reached: the splash exits.
    await advance(1300);
    expect(queryByTestId('animated-splash')).toBeNull();
  });

  it('holds the white screen after the jump until auth becomes ready, then dissolves', async () => {
    let isInitialized = false;
    (useSelector as jest.Mock).mockImplementation((selector) =>
      selector({ auth: { isInitialized } })
    );

    const { queryByTestId, rerender } = await render(<AnimatedSplash />);

    await advance(1200);
    expect(queryByTestId('animated-splash')).toBeTruthy();

    isInitialized = true;
    await rerender(<AnimatedSplash />);
    await advance(300);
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
