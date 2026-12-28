import { GroupVisitDetailsData } from '../components/group/GroupVisitDetailsStep';
import { GroupGuestItem } from '../components/group/AddGroupGuestsStep';
import { UserAuthContext } from './mapGuestFormToApiPayload';
import { convert12To24Time } from './mapServiceFormToApiPayload';
import { normalizeAadhaar } from '@/src/utils/aadhaar';

export interface ApiGroupVisitorPassPayload {
  orgId?: string;
  createdById?: string;
  villaId?: string;
  roleId?: string;
  passType: 'GUEST';
  isGroupPass: true;
  visitorDetails: {
    name: string;
    idProofType?: string;
    idProofNumber?: string;
  };
  purpose?: string;
  groupGuests: Array<{
    name: string;
    phone?: string;
    idProofType?: string;
    idProofNumber?: string;
  }>;
  validity: {
    startDate: string;
    endDate: string;
    timeWindowStart?: string;
    timeWindowEnd?: string;
  };
  usageLimit: {
    maxUses: number;
  };
}

export const mapGroupFormToApiPayload = (
  details: GroupVisitDetailsData,
  guests: GroupGuestItem[],
  context: UserAuthContext = {}
): ApiGroupVisitorPassPayload => {
  const now = new Date();

  let startDateObj = now;
  if (details.visitDate && details.visitDate.trim() !== '') {
    const raw = details.visitDate.trim();
    const parsedDate = new Date(raw.includes('T') ? raw : `${raw}T00:00:00`);
    if (!isNaN(parsedDate.getTime())) {
      startDateObj = parsedDate;
    }
  }

  const startDate = new Date(startDateObj.getFullYear(), startDateObj.getMonth(), startDateObj.getDate(), 0, 0, 0, 0);
  const endDate = new Date(startDateObj.getFullYear(), startDateObj.getMonth(), startDateObj.getDate(), 23, 59, 59, 999);

  const formattedGuests = guests.map((g) => {
    const guestAadhaar = g.aadhaarNumber ? normalizeAadhaar(g.aadhaarNumber) : '';
    return {
      name: g.name.trim(),
      phone: g.phone && g.phone.trim() !== '' ? g.phone.trim() : undefined,
      ...(guestAadhaar ? { idProofType: 'Aadhaar Card', idProofNumber: guestAadhaar } : {}),
    };
  });

  const passCount = parseInt(details.numberOfPasses || '', 10);
  const maxUses = !isNaN(passCount) && passCount > 0 ? passCount : Math.max(guests.length, 10);

  const countNote = `${maxUses} Total Passes`;
  const purposeNote = details.purpose
    ? `${details.purpose.trim()} (${guests.length > 0 ? `${guests.length} Named Guests, ` : ''}${countNote})`
    : `Group Event: ${details.eventTitle.trim()} (${countNote})`;

  const validityObj: ApiGroupVisitorPassPayload['validity'] = {
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
  };

  const primaryAadhaar = details.aadhaarNumber ? normalizeAadhaar(details.aadhaarNumber) : '';
  const payload: ApiGroupVisitorPassPayload = {
    passType: 'GUEST',
    isGroupPass: true,
    visitorDetails: {
      name: details.eventTitle.trim(),
      ...(primaryAadhaar ? { idProofType: 'Aadhaar Card', idProofNumber: primaryAadhaar } : {}),
    },
    purpose: purposeNote,
    groupGuests: formattedGuests,
    validity: validityObj,
    usageLimit: {
      maxUses,
    },
  };

  if (context.orgId) {
    payload.orgId = context.orgId;
  }
  if (context.createdById) {
    payload.createdById = context.createdById;
  }
  if (context.villaId) {
    payload.villaId = context.villaId;
  }
  if (context.roleId) {
    payload.roleId = context.roleId;
  }

  return payload;
};
