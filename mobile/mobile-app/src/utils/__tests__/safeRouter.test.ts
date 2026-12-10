describe('safeRouter guard', () => {
  it('is a drop-in useRouter export', () => {
    jest.isolateModules(() => {
      jest.doMock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
      const mod = require('../safeRouter');
      expect(typeof mod.useRouter).toBe('function');
    });
  });
});
