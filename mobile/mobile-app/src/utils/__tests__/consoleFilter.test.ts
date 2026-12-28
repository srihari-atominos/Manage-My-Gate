const mockIgnoreLogs = jest.fn();

jest.mock('@expo/log-box/LogBox', () => ({ __esModule: true, default: { ignoreLogs: mockIgnoreLogs } }), { virtual: true });

describe('consoleFilter on the web', () => {
  beforeEach(() => {
    jest.resetModules();
    mockIgnoreLogs.mockClear();
  });

  it('gives Expo log box the same ignore list, so the browser overlay stays quiet', () => {
    jest.doMock('react-native', () => ({ Platform: { OS: 'web' }, LogBox: { ignoreLogs: jest.fn() } }));
    jest.isolateModules(() => { require('../consoleFilter'); });
    expect(mockIgnoreLogs).toHaveBeenCalledTimes(1);
    expect(mockIgnoreLogs.mock.calls[0][0]).toContain('Unknown event handler property');
  });

  it('does nothing extra on phones', () => {
    jest.doMock('react-native', () => ({ Platform: { OS: 'android' }, LogBox: { ignoreLogs: jest.fn() } }));
    jest.isolateModules(() => { require('../consoleFilter'); });
    expect(mockIgnoreLogs).not.toHaveBeenCalled();
  });
});
