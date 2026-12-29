import { StaffDetailsData } from '../components/service/StaffDetailsStep';
import { ServiceDateRangeData } from '../components/service/ServiceDateRangeStep';
import { ServiceTimeWindowData } from '../components/service/ServiceTimeWindowStep';
import { UserAuthContext } from './mapGuestFormToApiPayload';
import { normalizeAadhaar } from '@/src/utils/aadhaar';

export interface TargetDestinationPayload {
  villaId?: string;
  villaLabel?: string;
  residentId?: string;
  residentName?: string;
}

export interface ApiServiceVisitorPassPayload {
  orgId?: string;
  createdById?: string;
  villaId?: string;
  targetDestinations?: TargetDestinationPayload[];
  roleId?: string;
  passType: 'SERVICE';
  isIdProofPass?: boolean;
  visitorDetails: {
    name: string;
    phone?: string;
    idProofType?: string;
    idProofNumber?: string;
    photoUrl?: string;
  };
  vehicleDetails?: {
    arrivalMode: 'BY_WALK' | 'VEHICLE';
    vehicleType?: string;
    number?: string;
  };
  serviceDetails: {
    category: string;
    notes?: string;
  };
  purpose?: string;
  validity: {
    startDate: string;
    endDate: string;
    timeWindowStart?: string;
    timeWindowEnd?: string;
    allowedDays: number[];
  };
  usageLimit: {
    maxUses: number;
  };
}

const WEEKDAY_MAP: Record<string, number> = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
};

export const convert12To24Time = (timeStr: string): string => {
  if (!timeStr || !timeStr.trim()) return '08:00';
  const clean = timeStr.trim();

  // If already valid 24-hr format (e.g. "08:00" or "13:00")
  if (/^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/.test(clean)) {
    return clean;
  }

  const match = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?$/i);
  if (!match) return '08:00';

  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const modifier = match[3] ? match[3].toUpperCase() : null;

  if (modifier === 'PM' && hours < 12) {
    hours += 12;
  } else if (modifier === 'AM' && hours === 12) {
    hours = 0;
  }

  const hStr = String(hours).padStart(2, '0');
  return `${hStr}:${minutes}`;
};

export const mapServiceFormToApiPayload = (
  staff: StaffDetailsData,
  category: string,
  dateRange: ServiceDateRangeData,
  weekdays: string[],
  timeWindow: ServiceTimeWindowData,
  context: UserAuthContext = {}
): ApiServiceVisitorPassPayload => {
  let startDateObj = new Date();
  if (dateRange.startDate && dateRange.startDate.trim() !== '') {
    const raw = dateRange.startDate.trim();
    const parsed = new Date(raw.includes('T') ? raw : `${raw}T00:00:00`);
    if (!isNaN(parsed.getTime())) startDateObj = parsed;
  }
  const startDate = new Date(startDateObj.getFullYear(), startDateObj.getMonth(), startDateObj.getDate(), 0, 0, 0, 0);

  let endDateObj = new Date(startDateObj.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days fallback
  if (dateRange.endDate && dateRange.endDate.trim() !== '') {
    const raw = dateRange.endDate.trim();
    const parsed = new Date(raw.includes('T') ? raw : `${raw}T00:00:00`);
    if (!isNaN(parsed.getTime())) endDateObj = parsed;
  }
  const endDate = new Date(endDateObj.getFullYear(), endDateObj.getMonth(), endDateObj.getDate(), 23, 59, 59, 999);

  const allowedDays = weekdays
    .map((d) => WEEKDAY_MAP[d.toUpperCase()])
    .filter((n) => n !== undefined)
    .sort((a, b) => a - b);

  const serviceCategoryLabel = (category || 'Staff').toUpperCase();
  const staffName = staff.staffName.trim();
  const isIdProofPass = !!staff.isIdProofPass;
  const normalizedAadhaar = staff.aadhaarNumber ? normalizeAadhaar(staff.aadhaarNumber) : '';
  const hasOptionIdProof = isIdProofPass && Boolean(staff.idProofNumber?.trim());
  const idProofType = hasOptionIdProof
    ? (staff.idProofType || 'Aadhaar Card')
    : normalizedAadhaar
    ? 'Aadhaar Card'
    : undefined;
  const idProofNumber = hasOptionIdProof
    ? ((staff.idProofType || 'Aadhaar Card') === 'Aadhaar Card'
        ? normalizeAadhaar(staff.idProofNumber)
        : staff.idProofNumber!.trim())
    : normalizedAadhaar || undefined;
  const arrivalMode: 'BY_WALK' | 'VEHICLE' = staff.arrivalMode === 'VEHICLE' ? 'VEHICLE' : 'BY_WALK';
  const cleanVehicleNo = arrivalMode === 'VEHICLE' && staff.vehicleNo ? staff.vehicleNo.trim().toUpperCase() : '';
  const targetDestinations: TargetDestinationPayload[] = Array.isArray(staff.villaDestinations)
    ? staff.villaDestinations
        .filter((d) => d && (d.villaId || d.residentId))
        .map((d) => ({
          ...(d.villaId ? { villaId: d.villaId } : {}),
          ...(d.villaName ? { villaLabel: d.villaName } : {}),
          ...(d.residentId ? { residentId: d.residentId } : {}),
          ...(d.residentName ? { residentName: d.residentName } : {}),
        }))
    : [];
  const primaryVillaId = context.villaId || targetDestinations[0]?.villaId;
  const arrivalSuffix = arrivalMode === 'BY_WALK' ? 'By Walk' : cleanVehicleNo ? `Vehicle ${cleanVehicleNo}` : 'Vehicle';
  const purpose = `${serviceCategoryLabel} - ${staffName} (${allowedDays.length} Days/wk | ${arrivalSuffix})`;

  const payload: ApiServiceVisitorPassPayload = {
    passType: 'SERVICE',
    isIdProofPass,
    visitorDetails: {
      name: staffName,
      phone: staff.phone && staff.phone.trim() !== '' ? staff.phone.trim() : undefined,
      idProofType,
      idProofNumber,
      ...(staff.photoUrl ? { photoUrl: staff.photoUrl } : {}),
    },
    vehicleDetails: {
      arrivalMode,
      vehicleType: arrivalMode === 'BY_WALK' ? 'BY_WALK' : 'VEHICLE',
      ...(cleanVehicleNo ? { number: cleanVehicleNo } : {}),
    },
    serviceDetails: {
      category: serviceCategoryLabel,
      notes: staff.notes && staff.notes.trim() !== '' ? staff.notes.trim() : undefined,
    },
    ...(targetDestinations.length > 0 ? { targetDestinations } : {}),
    purpose,
    validity: {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      allowedDays: allowedDays.length > 0 ? allowedDays : [1, 2, 3, 4, 5],
    },
    usageLimit: {
      maxUses: 999, // Recurring staff pass
    },
  };

  if (context.orgId) {
    payload.orgId = context.orgId;
  }
  if (context.createdById) {
    payload.createdById = context.createdById;
  }
  if (primaryVillaId) {
    payload.villaId = primaryVillaId;
  }
  if (context.roleId) {
    payload.roleId = context.roleId;
  }

  return payload;
};
