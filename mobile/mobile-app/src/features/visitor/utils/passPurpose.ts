import type { PassTypeKey } from '../mocks/visitorMocks';

export type PassPurpose = 'COMMUNITY' | 'RESIDENT' | 'OUTSIDE';

export interface PassPurposeInfo {
  purpose: PassPurpose;
  title: string;
  note: string;
  examples: string;
  types: PassTypeKey[];
}

/** The three passes an admin can make. Each covers the pass types Role Builder ticks. */
export const PASS_PURPOSES: readonly PassPurposeInfo[] = [
  {
    purpose: 'COMMUNITY',
    title: 'Community Pass',
    note: 'For an event or a shared area',
    examples: 'Clubhouse party, meeting, festival',
    types: ['GROUP', 'GUEST'],
  },
  {
    purpose: 'RESIDENT',
    title: 'Resident Pass',
    note: 'For a guest visiting a home',
    examples: 'Family, friends, a group at one villa',
    types: ['GUEST', 'GROUP'],
  },
  {
    purpose: 'OUTSIDE',
    title: 'Outside Pass',
    note: 'For someone coming to deliver, drive or work',
    examples: 'Delivery, cab, electrician, cleaner',
    types: ['DELIVERY', 'CAB', 'SERVICE'],
  },
];

/** What this role may make, with only the types it may use. */
export const passPurposesFor = (allowed: PassTypeKey[]): PassPurposeInfo[] =>
  PASS_PURPOSES.map((item) => ({ ...item, types: item.types.filter((type) => allowed.includes(type)) })).filter(
    (item) => item.types.length > 0
  );
