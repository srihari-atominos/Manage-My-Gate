import React from 'react';
import { act, render } from '@testing-library/react-native';
import { AmenityPassScanner } from '../components/AmenityPassScanner';

let camera: any;
let sheet: any;
const mockScanner: any = {
  isResultModalOpen: false,
  checkingIn: false,
  scanResult: null,
  inspection: { visible: false },
  verifyScannedPass: jest.fn(),
  openResultSheet: jest.fn(),
  resetScanner: jest.fn(),
};
jest.mock('../hooks/useSecurityScanner', () => ({ useSecurityScanner: () => ({ ...mockScanner }) }));
jest.mock('@/components/hardware/QRScannerModal', () => ({ QRScannerModal: (props: any) => { camera = props; return null; } }));
jest.mock('@/components/hardware/ScanResultSheet', () => ({ ScanResultSheet: (props: any) => { sheet = props; return null; } }));
jest.mock('../components/ReturnInspectionSheet', () => ({ ReturnInspectionSheet: () => null }));

describe('AmenityPassScanner', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockScanner.isResultModalOpen = false;
  });
  afterEach(() => jest.useRealTimers());

  it('opens on the camera and leaves when the camera is closed', async () => {
    const onExit = jest.fn();
    await render(<AmenityPassScanner onExit={onExit} />);
    expect(camera.visible).toBe(true);
    await act(async () => camera.onClose());
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('shows the result of an accepted pass, then the camera again', async () => {
    const onExit = jest.fn();
    mockScanner.verifyScannedPass.mockResolvedValue({ ok: true });
    const view = await render(<AmenityPassScanner onExit={onExit} />);
    await act(async () => { await camera.onVerifyCode('123456'); });
    await act(async () => camera.onClose());
    await act(async () => { jest.advanceTimersByTime(500); });
    expect(mockScanner.openResultSheet).toHaveBeenCalledTimes(1);
    expect(onExit).not.toHaveBeenCalled();

    mockScanner.isResultModalOpen = true;
    await view.rerender(<AmenityPassScanner onExit={onExit} />);
    expect(sheet.visible).toBe(true);
    expect(camera.visible).toBe(false);
    mockScanner.isResultModalOpen = false;
    await view.rerender(<AmenityPassScanner onExit={onExit} />);
    await act(async () => { jest.advanceTimersByTime(500); });
    expect(camera.visible).toBe(true);
  });

  it('still shows the answer when the camera is closed during a check', async () => {
    const onExit = jest.fn();
    let answer: (v: any) => void = () => {};
    mockScanner.verifyScannedPass.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    await render(<AmenityPassScanner onExit={onExit} />);
    let check: any;
    await act(async () => { check = camera.onVerifyCode('123456'); });
    await act(async () => camera.onClose());
    expect(onExit).not.toHaveBeenCalled();
    await act(async () => { answer({ ok: false }); await check; });
    await act(async () => { jest.advanceTimersByTime(500); });
    expect(mockScanner.openResultSheet).toHaveBeenCalledTimes(1);
  });
});
