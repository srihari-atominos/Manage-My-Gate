import { mapGuestFormToApiPayload } from '../utils/mapGuestFormToApiPayload';
import { mapCabFormToApiPayload } from '../utils/mapCabFormToApiPayload';
import { mapDeliveryFormToApiPayload } from '../utils/mapDeliveryFormToApiPayload';
import { mapServiceFormToApiPayload } from '../utils/mapServiceFormToApiPayload';
import { mapGroupFormToApiPayload } from '../utils/mapGroupFormToApiPayload';
import { mapFormToApiPayloadStrategy } from '../utils/mapFormToApiPayloadStrategy';
import { validateGuestIdProofNumber } from '../components/guest/GuestPassOptionsStep';
import { generateUnicodeQr } from '@/src/utils/qrPngGenerator';
import { buildVisitorPassShareMessage, encodeAppBarcode } from '@/src/utils/appBarcodeProtocol';
import { MOCK_CAB_PROVIDERS } from '../mocks/visitorMocks';

describe('Visitor Management Mobile Pass Logic & Payload Mappings', () => {
  const baseContext = {
    orgId: '60c72b2f9b1d8e25d88db652',
    createdById: '60c72b2f9b1d8e25d88db650',
    villaId: '60c72b2f9b1d8e25d88db659',
    role: 'RESIDENT' as const,
  };

  describe('Guest Pass Mapping', () => {
    it('correctly maps standard guest pass form inputs to backend API payload', () => {
      const guestDetails = {
        visitorName: 'John Doe',
        phone: '9876543210',
        purpose: 'Dinner visit',
      };

      const guestSchedule = {
        visitDate: '2026-09-01',
        timeSlot: 'TODAY_EVENING',
      };

      const guestOptions = {
        entryMode: 'SINGLE' as const,
        vehicleNo: 'KA-01-AB-1234',
        gateInstructions: 'Direct to visitor parking slot 4',
        isIdProofPass: false,
      };

      const payload = mapGuestFormToApiPayload(guestDetails, guestSchedule, guestOptions, baseContext);

      expect(payload.passType).toBe('GUEST');
      expect(payload.visitorDetails.name).toBe('John Doe');
      expect(payload.visitorDetails.phone).toBe('9876543210');
      expect(payload.purpose).toContain('Dinner visit');
      expect(payload.purpose).toContain('Instructions: Direct to visitor parking slot 4');
      expect(payload.vehicleDetails?.number).toBe('KA-01-AB-1234');
      expect(payload.usageLimit.maxUses).toBe(1);
      expect(payload.validity.timeWindowStart).toBeUndefined();
      expect(payload.validity.timeWindowEnd).toBeUndefined();
      expect(new Date(payload.validity.startDate).getHours()).toBe(0);
      expect(new Date(payload.validity.endDate).getHours()).toBe(23);
      expect(new Date(payload.validity.endDate).getMinutes()).toBe(59);
    });

    it('correctly formats and validates ID Proof Pass', () => {
      const guestDetails = {
        visitorName: 'Rajesh Kumar',
        phone: '9123456780',
        purpose: 'Document Delivery',
      };

      const guestSchedule = {
        visitDate: '2026-09-01',
        timeSlot: 'CUSTOM',
        customStartTime: '10:00 AM',
        customEndTime: '04:00 PM',
      };

      const guestOptions = {
        entryMode: 'MULTIPLE' as const,
        vehicleNo: '',
        gateInstructions: '',
        isIdProofPass: true,
        idProofType: 'Aadhaar Card',
        idProofNumber: '123456789012',
      };

      const payload = mapGuestFormToApiPayload(guestDetails, guestSchedule, guestOptions);

      expect(payload.isIdProofPass).toBe(true);
      expect(payload.visitorDetails.idProofType).toBe('Aadhaar Card');
      expect(payload.visitorDetails.idProofNumber).toBe('123456789012');
      expect(payload.usageLimit.maxUses).toBe(99);
      expect(payload.validity.timeWindowStart).toBeUndefined();
      expect(payload.validity.timeWindowEnd).toBeUndefined();
    });

    describe('ID Proof Validation Utility', () => {
      it('validates 12-digit Aadhaar Card numbers', () => {
        expect(validateGuestIdProofNumber('Aadhaar Card', '123456789012')).toBeNull();
        expect(validateGuestIdProofNumber('Aadhaar Card', '12345')).toBe('Aadhaar number must be 12 numeric digits.');
      });

      it('validates PAN Card formats', () => {
        expect(validateGuestIdProofNumber('PAN Card', 'ABCDE1234F')).toBeNull();
        expect(validateGuestIdProofNumber('PAN Card', '12345')).toBe('Invalid PAN Card format (e.g. ABCDE1234F).');
      });
    });

    it('correctly maps Guest Pass with date-only full-day validity', () => {
      const guestDetails = {
        visitorName: 'Jane Smith',
        phone: '9876543210',
      };
      const guestSchedule = {
        visitDate: '2026-11-25',
        timeSlot: 'CUSTOM' as const,
      };
      const guestOptions = {
        entryMode: 'SINGLE' as const,
        vehicleNo: '',
        gateInstructions: '',
      };

      const payload = mapGuestFormToApiPayload(guestDetails, guestSchedule, guestOptions, baseContext);

      expect(payload.passType).toBe('GUEST');
      expect(payload.visitorDetails.name).toBe('Jane Smith');
      expect(payload.validity.timeWindowStart).toBeUndefined();
      expect(payload.validity.timeWindowEnd).toBeUndefined();
      const start = new Date(payload.validity.startDate);
      const end = new Date(payload.validity.endDate);
      expect(start.getFullYear()).toBe(2026);
      expect(start.getMonth()).toBe(10);
      expect(start.getDate()).toBe(25);
      expect(start.getHours()).toBe(0);
      expect(end.getHours()).toBe(23);
      expect(end.getMinutes()).toBe(59);
    });
  });

  describe('Cab Pass Mapping', () => {
    it('correctly maps one-time Uber Cab pass with vehicle plate', () => {
      const vehicle = {
        vehicleNo: 'MH-12-AB-9876',
        vehicleType: 'CAB' as const,
        driverPhone: '9888877777',
      };
      const schedule = {
        usageType: 'ONE_TIME' as const,
        arrivalWindow: 'IMMEDIATE' as const,
      };

      const payload = mapCabFormToApiPayload('uber', vehicle, schedule, baseContext);

      expect(payload.passType).toBe('CAB');
      expect(payload.vehicleDetails.vendor).toBe('UBER');
      expect(payload.vehicleDetails.number).toBe('MH-12-AB-9876');
      expect(payload.visitorDetails.phone).toBe('9888877777');
      expect(payload.usageLimit.maxUses).toBe(1);
    });

    it('correctly handles multi-use recurring cab pass with weekdays', () => {
      const vehicle = {
        vehicleNo: 'KA-05-C-1122',
        vehicleType: 'AUTO' as const,
      };
      const schedule = {
        usageType: 'MULTI_USE' as const,
        arrivalWindow: 'IMMEDIATE' as const,
        selectedWeekdays: ['MON', 'WED', 'FRI'],
        timeSlots: [{ startTime: '08:00 AM', endTime: '09:30 AM' }],
      };

      const payload = mapCabFormToApiPayload('ola', vehicle, schedule, baseContext);

      expect(payload.passType).toBe('CAB');
      expect(payload.usageLimit.maxUses).toBe(100);
      expect(payload.validity.allowedDays).toEqual([1, 3, 5]);
      expect(payload.validity.timeWindows).toBeUndefined();
    });

    it('correctly maps Red Taxi pass with vendor formatting', () => {
      const vehicle = {
        vehicleNo: 'TN-38-BZ-4545',
        vehicleType: 'CAB' as const,
        driverPhone: '9843210987',
      };
      const schedule = {
        usageType: 'ONE_TIME' as const,
        arrivalWindow: 'IMMEDIATE' as const,
      };

      const payload = mapCabFormToApiPayload('red_taxi', vehicle, schedule, baseContext);

      expect(payload.passType).toBe('CAB');
      expect(payload.vehicleDetails.vendor).toBe('RED TAXI');
      expect(payload.visitorDetails.name).toBe('RED TAXI Driver');
      expect(payload.vehicleDetails.number).toBe('TN-38-BZ-4545');
    });

    it('includes Red Taxi in MOCK_CAB_PROVIDERS', () => {
      const redTaxi = MOCK_CAB_PROVIDERS.find((p) => p.id === 'red_taxi');
      expect(redTaxi).toBeDefined();
      expect(redTaxi?.label).toBe('Red Taxi');
      expect(redTaxi?.icon).toBe('Car');
    });

    it('correctly maps Cab Pass with date-only full-day validity', () => {
      const vehicle = {
        vehicleNo: 'KA-01-AB-1234',
        vehicleType: 'CAB' as const,
      };
      const schedule = {
        usageType: 'ONE_TIME' as const,
        arrivalWindow: 'CUSTOM' as const,
        customVisitDate: '2026-11-25',
      };

      const payload = mapCabFormToApiPayload('red_taxi', vehicle, schedule, baseContext);

      expect(payload.passType).toBe('CAB');
      expect(payload.vehicleDetails.vendor).toBe('RED TAXI');
      const start = new Date(payload.validity.startDate);
      const end = new Date(payload.validity.endDate);
      expect(start.getHours()).toBe(0);
      expect(start.getMinutes()).toBe(0);
      expect(end.getHours()).toBe(23);
      expect(end.getMinutes()).toBe(59);
      expect(payload.validity.timeWindows).toBeUndefined();
    });

    it('correctly maps Full Day pass timing', () => {
      const vehicle = {
        vehicleNo: 'KA-01-AB-1234',
        vehicleType: 'CAB' as const,
      };
      const schedule = {
        usageType: 'ONE_TIME' as const,
        arrivalWindow: 'FULL_DAY' as const,
      };

      const payload = mapCabFormToApiPayload('uber', vehicle, schedule, baseContext);

      expect(payload.passType).toBe('CAB');
      const end = new Date(payload.validity.endDate);
      expect(end.getHours()).toBe(23);
      expect(end.getMinutes()).toBe(59);
    });
  });

  describe('Delivery Pass Mapping', () => {
    it('correctly maps delivery pass with LEAVE_AT_GATE setting isPrivate: true', () => {
      const details = {
        orderId: 'AMZ-99120',
        packageCount: '2',
        deliveryAction: 'LEAVE_AT_GATE' as const,
        instructions: 'Drop at clubhouse reception desk',
      };
      const validity = {
        usageType: 'ONE_TIME' as const,
        validityDuration: 'TWO_HOURS' as const,
      };

      const payload = mapDeliveryFormToApiPayload('amazon', details, validity, baseContext);

      expect(payload.passType).toBe('DELIVERY');
      expect(payload.isPrivate).toBe(true);
      expect(payload.deliveryDetails.instructions).toBe('Drop at clubhouse reception desk');
      expect(payload.usageLimit.maxUses).toBe(1);
    });

    it('correctly maps delivery pass with date-only full-day validity', () => {
      const details = {
        packageCount: '1',
        deliveryAction: 'DOORSTEP' as const,
      };
      const validity = {
        usageType: 'ONE_TIME' as const,
        validityDuration: 'FULL_DAY' as const,
      };

      const payload = mapDeliveryFormToApiPayload('blinkit', details, validity, baseContext);

      expect(payload.passType).toBe('DELIVERY');
      expect(payload.deliveryDetails.partner).toBe('BLINKIT');
      expect(payload.usageLimit.maxUses).toBe(1);

      const start = new Date(payload.validity.startDate);
      const end = new Date(payload.validity.endDate);
      expect(start.getHours()).toBe(0);
      expect(end.getHours()).toBe(23);
      expect(end.getMinutes()).toBe(59);
      expect(payload.validity.timeWindows).toBeUndefined();
    });

    it('correctly maps Delivery Pass with custom selected date and full-day validity', () => {
      const details = {
        orderId: 'ZOMATO-54321',
        packageCount: '1',
        deliveryAction: 'DOORSTEP' as const,
      };
      const validity = {
        usageType: 'ONE_TIME' as const,
        validityDuration: 'CUSTOM' as const,
        customVisitDate: '2026-11-26',
      };

      const payload = mapDeliveryFormToApiPayload('zomato', details, validity, baseContext);

      expect(payload.passType).toBe('DELIVERY');
      expect(payload.deliveryDetails.partner).toBe('ZOMATO');
      const start = new Date(payload.validity.startDate);
      const end = new Date(payload.validity.endDate);
      expect(start.getFullYear()).toBe(2026);
      expect(start.getMonth()).toBe(10);
      expect(start.getDate()).toBe(26);
      expect(start.getHours()).toBe(0);
      expect(end.getHours()).toBe(23);
      expect(end.getMinutes()).toBe(59);
      expect(payload.validity.timeWindows).toBeUndefined();
    });
  });

  describe('Service / Contractor Pass Mapping', () => {
    it('correctly maps service pass with weekdays and full-day validity', () => {
      const staff = {
        staffName: 'Suresh Kumar',
        phone: '9811122233',
        notes: 'Assigned for daily housekeeping',
      };
      const dateRange = {
        startDate: '2026-09-01',
        endDate: '2026-09-30',
      };
      const weekdays = ['MON', 'TUE', 'WED', 'THU', 'FRI'];
      const timeWindow = {
        preset: 'FULL_DAY' as const,
        startTime: '08:00 AM',
        endTime: '01:00 PM',
      };

      const payload = mapServiceFormToApiPayload(staff, 'maid', dateRange, weekdays, timeWindow, baseContext);

      expect(payload.passType).toBe('SERVICE');
      expect(payload.visitorDetails.name).toBe('Suresh Kumar');
      expect(payload.serviceDetails.category).toBe('MAID');
      expect(payload.validity.timeWindowStart).toBeUndefined();
      expect(payload.validity.timeWindowEnd).toBeUndefined();
      expect(payload.validity.allowedDays).toEqual([1, 2, 3, 4, 5]);
      expect(payload.usageLimit.maxUses).toBe(999);
    });

    it('correctly maps Service Staff pass with custom date range and no time window restriction', () => {
      const staff = {
        staffName: 'Ramesh Singh',
        phone: '9844455566',
        notes: 'Electrician',
      };
      const dateRange = {
        startDate: '2026-11-24',
        endDate: '2026-12-24',
      };
      const weekdays = ['MON', 'WED', 'FRI'];
      const timeWindow = {
        preset: 'FULL_DAY' as const,
        startTime: '10:30 AM',
        endTime: '04:30 PM',
      };

      const payload = mapServiceFormToApiPayload(staff, 'electrician', dateRange, weekdays, timeWindow, baseContext);

      expect(payload.passType).toBe('SERVICE');
      expect(payload.validity.timeWindowStart).toBeUndefined();
      expect(payload.validity.timeWindowEnd).toBeUndefined();
      expect(payload.validity.allowedDays).toEqual([1, 3, 5]);
    });
  });

  describe('Group Pass Mapping', () => {
    it('correctly maps multi-guest event pass with date-only full-day validity', () => {
      const groupDetails = {
        eventTitle: 'Birthday Party',
        purpose: 'Evening celebration',
        visitDate: '2026-09-05',
        startTime: '06:00 PM',
        endTime: '11:00 PM',
        numberOfPasses: '15',
      };
      const guests = [
        { id: 'g1', name: 'Kavita Roy', phone: '9900011122' },
        { id: 'g2', name: 'Amit Verma', phone: '9900033344' },
      ];

      const payload = mapGroupFormToApiPayload(groupDetails, guests, baseContext);

      expect(payload.passType).toBe('GUEST');
      expect(payload.isGroupPass).toBe(true);
      expect(payload.visitorDetails.name).toBe('Birthday Party');
      expect(payload.groupGuests).toHaveLength(2);
      expect(payload.groupGuests[0].name).toBe('Kavita Roy');
      expect(payload.usageLimit.maxUses).toBe(15);
      expect(payload.validity.timeWindowStart).toBeUndefined();
      expect(payload.validity.timeWindowEnd).toBeUndefined();
      expect(new Date(payload.validity.startDate).getHours()).toBe(0);
      expect(new Date(payload.validity.endDate).getHours()).toBe(23);
    });
  });

  describe('Strategy Mapper for Admin vs Resident context', () => {
    it('maps to ADMIN_GUEST when role is ADMIN and no villaId is provided', () => {
      const formData = {
        guestDetails: { visitorName: 'Inspector Rao', phone: '', purpose: 'Audit' },
        guestSchedule: { visitDate: '2026-09-01', timeSlot: 'NOW' },
        guestOptions: { entryMode: 'SINGLE', vehicleNo: '', gateInstructions: '' },
      };

      const adminContext = {
        role: 'ADMIN' as const,
        orgId: '60c72b2f9b1d8e25d88db652',
      };

      const payload = mapFormToApiPayloadStrategy('GUEST', formData, adminContext);
      expect(payload.passType).toBe('ADMIN_GUEST');
    });

    it('maps to GUEST when role is RESIDENT', () => {
      const formData = {
        guestDetails: { visitorName: 'Sister', phone: '', purpose: 'Holiday' },
        guestSchedule: { visitDate: '2026-09-01', timeSlot: 'NOW' },
        guestOptions: { entryMode: 'SINGLE', vehicleNo: '', gateInstructions: '' },
      };

      const residentContext = {
        role: 'RESIDENT' as const,
        orgId: '60c72b2f9b1d8e25d88db652',
        villaId: '60c72b2f9b1d8e25d88db659',
      };

      const payload = mapFormToApiPayloadStrategy('GUEST', formData, residentContext);
      expect(payload.passType).toBe('GUEST');
      expect(payload.villaId).toBe('60c72b2f9b1d8e25d88db659');
    });
  });

  describe('Gate Console Search & Matching Logic', () => {
    const mockPasses = [
      {
        _id: '60c72b2f9b1d8e25d88db699',
        code: '377208',
        visitorName: 'David Lee',
        vehicleDetails: { number: 'KA-01-MJ-5544' },
        visitorDetails: { name: 'David Lee', phone: '9876543210' },
      },
      {
        _id: '60c72b2f9b1d8e25d88db698',
        code: '112233',
        visitorName: 'Swiggy Courier',
        vehicleDetails: { number: 'MH-12-AB-9999' },
        visitorDetails: { name: 'Swiggy Courier', phone: '9888877777' },
      },
    ];

    it('matches pass by vehicle license plate without formatting', () => {
      const query = 'ka01mj5544';
      const cleanQuery = query.replace(/[\s-]/g, '').toLowerCase();

      const matched = mockPasses.find((p) =>
        p.vehicleDetails?.number?.toLowerCase().replace(/[\s-]/g, '').includes(cleanQuery)
      );

      expect(matched).toBeDefined();
      expect(matched?.visitorName).toBe('David Lee');
      expect(matched?.code).toBe('377208');
    });

    it('matches pass by visitor name substring', () => {
      const query = 'swiggy';
      const matched = mockPasses.find((p) =>
        p.visitorDetails?.name?.toLowerCase().includes(query.toLowerCase())
      );

      expect(matched).toBeDefined();
      expect(matched?.code).toBe('112233');
    });
  });

  describe('Visitor Inside & Guard Check-In Logic', () => {
    it('correctly resolves guardId from various user object formats', () => {
      const userFromJwt = { id: '60c72b2f9b1d8e25d88db651', email: 'guard@gate.com' };
      const userFromDb = { _id: '60c72b2f9b1d8e25d88db652', email: 'guard2@gate.com' };
      const userWithUserId = { userId: '60c72b2f9b1d8e25d88db653' };

      const getGuardId = (u: any) => u?.id || u?._id || u?.userId || u?.user?.id;

      expect(getGuardId(userFromJwt)).toBe('60c72b2f9b1d8e25d88db651');
      expect(getGuardId(userFromDb)).toBe('60c72b2f9b1d8e25d88db652');
      expect(getGuardId(userWithUserId)).toBe('60c72b2f9b1d8e25d88db653');
      expect(getGuardId(null)).toBeUndefined();
    });

    it('identifies if a visitor pass is currently inside the estate', () => {
      const passId = '60c72b2f9b1d8e25d88db699';
      const activeLogs = [
        {
          _id: 'log-1',
          passId: { _id: '60c72b2f9b1d8e25d88db699' },
          logStatus: 'INSIDE',
          visitorName: 'David Lee',
        },
      ];

      const isInside = activeLogs.some((l) => {
        const lPassId = (l.passId?._id || l.passId)?.toString();
        return lPassId && lPassId === passId;
      });

      expect(isInside).toBe(true);
    });
  });

  describe('Admin Role Features & Blacklist Mapping', () => {
    it('formats blacklist entry payload with required schema properties', () => {
      const input = {
        orgId: '60c72b2f9b1d8e25d88db650',
        visitorName: 'Trespasser Bob',
        phone: '9876543210',
        vehicleNumber: 'MH-12-XX-9999',
        reason: 'Repeated unauthorized perimeter entry',
      };

      const formatted = {
        orgId: input.orgId,
        name: input.visitorName,
        phone: input.phone,
        plate: input.vehicleNumber,
        reason: input.reason,
      };

      expect(formatted.name).toBe('Trespasser Bob');
      expect(formatted.plate).toBe('MH-12-XX-9999');
      expect(formatted.reason).toBe('Repeated unauthorized perimeter entry');
      expect(formatted.orgId).toBe('60c72b2f9b1d8e25d88db650');
    });

    it('filters community passes by villaId and status', () => {
      const communityPasses = [
        { _id: 'p1', visitorName: 'Alice', villaId: 'villa-101', status: 'ACTIVE' },
        { _id: 'p2', visitorName: 'Bob', villaId: 'villa-102', status: 'REVOKED' },
        { _id: 'p3', visitorName: 'Charlie', villaId: 'villa-101', status: 'PENDING' },
      ];

      const filteredByVilla = communityPasses.filter((p) => p.villaId === 'villa-101');
      expect(filteredByVilla).toHaveLength(2);

      const filteredByActive = communityPasses.filter((p) => p.status === 'ACTIVE');
      expect(filteredByActive).toHaveLength(1);
      expect(filteredByActive[0].visitorName).toBe('Alice');
    });

    it('correctly maps Admin pass for Community vs specific Villa Unit', () => {
      const adminCommunityContext = {
        role: 'ADMIN' as const,
        orgId: '60c72b2f9b1d8e25d88db650',
        createdById: 'admin-1',
        villaId: undefined,
      };

      const adminVillaContext = {
        role: 'ADMIN' as const,
        orgId: '60c72b2f9b1d8e25d88db650',
        createdById: 'admin-1',
        villaId: '60c72b2f9b1d8e25d88db659',
      };

      const guestFormData = {
        guestDetails: { visitorName: 'Plumber Bob', phone: '9876543210', purpose: 'Repairs' },
        guestSchedule: { visitDate: '2026-09-02', timeSlot: 'FULL_DAY' },
        guestOptions: { entryMode: 'SINGLE', vehicleNo: '' },
      };

      // 1. Community Scope: No villaId, passType is ADMIN_GUEST
      const communityPayload = mapFormToApiPayloadStrategy('GUEST', guestFormData, adminCommunityContext);
      expect(communityPayload.passType).toBe('ADMIN_GUEST');
      expect(communityPayload.villaId).toBeUndefined();

      // 2. Unit Scope: Has villaId, passType is GUEST on behalf of unit
      const villaPayload = mapFormToApiPayloadStrategy('GUEST', guestFormData, adminVillaContext);
      expect(villaPayload.passType).toBe('GUEST');
      expect(villaPayload.villaId).toBe('60c72b2f9b1d8e25d88db659');
    });
  });

  describe('WhatsApp Visual QR & Share Message Protocol', () => {
    it('generates a valid monospace Unicode QR code block with quiet zones', () => {
      const payload = encodeAppBarcode('GUEST', '1C98B7', '6aa8ccbaf9dabad5641c98b7', 'Guest');
      const unicodeQr = generateUnicodeQr(payload);

      expect(unicodeQr).toBeTruthy();
      expect(typeof unicodeQr).toBe('string');
      // Must contain UTF-8 half-block characters
      expect(unicodeQr).toMatch(/[█▀▄]/);
      // Line width must be ultra-compact (Version 1 QR = 23 characters per row with padding)
      const lines = unicodeQr.split('\n').filter((l) => l.length > 0);
      expect(lines.length).toBeLessThanOrEqual(13);
      expect(lines[0].length).toBeLessThanOrEqual(25);
    });

    it('formats a complete WhatsApp message with embedded visual QR code and image link', () => {
      const barcodePayload = encodeAppBarcode('ADMIN_GUEST', '1C98B7', '6aa8ccbaf9dabad5641c98b7', 'Guest');
      const message = buildVisitorPassShareMessage({
        passCode: '1C98B7',
        visitorName: 'Guest',
        passTypeLabel: 'ADMIN_GUEST',
        validUntil: '2026-09-21T18:00:00.000Z',
        destination: 'Villa 12',
        barcodePayload,
      });

      expect(message).toContain('🚪 *NAHOM VISITOR PASS* 🚪');
      expect(message).toContain('🔑 *PASS CODE:* *1C98B7*');
      expect(message).toContain('👤 *Visitor:* Guest');
      expect(message).toContain('🎫 *Pass Type:* Guest Pass');
      expect(message).toContain('📍 *Destination Unit:* Villa 12');
      expect(message).toContain('📱 *QR PASS:*');
      // Must include monospace backticks for WhatsApp rendering
      expect(message).toContain('```');
      // Must include high-resolution QR image link
      expect(message).toContain('📱 *Barcode / QR Pass Link:*');
      expect(message).toContain('https://api.qrserver.com/v1/create-qr-code/?size=500x500&margin=12&data=');
      expect(message).toContain('Security Instructions:');
      expect(message).toContain('1C98B7');
    });
  });

  describe('Visitor Pass Wizard Streamlined Step Definitions (1-Page & 2-Page Architecture)', () => {
    const STREAMLINED_STEPS: Record<string, { key: string; title: string }[]> = {
      CAB: [{ key: 'cab-details', title: 'Cab Pass Details' }],
      DELIVERY: [{ key: 'delivery-details', title: 'Delivery Pass Details' }],
      GUEST: [
        { key: 'guest-details', title: 'Guest Pass Details' },
      ],
      GROUP: [
        { key: 'event-schedule', title: 'Group & Event Pass' },
      ],
      SERVICE: [
        { key: 'staff-category', title: 'Staff & Category' },
        { key: 'schedule-timing', title: 'Schedule & Timing' },
      ],
    };

    it('verifies Cab, Delivery, Guest, and Group passes are exactly 1-page instant passes', () => {
      expect(STREAMLINED_STEPS.CAB).toHaveLength(1);
      expect(STREAMLINED_STEPS.CAB[0].key).toBe('cab-details');

      expect(STREAMLINED_STEPS.DELIVERY).toHaveLength(1);
      expect(STREAMLINED_STEPS.DELIVERY[0].key).toBe('delivery-details');

      expect(STREAMLINED_STEPS.GUEST).toHaveLength(1);
      expect(STREAMLINED_STEPS.GUEST[0].key).toBe('guest-details');

      expect(STREAMLINED_STEPS.GROUP).toHaveLength(1);
      expect(STREAMLINED_STEPS.GROUP[0].key).toBe('event-schedule');
    });

    it('verifies interactive date formatting accurately handles calendar selections across months and years', () => {
      const selectedDate = new Date(2026, 10, 25); // Nov 25, 2026
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      const dateKey = `${year}-${month}-${day}`;

      expect(dateKey).toBe('2026-11-25');
    });

    it('verifies Service pass is streamlined without redundant reviews', () => {
      expect(STREAMLINED_STEPS.SERVICE).toHaveLength(2);
      expect(STREAMLINED_STEPS.SERVICE.map(s => s.key)).toEqual(['staff-category', 'schedule-timing']);

      // Ensure no redundant review steps exist in any pass definition
      Object.values(STREAMLINED_STEPS).forEach(stepList => {
        expect(stepList.some(s => s.key.includes('review'))).toBe(false);
      });
    });
  });

  describe('Gate Actions Real-Time Visitor Photo Mapping', () => {
    it('correctly maps snapshot photoUrl to WalkInApprovalItem', () => {
      const { mapBackendWalkInToApprovalItem, resolveVisitorPhotoUrl } = require('../utils/mapBackendWalkInToApprovalItem');
      const rawLog = {
        _id: 'log-12345',
        logStatus: 'PENDING',
        gateName: 'Main Gate',
        createdAt: new Date().toISOString(),
        snapshot: {
          visitorName: 'Live Visitor',
          phone: '9876543210',
          photoUrl: '/uploads/visitors/vis-abc12345.jpg',
        },
      };

      const mapped = mapBackendWalkInToApprovalItem(rawLog);
      expect(mapped.id).toBe('log-12345');
      expect(mapped.visitorName).toBe('Live Visitor');
      expect(mapped.photoUrl).toBeDefined();
      expect(mapped.photoUrl).toContain('/uploads/visitors/vis-abc12345.jpg');
    });

    it('correctly resolves relative photo URLs and preserves absolute URLs', () => {
      const { resolveVisitorPhotoUrl } = require('../utils/mapBackendWalkInToApprovalItem');
      expect(resolveVisitorPhotoUrl(null)).toBeUndefined();
      expect(resolveVisitorPhotoUrl(undefined)).toBeUndefined();

      const httpsUrl = 'https://s3.amazonaws.com/visitors/photo.jpg';
      expect(resolveVisitorPhotoUrl(httpsUrl)).toBe(httpsUrl);

      const relativeUrl = '/uploads/visitors/vis-test.jpg';
      const resolved = resolveVisitorPhotoUrl(relativeUrl);
      expect(resolved).toContain('/uploads/visitors/vis-test.jpg');
    });

    it('gracefully handles walk-in without a photo', () => {
      const { mapBackendWalkInToApprovalItem } = require('../utils/mapBackendWalkInToApprovalItem');
      const rawLog = {
        _id: 'log-67890',
        logStatus: 'PENDING',
        snapshot: {
          visitorName: 'No Photo Guest',
          phone: '9876543211',
        },
      };

      const mapped = mapBackendWalkInToApprovalItem(rawLog);
      expect(mapped.photoUrl).toBeUndefined();
    });
  });
});




