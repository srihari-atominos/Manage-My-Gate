import { GuestDetailsData } from '../components/guest/GuestDetailsStep';
import { GuestScheduleData } from '../components/guest/GuestScheduleStep';
import { GuestPassOptionsData } from '../components/guest/GuestPassOptionsStep';
import { normalizeAadhaar } from '@/src/utils/aadhaar';

export interface UserAuthContext {
  orgId?: string;
  createdById?: string;
  villaId?: string;
  roleId?: string;
}

export interface ApiVisitorPassPayload {
  orgId?: string;
  createdById?: string;
  villaId?: string;
  roleId?: string;
  passType: 'GUEST';
  isIdProofPass?: boolean;
  visitorDetails: {
    name: string;
    phone?: string;
    idProofType?: string;
    idProofNumber?: string;
  };
  purpose?: string;
  validity: {
    startDate: string;
    endDate: string;
    timeWindowStart?: string;
    timeWindowEnd?: string;
  };
  vehicleDetails?: {
    number?: string;
  };
  usageLimit: {
    maxUses: number;
  };
}

const NOW_PASS_VALIDITY_MS = 4 * 60 * 60 * 1000;

export const mapGuestFormToApiPayload = (
  details: GuestDetailsData,
  schedule: GuestScheduleData,
  options: GuestPassOptionsData,
  context: UserAuthContext = {}
): ApiVisitorPassPayload => {
  const now = new Date();
  
  let startDateObj = now;
  if (schedule.visitDate && schedule.visitDate.trim() !== '') {
    const raw = schedule.visitDate.trim();
    const baseDateStr = raw.includes('T') ? raw : `${raw}T00:00:00`;
    const parsedDate = new Date(baseDateStr);
    if (!isNaN(parsedDate.getTime())) {
      startDateObj = parsedDate;
    }
  }

  // Date-only full-day validity (00:00:00.000 to 23:59:59.999 local time, no time-of-day restriction)
  const startDate = new Date(startDateObj.getFullYear(), startDateObj.getMonth(), startDateObj.getDate(), 0, 0, 0, 0);
  const endDate = new Date(startDateObj.getFullYear(), startDateObj.getMonth(), startDateObj.getDate() + (schedule.days ?? 1) - 1, 23, 59, 59, 999);

  // Combine purpose and gate instructions into single string if present
  const purposeParts = [];
  if (details.purpose && details.purpose.trim()) {
    purposeParts.push(details.purpose.trim());
  }
  if (options.gateInstructions && options.gateInstructions.trim()) {
    purposeParts.push(`Instructions: ${options.gateInstructions.trim()}`);
  }
  const purpose = purposeParts.length > 0 ? purposeParts.join(' | ') : undefined;
  const isIdProofPass = !!options.isIdProofPass;
  const normalizedAadhaar = details.aadhaarNumber ? normalizeAadhaar(details.aadhaarNumber) : '';
  const hasOptionIdProof = isIdProofPass && Boolean(options.idProofNumber?.trim());
  const idProofType = hasOptionIdProof
    ? (options.idProofType || 'Aadhaar Card')
    : normalizedAadhaar
    ? 'Aadhaar Card'
    : undefined;
  const idProofNumber = hasOptionIdProof
    ? ((options.idProofType || 'Aadhaar Card') === 'Aadhaar Card'
        ? normalizeAadhaar(options.idProofNumber)
        : options.idProofNumber!.trim())
    : normalizedAadhaar || undefined;

  const payload: ApiVisitorPassPayload = {
    passType: 'GUEST',
    isIdProofPass,
    visitorDetails: {
      name: details.visitorName.trim(),
      phone: details.phone ? details.phone.trim() : undefined,
      idProofType,
      idProofNumber,
    },
    purpose,
    validity: {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    },
    usageLimit: {
      maxUses: options.entryMode === 'SINGLE' ? 1 : 99,
    },
  };

  if (options.vehicleNo && options.vehicleNo.trim()) {
    payload.vehicleDetails = {
      number: options.vehicleNo.trim().toUpperCase(),
    };
  }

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
