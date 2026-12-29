import visitorService from '../services/visitorService';
import { sendQueuedWalkIn, WALKIN_MAX_AGE_MS } from '../offline/walkInQueue';

jest.mock('../services/visitorService', () => ({
  __esModule: true,
  default: { initiateWalkIn: jest.fn(), getWalkInBoard: jest.fn(), uploadWalkInCard: jest.fn() },
}));

const service = visitorService as unknown as { initiateWalkIn: jest.Mock; getWalkInBoard: jest.Mock; uploadWalkInCard: jest.Mock };
const request = { snapshot: { visitorName: 'Ravi', phone: '9876543210' }, destinations: [{ villaId: 'v1' }] };
const action = (over: Record<string, any> = {}): any => ({
  id: 'a1',
  kind: 'gate:walkin',
  payload: request,
  userId: 'u1',
  orgId: 'o1',
  attempts: 0,
  createdAt: Date.now(),
  ...over,
});

describe('saved walk-in requests', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    service.initiateWalkIn.mockResolvedValue({ success: true });
    service.getWalkInBoard.mockResolvedValue({ success: true, data: [] });
  });

  it('sends the request without the internal flag', async () => {
    expect(await sendQueuedWalkIn(action({ payload: { ...request, maybeSent: true } }))).toBe('sent');
    expect(service.initiateWalkIn).toHaveBeenCalledWith(request);
  });

  it('does not ask the flat twice when an earlier try got through', async () => {
    service.getWalkInBoard.mockResolvedValue({
      success: true,
      data: [{ villaId: { _id: 'v1' }, snapshot: { phone: '+91 98765 43210' } }],
    });
    expect(await sendQueuedWalkIn(action({ attempts: 1 }))).toBe('sent');
    expect(service.initiateWalkIn).not.toHaveBeenCalled();
  });

  it('uploads card photos first, and still sends when they are gone', async () => {
    const payload = { ...request, walkIn: { passType: 'SERVICE' }, cards: { front: { uri: 'f' }, back: { uri: 'b' } } };
    service.uploadWalkInCard.mockImplementation(async ({ uri }) => `id-${uri}`);
    expect(await sendQueuedWalkIn(action({ payload }))).toBe('sent');
    expect(service.initiateWalkIn).toHaveBeenLastCalledWith({
      ...request,
      walkIn: { passType: 'SERVICE', aadhaarFrontId: 'id-f', aadhaarBackId: 'id-b' },
    });
    service.uploadWalkInCard.mockRejectedValue(new Error('no such file'));
    expect(await sendQueuedWalkIn(action({ payload }))).toBe('sent');
    expect(service.initiateWalkIn).toHaveBeenLastCalledWith({ ...request, walkIn: { passType: 'SERVICE' } });
  });

  it('uploads only the side of the card that was taken', async () => {
    service.uploadWalkInCard.mockReset().mockResolvedValue('id-b');
    const payload = { ...request, walkIn: { passType: 'SERVICE' }, cards: { front: null, back: { uri: 'b' } } };
    expect(await sendQueuedWalkIn(action({ payload }))).toBe('sent');
    expect(service.uploadWalkInCard).toHaveBeenCalledTimes(1);
    expect(service.initiateWalkIn).toHaveBeenLastCalledWith({ ...request, walkIn: { passType: 'SERVICE', aadhaarBackId: 'id-b' } });
  });

  it('tells two deliveries without a number apart by name', async () => {
    const payload = { ...request, snapshot: { visitorName: 'Zepto delivery' } };
    service.getWalkInBoard.mockResolvedValue({
      success: true,
      data: [{ villaId: { _id: 'v1' }, snapshot: { visitorName: 'Blinkit delivery' } }],
    });
    expect(await sendQueuedWalkIn(action({ attempts: 1, payload }))).toBe('sent');
    expect(service.initiateWalkIn).toHaveBeenCalledTimes(1);
  });

  it('drops a request once the visitor will have gone', async () => {
    expect(await sendQueuedWalkIn(action({ createdAt: Date.now() - WALKIN_MAX_AGE_MS - 1 }))).toBe('drop');
    expect(service.initiateWalkIn).not.toHaveBeenCalled();
  });

  it('retries when there is no connection and drops a refusal', async () => {
    service.initiateWalkIn.mockRejectedValueOnce(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }));
    expect(await sendQueuedWalkIn(action())).toBe('retry');
    service.initiateWalkIn.mockRejectedValueOnce({ response: { status: 403 } });
    expect(await sendQueuedWalkIn(action())).toBe('drop');
  });
});
