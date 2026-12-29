import { isValidAadhaar, normalizeAadhaar } from '@/src/utils/aadhaar';
import { validatePhone } from '@/src/utils/validation';
import type { PassTypeKey } from '../mocks/visitorMocks';
import { addDays, endOfDay, fromDateKey } from './calendar';
import { toLocalDateKey } from './localDate';

// Everything here is stored in English; each reader's app translates the words it knows.
export const ON_FOOT = 'By walk';
export const OTHER = 'Other';

export const PASS_TYPE_LABELS: Record<PassTypeKey, string> = {
  GUEST: 'Guest pass',
  GROUP: 'Group visit',
  CAB: 'Cab / Auto',
  DELIVERY: 'Delivery',
  SERVICE: 'Service / Maid staff',
};
export const DROP_OFF_LABELS = { DOORSTEP: 'Doorstep', LEAVE_AT_GATE: 'Leave at security gate' } as const;
export const ENTRY_LABELS = { SINGLE: 'Single Entry', MULTIPLE: 'Multiple Entry' } as const;
export type DropOff = keyof typeof DROP_OFF_LABELS;

export const VEHICLES = [ON_FOOT, 'Bike', 'Car', 'Auto', OTHER];
export const CAB_VEHICLES = ['Car', 'Bike', 'Auto', OTHER];
export const PURPOSES = ['Guest visit', 'Family function', 'Business meeting', 'Repair or service', OTHER];
export const CAB_COMPANIES = ['Uber', 'Ola', 'Rapido', 'Red Taxi', OTHER];
export const DELIVERY_PARTNERS = ['Swiggy Instamart', 'Swiggy Food', 'Blinkit', 'Zepto', 'Amazon', OTHER];
export const SERVICES = ['Maid', 'Cook', 'Driver', 'Nanny', 'Cleaner', 'Gardener', 'Electrician', 'Plumber', 'Carpenter', OTHER];

/** A pick from a list, with the guard's own words when the pick is "Other". */
export type Choice = { pick: string | null; other: string };
const NOTHING: Choice = { pick: null, other: '' };
export const choiceText = (choice: Choice) => (choice.pick === OTHER ? choice.other.trim() : choice.pick) || '';

export interface CardPhoto {
  uri: string;
  name: string;
  type: string;
  file?: any;
}

/** Either side may be missing. */
export interface CardPhotos {
  front?: CardPhoto | null;
  back?: CardPhoto | null;
}

/** One form for every pass type. Answers are kept when the type changes, so nothing is typed twice. */
export interface WalkInValues {
  type: PassTypeKey;
  name: string;
  phone: string;
  people: string;
  vehicle: Choice;
  plate: string;
  purpose: Choice;
  aadhaar: string;
  /** A guest pass: once, today, or in and out for `days`, today included. */
  entryMode: 'SINGLE' | 'MULTIPLE';
  days: number;
  company: Choice;
  partner: Choice;
  dropOff: DropOff | null;
  orderNumber: string;
  service: Choice;
  agencyName: string;
  agencyPhone: string;
  /** Last day of a staff pass, "2026-12-29". */
  lastDay: string | null;
  cardFront: CardPhoto | null;
  cardBack: CardPhoto | null;
}

export const EMPTY_WALK_IN: WalkInValues = {
  type: 'GUEST',
  name: '',
  phone: '',
  people: '',
  vehicle: NOTHING,
  plate: '',
  purpose: NOTHING,
  aadhaar: '',
  entryMode: 'SINGLE',
  days: 1,
  company: NOTHING,
  partner: NOTHING,
  dropOff: null,
  orderNumber: '',
  service: NOTHING,
  agencyName: '',
  agencyPhone: '',
  lastDay: null,
  cardFront: null,
  cardBack: null,
};

export const isVisit = (type: PassTypeKey) => type === 'GUEST' || type === 'GROUP';
export const asksVehicle = (type: PassTypeKey) => type !== 'SERVICE';
export const hasVehicle = (v: WalkInValues) => asksVehicle(v.type) && Boolean(v.vehicle.pick) && v.vehicle.pick !== ON_FOOT;
/** A bicycle has no number plate, and a delivery's vehicle is optional altogether. */
export const plateIsRequired = (v: WalkInValues) => hasVehicle(v) && v.vehicle.pick !== OTHER && v.type !== 'DELIVERY';

/** "By walk" is no answer for a cab. */
export const withType = (v: WalkInValues, type: PassTypeKey): WalkInValues => ({
  ...v,
  type,
  vehicle: type === 'CAB' && v.vehicle.pick === ON_FOOT ? NOTHING : v.vehicle,
});

const MAX_PEOPLE = 500;
export const MESSAGES = {
  name: ['gate_need_name', "Enter the visitor's name."],
  driver: ['gate_need_driver', "Enter the driver's name."],
  staff: ['gate_need_staff', "Enter the staff member's name."],
  phone: ['gate_need_phone_number', 'Enter a valid phone number.'],
  people: ['gate_need_people', 'Enter how many people, 2 or more.'],
  vehicle: ['gate_need_vehicle', 'Select how the visitor came.'],
  cabVehicle: ['gate_need_cab_vehicle', 'Select the vehicle.'],
  plate: ['gate_need_plate', 'Enter the vehicle number.'],
  purpose: ['gate_need_purpose', 'Select the purpose of the visit.'],
  aadhaar: ['gate_aadhaar_12', 'Aadhaar number must contain exactly 12 digits.'],
  company: ['gate_need_company', 'Select the cab company.'],
  partner: ['gate_need_partner', 'Select the delivery partner.'],
  dropOff: ['gate_need_drop_off', 'Select where the parcel goes.'],
  service: ['gate_need_service', 'Select the service category.'],
  lastDay: ['gate_need_duration', 'Select how long the pass works.'],
  write: ['gate_need_other', 'Write what it is.'],
} as const;
export type MessageKey = keyof typeof MESSAGES;
export type WalkInField =
  | 'name' | 'phone' | 'people' | 'vehicle' | 'plate' | 'purpose' | 'aadhaar' | 'company' | 'partner'
  | 'dropOff' | 'service' | 'agencyPhone' | 'lastDay';
export type WalkInErrors = Partial<Record<WalkInField, MessageKey>>;

export function checkWalkIn(v: WalkInValues, today = toLocalDateKey()): WalkInErrors {
  const found: WalkInErrors = {};
  const phoneOk = (phone: string) => validatePhone(phone).isValid;
  const choose = (field: WalkInField, choice: Choice, message: MessageKey) => {
    if (!choiceText(choice)) found[field] = choice.pick === OTHER ? 'write' : message;
  };
  const delivery = v.type === 'DELIVERY';

  if (!delivery && !v.name.trim()) found.name = v.type === 'CAB' ? 'driver' : v.type === 'SERVICE' ? 'staff' : 'name';
  if (v.phone.trim() ? !phoneOk(v.phone) : !delivery) found.phone = 'phone';
  if (asksVehicle(v.type) && !(delivery && !v.vehicle.pick)) {
    choose('vehicle', v.vehicle, v.type === 'CAB' ? 'cabVehicle' : 'vehicle');
  }
  if (plateIsRequired(v) && !v.plate.trim()) found.plate = 'plate';

  if (v.type === 'GROUP') {
    const people = Number(v.people);
    if (!Number.isInteger(people) || people < 2 || people > MAX_PEOPLE) found.people = 'people';
  }
  if (isVisit(v.type)) {
    choose('purpose', v.purpose, 'purpose');
    if (v.aadhaar.trim() && !isValidAadhaar(v.aadhaar)) found.aadhaar = 'aadhaar';
  }
  if (v.type === 'CAB') choose('company', v.company, 'company');
  if (delivery) {
    choose('partner', v.partner, 'partner');
    if (!v.dropOff) found.dropOff = 'dropOff';
  }
  if (v.type === 'SERVICE') {
    choose('service', v.service, 'service');
    if (v.agencyPhone.trim() && !phoneOk(v.agencyPhone)) found.agencyPhone = 'phone';
    // The form may have stayed open past midnight.
    if (!v.lastDay || v.lastDay < today) found.lastDay = 'lastDay';
  }
  return found;
}

/** The part of a walk-in that depends on its pass type, as the server stores it. */
export interface WalkInDetails {
  passType: PassTypeKey;
  visitDate: string;
  peopleCount?: number;
  provider?: string;
  dropOff?: DropOff;
  orderNumber?: string;
  serviceCategory?: string;
  agencyName?: string;
  agencyPhone?: string;
  /** Only on a guest who may come and go; a single visit is over once they are in. */
  entryMode?: 'SINGLE' | 'MULTIPLE';
  /** The moment the pass ends. Approval turns the request into a pass that works until then. */
  validUntil?: string;
  aadhaarFrontId?: string;
  aadhaarBackId?: string;
}

const filled = (text: string) => text.trim() || undefined;

/** What is sent for checked answers. Leftovers from another pass type stay behind. */
export function walkInFrom(v: WalkInValues, today = toLocalDateKey()) {
  const { type } = v;
  const provider = type === 'CAB' ? choiceText(v.company) : type === 'DELIVERY' ? choiceText(v.partner) : undefined;
  const service = type === 'SERVICE' ? choiceText(v.service) : undefined;
  const walkIn: WalkInDetails = {
    passType: type,
    visitDate: today,
    ...(type === 'GUEST' && v.entryMode === 'MULTIPLE'
      ? { entryMode: v.entryMode, validUntil: endOfDay(addDays(fromDateKey(today), v.days - 1)).toISOString() }
      : {}),
    ...(type === 'GROUP' ? { peopleCount: Number(v.people) } : {}),
    ...(provider ? { provider } : {}),
    ...(type === 'DELIVERY' ? { dropOff: v.dropOff!, orderNumber: filled(v.orderNumber) } : {}),
    ...(service
      ? { serviceCategory: service, agencyName: filled(v.agencyName), agencyPhone: filled(v.agencyPhone), validUntil: v.lastDay ? endOfDay(fromDateKey(v.lastDay)).toISOString() : undefined }
      : {}),
  };
  return {
    visitorName: v.name.trim() || `${provider} delivery`,
    phone: filled(v.phone),
    vehicleType: asksVehicle(type) ? choiceText(v.vehicle) || undefined : undefined,
    vehicleNumber: hasVehicle(v) ? filled(v.plate) : undefined,
    purpose: type === 'CAB' ? 'Cab pickup or drop' : type === 'DELIVERY' ? 'Delivery' : service || choiceText(v.purpose),
    idProofNumber: isVisit(type) && v.aadhaar.trim() ? normalizeAadhaar(v.aadhaar) : undefined,
    walkIn,
    // Optional, and one side alone is still worth keeping.
    cards: type === 'SERVICE' && (v.cardFront || v.cardBack) ? { front: v.cardFront, back: v.cardBack } : undefined,
  };
}

/** Label and value pairs for whoever decides on or looks up a walk-in. Phrases are English; the screen translates. */
export function walkInRows(walkIn?: WalkInDetails | null, locale?: string): { label: string; value: string; iconName: string }[] {
  if (!walkIn?.passType) return [];
  const rows: [string, string | number | undefined, string][] = [
    ['Number of people', walkIn.peopleCount, 'Users'],
    [walkIn.passType === 'CAB' ? 'Cab company' : 'Delivery partner', walkIn.provider, walkIn.passType === 'CAB' ? 'Car' : 'Package'],
    ['Deliver to', walkIn.dropOff && DROP_OFF_LABELS[walkIn.dropOff], 'MapPin'],
    ['Order number', walkIn.orderNumber, 'Hash'],
    ['Service category', walkIn.serviceCategory, 'Briefcase'],
    ['Agency name', walkIn.agencyName, 'Building2'],
    ['Entry', walkIn.entryMode && ENTRY_LABELS[walkIn.entryMode], 'Repeat'],
    [
      'Pass works until',
      walkIn.validUntil && new Date(walkIn.validUntil).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }),
      'CalendarDays',
    ],
  ];
  return rows.filter(([, value]) => value).map(([label, value, iconName]) => ({ label, value: String(value), iconName }));
}
