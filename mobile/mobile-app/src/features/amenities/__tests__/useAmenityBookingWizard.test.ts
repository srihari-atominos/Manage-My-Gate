import { renderHook } from '@testing-library/react-native';
import { useAmenityBookingWizard } from '../hooks/useAmenityBookingWizard';
import { AmenityFacility } from '../types/amenityDomain.types';

let mockState: any = {
  amenityBookings: {
    activeHold: null,
    v2CurrentReservation: null,
    v2AccessPasses: [],
    v2Holding: false,
    v2Confirming: false,
    v2Error: null,
  },
  wallet: {
    balance: 500,
    isLoading: false,
  },
};

const mockDispatch = jest.fn((action: any) => action);

jest.mock('react-redux', () => ({
  useDispatch: () => mockDispatch,
  useSelector: (selector: any) => selector(mockState),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
}));

jest.mock('../services/amenityManagementService', () => ({
  __esModule: true,
  default: {
    getResources: jest.fn().mockResolvedValue({ data: [] }),
    getDailySlots: jest.fn().mockResolvedValue({ data: { slots: [] } }),
    createReservationPaymentOrder: jest.fn(),
    verifyReservationPayment: jest.fn(),
  },
  generateUUID: () => 'mock-uuid-123',
}));

jest.mock('../../payment/services/paymentService', () => ({
  __esModule: true,
  default: {
    getGatewayStatus: jest.fn().mockResolvedValue({ isConfigured: true }),
  },
}));

const mockFacility: AmenityFacility = {
  _id: 'fac-101',
  orgId: 'org-1',
  name: 'Badminton Court 1',
  description: 'Indoor court',
  archetype: 'EXCLUSIVE_HOURLY',
  status: 'ACTIVE',
  maxCapacity: 4,
  maxHeadcountPerReservation: 4,
  slotDurationMinutes: 60,
  setupBufferMinutes: 0,
  teardownBufferMinutes: 0,
  pricingConfig: {
    type: 'PAID',
    baseRate: 200,
    currency: 'INR',
  },
  bookingRules: {
    minNoticeHours: 1,
    maxAdvanceBookingDays: 7,
    cancelNoticeHours: 2,
    requiresApproval: false,
    maxActiveReservationsPerResident: 2,
  },
  operatingHours: [],
  images: [],
};

describe('useAmenityBookingWizard Temporal Dead Zone & Initialization Safety', () => {
  it('initializes without throwing ReferenceError: Cannot access handleCreateHold before initialization', async () => {
    const { result } = await renderHook(() => useAmenityBookingWizard(mockFacility));
    expect(result.current).toBeDefined();
  });

  it('initializes safely when deep-linked with payOnline: true and initialStep: payment', async () => {
    const { result } = await renderHook(() =>
      useAmenityBookingWizard(mockFacility, {
        payOnline: true,
        initialStep: 'payment',
        initialSlot: '10:00 - 11:00',
      })
    );

    expect(result.current.paymentMethod).toBe('RAZORPAY');
    expect(typeof result.current.handleCreateHold).toBe('function');
    expect(typeof result.current.handleNext).toBe('function');
  });

  it('defaults to WALLET when payOnline is false or omitted', async () => {
    const { result } = await renderHook(() => useAmenityBookingWizard(mockFacility));
    expect(result.current.paymentMethod).toBe('WALLET');
  });
});
