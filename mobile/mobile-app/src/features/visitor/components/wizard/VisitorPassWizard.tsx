import { Icon } from '@/components/ui/icon';
import React, { useRef, useState, useMemo } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useBackInterceptor } from '@/components/navigation/useBackInterceptor';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { useKeyboard } from '@/components/layout/useKeyboard';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { VisitorPassFlowHeader } from '../shared/VisitorPassFlowHeader';
import { VisitorPassStepIndicator } from '../shared/VisitorPassStepIndicator';
import { VisitorPassFlowFooter } from '../shared/VisitorPassFlowFooter';
import { VisitorInvitationTypeSheet } from '../shared/VisitorInvitationTypeSheet';
import { getAllowedVisitorPassTypes, VisitorPassScope } from '../../utils/visitorPassPermissions';
import { useLiveVisitorConfig } from '../../hooks/useLiveVisitorConfig';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { GeneratedPassView, GeneratedPassData } from '../shared/GeneratedPassView';
import { PassTypeKey } from '../../mocks/visitorMocks';
import { mapFormToApiPayloadStrategy, PassPayloadContext } from '../../utils/mapFormToApiPayloadStrategy';
import { AdminPassSetupStep, AdminPassSetupData } from '../admin/AdminPassSetupStep';
import { AlertCircle, ScanFace } from 'lucide-react-native';
import { VisitorPhotoCapture, type VisitorPhotoFile } from '../guard/VisitorPhotoCapture';
import visitorFaceService from '../../services/visitorFaceService';

// Step components (Streamlined 1-page & 2-page architecture)
import { GuestDetailsTimingStep } from '../guest/GuestDetailsTimingStep';
import { GuestOptionsStep } from '../guest/GuestOptionsStep';
import { GuestDetailsData } from '../guest/GuestDetailsStep';
import { GuestScheduleData } from '../guest/GuestScheduleStep';
import { GuestPassOptionsData } from '../guest/GuestPassOptionsStep';

import { GroupEventScheduleStep } from '../group/GroupEventScheduleStep';
import { AddGroupGuestsStep, GroupGuestItem } from '../group/AddGroupGuestsStep';
import { GroupVisitDetailsData } from '../group/GroupVisitDetailsStep';

import { CabUnifiedPassStep } from '../cab/CabUnifiedPassStep';
import { CabVehicleData } from '../cab/CabVehicleStep';
import { CabScheduleData } from '../cab/CabScheduleStep';

import { DeliveryUnifiedPassStep } from '../delivery/DeliveryUnifiedPassStep';
import { DeliveryDetailsData } from '../delivery/DeliveryDetailsStep';
import { DeliveryValidityData } from '../delivery/DeliveryValidityStep';

import { ServiceStaffCategoryStep } from '../service/ServiceStaffCategoryStep';
import { ServiceScheduleWindowStep } from '../service/ServiceScheduleWindowStep';
import { StaffDetailsData } from '../service/StaffDetailsStep';
import { ServiceDateRangeData } from '../service/ServiceDateRangeStep';
import { ServiceTimeWindowData } from '../service/ServiceTimeWindowStep';

import { toLocalDateKey } from '../../utils/localDate';
import { validatePhone } from '@/src/utils/validation';
import { isValidAadhaar, formatAadhaarDisplay } from '@/src/utils/aadhaar';
import { useResidentLook } from '@/src/features/persona/residentLook';
import { ActionBar } from '@/components/ui/ActionBar';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/src/utils/i18n';
import { ADMIN_TYPE_LABELS, InviteForm, type GovernmentIdValue } from './InviteForm';
import { PassPlaceField } from '../admin/PassPlaceField';
import { GOVERNMENT_IDS, normalizeGovernmentId } from '../../utils/governmentId';
import type { PassPurposeInfo } from '../../utils/passPurpose';
import { visitorService } from '../../services/visitorService';
import { MOCK_SERVICE_TYPES } from '../../mocks/visitorMocks';
import { addDays, fromDateKey } from '../../utils/calendar';
import { localeFor } from '@/src/utils/i18n/locale';

/**
 * Streamlined 1-page & 2-page step definitions per pass type.
 * Eliminates redundant review screens while preserving 100% data fidelity.
 */
const STEP_DEFINITIONS: Record<PassTypeKey, { key: string; title: string }[]> = {
  CAB: [
    { key: 'cab-details', title: 'Cab Pass Details' },
  ],
  DELIVERY: [
    { key: 'delivery-details', title: 'Delivery Pass Details' },
  ],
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

// Mirrors the backend rule for visitorDetails.phone: always a valid number (any country) when given,
// and required for guest passes. Service staff may leave it out.
const INVALID_PHONE_MESSAGE = 'Please enter a valid phone number.';
const isValidOptionalPhone = (phone?: string) => !phone?.trim() || validatePhone(phone.trim()).isValid;

interface VisitorPassWizardProps {
  initialType?: PassTypeKey;
  roleContext: PassPayloadContext;
  onSubmitPass: (payload: any) => Promise<any>;
  onClose: () => void;
  renderExtraStepHeader?: () => React.ReactNode;
  /** Admin pass target, when the screen shows it outside the wizard (controlled). */
  adminScope?: AdminPassSetupData;
  onAdminScopeChange?: (scope: AdminPassSetupData) => void;
  /** An admin's choice of who the pass is for. The pass is then made on one page. */
  purpose?: PassPurposeInfo;
  /** Leaves after the pass is made; `onClose` when left out. */
  onDone?: () => void;
  onCreateAnother?: () => void;
}

export const VisitorPassWizard: React.FC<VisitorPassWizardProps> = ({
  initialType = 'GUEST',
  roleContext,
  onSubmitPass,
  onClose,
  renderExtraStepHeader,
  adminScope: controlledAdminScope,
  onAdminScopeChange,
  purpose,
  onDone,
  onCreateAnother,
}) => {
  const { user: sessionUser } = useAuth();
  const user = useLiveVisitorConfig(sessionUser);
  const passScope: VisitorPassScope = roleContext.role === 'ADMIN' ? 'communityPass' : 'residentPass';
  const allowedPassTypes = useMemo(() => {
    const allowed = getAllowedVisitorPassTypes(user, passScope);
    return purpose ? purpose.types.filter((type) => allowed.includes(type)) : allowed;
  }, [user, passScope, purpose]);
  const resolvedInitialType = useMemo<PassTypeKey>(() => {
    if (allowedPassTypes.includes(initialType)) return initialType;
    return allowedPassTypes[0] || initialType;
  }, [allowedPassTypes, initialType]);
  const [selectedPassType, setSelectedPassType] = useState<PassTypeKey>(resolvedInitialType);
  const [typeSheetOpen, setTypeSheetOpen] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [visitorFacePhoto, setVisitorFacePhoto] = useState<VisitorPhotoFile | null>(null);
  const [faceSheetOpen, setFaceSheetOpen] = useState(false);
  const [generatedPass, setGeneratedPass] = useState<GeneratedPassData | null>(null);
  const isAdmin = roleContext.role === 'ADMIN';
  const { t, translateText, language } = useTranslation();
  // Residents fill in one page; other roles keep the steps.
  const residentPage = useResidentLook() && roleContext.role === 'RESIDENT';
  const onePage = residentPage || Boolean(purpose);
  const submitting = useRef(false);
  const { keyboardShown } = useKeyboard();

  const steps = useMemo(() => {
    if (onePage) return [{ key: 'invite', title: purpose?.title ?? 'New Invite' }];
    return STEP_DEFINITIONS[selectedPassType] || STEP_DEFINITIONS.GUEST;
  }, [selectedPassType, onePage, purpose]);

  const isLastStep = currentStepIndex === steps.length - 1;

  // Form states
  const [internalAdminScope, setInternalAdminScope] = useState<AdminPassSetupData>({
    scope: purpose && purpose.purpose !== 'COMMUNITY' ? 'VILLA' : 'COMMUNITY',
    villaId: roleContext.villaId,
  });
  const adminScope = controlledAdminScope ?? internalAdminScope;
  const setAdminScope = onAdminScopeChange ?? setInternalAdminScope;

  const [guestDetails, setGuestDetails] = useState<GuestDetailsData>({ visitorName: '', phone: '', purpose: '' });
  const [guestSchedule, setGuestSchedule] = useState<GuestScheduleData>({
    visitDate: toLocalDateKey(),
    timeSlot: 'NOW',
    customStartTime: '02:00 PM',
    customEndTime: '06:00 PM',
  });
  const [guestOptions, setGuestOptions] = useState<GuestPassOptionsData>({ entryMode: 'SINGLE', vehicleNo: '', gateInstructions: '' });

  const [groupDetails, setGroupDetails] = useState<GroupVisitDetailsData>({
    eventTitle: '',
    purpose: '',
    visitDate: toLocalDateKey(),
    timePreset: 'FULL_DAY',
    startTime: '07:00 AM',
    endTime: '11:59 PM',
    numberOfPasses: '10',
  });
  const [groupGuests, setGroupGuests] = useState<GroupGuestItem[]>([]);

  const [cabProvider, setCabProvider] = useState<string>(purpose ? '' : 'uber');
  const [customCabProvider, setCustomCabProvider] = useState<string>('');
  const [cabVehicle, setCabVehicle] = useState<CabVehicleData>({ vehicleNo: '', vehicleType: 'CAB', driverPhone: '' });
  const [cabSchedule, setCabSchedule] = useState<CabScheduleData>({
    usageType: 'ONE_TIME',
    arrivalWindow: 'IMMEDIATE',
    customVisitDate: toLocalDateKey(),
    customStartTime: '02:00 PM',
    customEndTime: '06:00 PM',
    selectedWeekdays: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
    timeSlots: [{ startTime: '07:30 AM', endTime: '09:00 AM' }],
  });

  const [deliveryPartner, setDeliveryPartner] = useState<string>(purpose ? '' : 'swiggy');
  const [customDeliveryPartner, setCustomDeliveryPartner] = useState<string>('');
  const [deliveryDetails, setDeliveryDetails] = useState<DeliveryDetailsData>({ orderId: '', packageCount: '1', deliveryAction: 'DOORSTEP', instructions: '' });
  const [deliveryValidity, setDeliveryValidity] = useState<DeliveryValidityData>({
    usageType: 'ONE_TIME',
    validityDuration: 'ONE_HOUR',
    customVisitDate: toLocalDateKey(),
    customStartTime: '02:00 PM',
    customEndTime: '06:00 PM',
  });

  const [staffDetails, setStaffDetails] = useState<StaffDetailsData>({
    staffName: '',
    phone: '',
    notes: '',
    arrivalMode: 'BY_WALK',
    vehicleNo: '',
    villaDestinations: roleContext.destinations || [],
    photo: null,
  });
  const [serviceCategory, setServiceCategory] = useState<string>(onePage ? '' : 'cleaning');
  const [serviceDateRange, setServiceDateRange] = useState<ServiceDateRangeData>({
    startDate: toLocalDateKey(),
    endDate: toLocalDateKey(new Date(Date.now() + 30 * 86400000)),
  });
  const [serviceWeekdays, setServiceWeekdays] = useState<string[]>(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']);
  const [serviceTimeWindow, setServiceTimeWindow] = useState<ServiceTimeWindowData>({
    preset: 'FULL_DAY',
    startTime: '07:00 AM',
    endTime: '08:00 PM',
  });

  const [governmentId, setGovernmentId] = useState<GovernmentIdValue>({ idType: null, idNumber: '', idName: '' });
  // A group visiting a home has no event: the main guest's name stands for it.
  const effectiveGroup =
    purpose?.purpose === 'RESIDENT' ? { ...groupDetails, eventTitle: groupGuests[0]?.name.trim() || '' } : groupDetails;

  /** What an admin's page still needs, on top of the checks every pass gets. */
  const purposeProblem = (): string | null => {
    if (!purpose) return null;
    if (adminScope.scope === 'VILLA' && !adminScope.villaId) return t('pass_need_home', 'Choose a home first.');
    if (selectedPassType === 'CAB' && !cabProvider) return t('gate_need_company', 'Select the cab company.');
    if (selectedPassType === 'DELIVERY' && !deliveryPartner) return t('gate_need_partner', 'Select the delivery partner.');
    if (selectedPassType === 'GROUP') {
      if (purpose.purpose === 'COMMUNITY' && !groupDetails.eventTitle.trim()) return t('pass_need_event', 'Enter the event name.');
      if (!groupGuests[0]?.name.trim()) return t('pass_need_main_guest', "Enter the main guest's name.");
      if (!isValidOptionalPhone(groupGuests[0]?.phone)) return INVALID_PHONE_MESSAGE;
      if (!(Number(groupDetails.numberOfPasses) > 0)) return t('pass_need_people', 'Enter how many people are coming.');
    }
    const { idType, idName } = governmentId;
    const idNumber = normalizeGovernmentId(governmentId.idNumber);
    if (idType === 'Other' && idNumber && !idName.trim()) return t('pass_need_id_name', 'Write which ID it is.');
    if (idType && (idNumber || (idType === 'Other' && idName.trim())) && !GOVERNMENT_IDS[idType].valid(idNumber)) {
      return t(`gate_id_problem_${idType}`, GOVERNMENT_IDS[idType].problem);
    }
    return null;
  };

  /** The admin's pass in one line: who, where, when. */
  const summary = (() => {
    if (!purpose) return '';
    const names: Partial<Record<PassTypeKey, string | undefined>> = {
      GUEST: guestDetails.visitorName,
      GROUP: effectiveGroup.eventTitle,
      SERVICE: staffDetails.staffName,
    };
    const who = names[selectedPassType]?.trim() || translateText(ADMIN_TYPE_LABELS[selectedPassType]);
    const where = adminScope.scope === 'COMMUNITY'
      ? translateText('Community area')
      : adminScope.villaId
        ? (adminScope.destinations?.length ?? 0) > 1
          ? t('pass_homes_count', '{count} homes chosen', { count: adminScope.destinations!.length })
          : adminScope.villaName
        : translateText('Choose a home');
    const days: Record<PassTypeKey, string | undefined> = {
      GUEST: guestSchedule.visitDate,
      GROUP: groupDetails.visitDate,
      CAB: cabSchedule.usageType === 'MULTI_USE' ? undefined : cabSchedule.customVisitDate,
      DELIVERY: deliveryValidity.customVisitDate,
      SERVICE: undefined,
    };
    const day = days[selectedPassType];
    const when = !day
      ? undefined
      : day === toLocalDateKey()
        ? translateText('Today')
        : day === toLocalDateKey(addDays(new Date(), 1))
          ? translateText('Tomorrow')
          : fromDateKey(day).toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' });
    return [who, where, when].filter(Boolean).join(' · ');
  })();

  const handleNext = () => {
    const problem = purposeProblem();
    setSubmitError(problem);
    if (problem) return;

    // Step 0 validation per pass type
    if (currentStepIndex === 0) {
      if (selectedPassType === 'GUEST') {
        if (!guestDetails.visitorName.trim()) {
          setSubmitError('Please enter the guest name.');
          return;
        }
        if (!guestDetails.phone?.trim()) {
          setSubmitError('Please enter the guest phone number.');
          return;
        }
        if (!isValidOptionalPhone(guestDetails.phone)) {
          setSubmitError(INVALID_PHONE_MESSAGE);
          return;
        }
        if (guestDetails.aadhaarNumber?.trim() && !isValidAadhaar(guestDetails.aadhaarNumber)) {
          setSubmitError('Aadhaar number must contain exactly 12 digits.');
          return;
        }
      } else if (selectedPassType === 'CAB') {
        if (onePage && cabProvider === 'other' && !customCabProvider.trim()) {
          setSubmitError(t('gate_need_company', 'Select the cab company.'));
          return;
        }
        if (onePage && cabSchedule.usageType === 'MULTI_USE' && cabSchedule.selectedWeekdays.length === 0) {
          setSubmitError(t('invite_need_days', 'Select at least one day.'));
          return;
        }
        if (onePage && !isValidOptionalPhone(cabVehicle.driverPhone)) {
          setSubmitError(INVALID_PHONE_MESSAGE);
          return;
        }
        if (cabVehicle.aadhaarNumber?.trim() && !isValidAadhaar(cabVehicle.aadhaarNumber)) {
          setSubmitError('Aadhaar number must contain exactly 12 digits.');
          return;
        }
      } else if (selectedPassType === 'DELIVERY') {
        if (onePage && deliveryPartner === 'other' && !customDeliveryPartner.trim()) {
          setSubmitError(t('gate_need_partner', 'Select the delivery partner.'));
          return;
        }
        if (deliveryDetails.aadhaarNumber?.trim() && !isValidAadhaar(deliveryDetails.aadhaarNumber)) {
          setSubmitError('Aadhaar number must contain exactly 12 digits.');
          return;
        }
      } else if (selectedPassType === 'GROUP') {
        if (!effectiveGroup.eventTitle.trim()) {
          setSubmitError('Please enter the event / gathering title.');
          return;
        }
        if (groupGuests.length === 0) {
          setSubmitError('Please add at least one guest to the group list.');
          return;
        }
        if (groupDetails.aadhaarNumber?.trim() && !isValidAadhaar(groupDetails.aadhaarNumber)) {
          setSubmitError('Aadhaar number must contain exactly 12 digits.');
          return;
        }
      } else if (selectedPassType === 'SERVICE') {
        if (!staffDetails.staffName.trim()) {
          setSubmitError('Please enter the service staff / contractor name.');
          return;
        }
        if (onePage && !serviceCategory) {
          setSubmitError(t('gate_need_service', 'Select the service category.'));
          return;
        }
        if (onePage && serviceWeekdays.length === 0) {
          setSubmitError(t('invite_need_days', 'Select at least one day.'));
          return;
        }
        if (!isValidOptionalPhone(staffDetails.phone)) {
          setSubmitError(INVALID_PHONE_MESSAGE);
          return;
        }
        if (staffDetails.aadhaarNumber?.trim() && !isValidAadhaar(staffDetails.aadhaarNumber)) {
          setSubmitError('Aadhaar number must contain exactly 12 digits.');
          return;
        }
      }
    }

    // Step 1 validation for Service (Date range)
    if (selectedPassType === 'SERVICE' && currentStepIndex === 1) {
      if (serviceDateRange.startDate && serviceDateRange.endDate && serviceDateRange.startDate > serviceDateRange.endDate) {
        setSubmitError('Pass start date cannot be after end date.');
        return;
      }
    }

    if (isLastStep) {
      handleFinalSubmit();
    } else {
      setCurrentStepIndex((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    setSubmitError(null);
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    } else {
      onClose();
    }
  };

  // Android back goes to the previous step instead of discarding the form.
  useBackInterceptor(() => {
    if (generatedPass || currentStepIndex === 0) return false;
    if (!loading) handleBack();
    return true;
  });

  const handleFinalSubmit = async () => {
    // A second tap can land before the button is drawn as busy.
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setSubmitError(null);
    try {
      if (isAdmin && adminScope.scope === 'VILLA' && !adminScope.villaId) {
        throw new Error('Please select a target villa unit and host resident.');
      }

      let uploadedPassPhotoUrl: string | undefined = staffDetails.photoUrl;
      if (selectedPassType === 'SERVICE' && staffDetails.photo) {
        const uploadRes: any = await visitorService.uploadPassPhoto(staffDetails.photo);
        uploadedPassPhotoUrl = uploadRes?.photoUrl;
        if (!uploadedPassPhotoUrl) {
          throw new Error('Photo upload did not return a valid file path.');
        }
      }

      const effectiveStaffDetails: StaffDetailsData = {
        ...staffDetails,
        photoUrl: uploadedPassPhotoUrl,
        villaDestinations:
          Array.isArray(staffDetails.villaDestinations) && staffDetails.villaDestinations.length > 0
            ? staffDetails.villaDestinations
            : adminScope.destinations || roleContext.destinations || [],
      };

      const formData = {
        guestDetails, guestSchedule, guestOptions,
        groupDetails: effectiveGroup, groupGuests,
        cabProvider, customCabProvider, cabVehicle, cabSchedule,
        deliveryPartner, customDeliveryPartner, deliveryDetails, deliveryValidity,
        staffDetails: effectiveStaffDetails, serviceCategory, serviceDateRange, serviceWeekdays, serviceTimeWindow,
      };

      // Admins choose the pass scope; residents always issue passes for their active unit.
      const activeDestinations =
        selectedPassType === 'SERVICE'
          ? effectiveStaffDetails.villaDestinations
          : isAdmin
          ? (adminScope.scope === 'VILLA' ? adminScope.destinations || roleContext.destinations : [])
          : roleContext.destinations;
      const enrichedRoleContext: PassPayloadContext = {
        ...roleContext,
        villaId: isAdmin
          ? (adminScope.scope === 'VILLA' ? (adminScope.villaId || activeDestinations?.[0]?.villaId) : undefined)
          : roleContext.villaId,
        destinations: activeDestinations,
      };

      const payload = mapFormToApiPayloadStrategy(selectedPassType, formData, enrichedRoleContext);
      const idNumber = normalizeGovernmentId(governmentId.idNumber);
      if (purpose && governmentId.idType && idNumber) {
        const visitorDetails = payload.visitorDetails as { idProofType?: string; idProofNumber?: string };
        visitorDetails.idProofType = governmentId.idType === 'Other' ? governmentId.idName.trim() : governmentId.idType;
        visitorDetails.idProofNumber = idNumber;
      }
      const res = await onSubmitPass(payload);
      
      // Check if it's a Redux rejection
      if (res?.meta?.requestStatus === 'rejected') {
        throw new Error(res.payload || 'Backend validation failed');
      }
      
      let createdPass: any = res;
      if (res?.payload) {
        createdPass = res.payload.data || res.payload;
      } else if (res?.data) {
        createdPass = res.data.data || res.data;
      }

      const code =
        createdPass?.shortKey ||
        createdPass?.code ||
        createdPass?.passCode ||
        createdPass?.data?.shortKey ||
        createdPass?.data?.code;

      if (!code) {
        throw new Error('Pass was created but failed to retrieve pass entry code.');
      }

      const createdPassId = createdPass?._id || createdPass?.id;
      let faceEnrolled = false;
      let faceEnrollError: string | null = null;
      if (visitorFacePhoto && createdPassId) {
        try {
          await visitorFaceService.enrollPassFace(createdPassId, visitorFacePhoto);
          faceEnrolled = true;
        } catch (faceErr: any) {
          faceEnrollError =
            faceErr?.response?.data?.message ||
            faceErr?.message ||
            'Could not enroll visitor face photo.';
        }
      }

      const serviceCatLabel = MOCK_SERVICE_TYPES.find((item) => item.id === serviceCategory)?.label || serviceCategory.toUpperCase();
      const targetVillasSummary = Array.isArray(createdPass?.targetDestinations) && createdPass.targetDestinations.length > 0
        ? createdPass.targetDestinations
            .map((d: any) => d?.villaLabel)
            .filter(Boolean)
            .filter((v: string, idx: number, arr: string[]) => arr.indexOf(v) === idx)
            .join(', ')
        : activeDestinations && activeDestinations.length > 0
        ? activeDestinations
            .map((d) => d.villaName)
            .filter(Boolean)
            .filter((v, idx, arr) => arr.indexOf(v) === idx)
            .join(', ')
        : adminScope.scope === 'VILLA'
        ? adminScope.villaName
        : undefined;

      // Only this pass type's own answers: the one-page form may still hold what was typed for another type.
      const answers: Partial<Record<PassTypeKey, { name?: string; phone?: string; vehicleNo?: string; purpose?: string }>> = {
        GUEST: { name: guestDetails.visitorName, phone: guestDetails.phone, vehicleNo: guestOptions.vehicleNo, purpose: guestDetails.purpose },
        GROUP: { name: effectiveGroup.eventTitle },
        CAB: { vehicleNo: cabVehicle.vehicleNo },
        SERVICE: { name: staffDetails.staffName, phone: staffDetails.phone, purpose: staffDetails.notes },
      };
      const typed = answers[selectedPassType] ?? {};

      setGeneratedPass({
        id: createdPass?._id || createdPass?.id || 'pass-' + Date.now(),
        code,
        visitorName:
          createdPass?.visitorDetails?.name ||
          typed.name ||
          'Visitor',
        phone:
          createdPass?.visitorDetails?.phone ||
          typed.phone ||
          undefined,
        passType: createdPass?.passType || selectedPassType,
        category: selectedPassType === 'SERVICE' ? serviceCatLabel : undefined,
        villaLabel: targetVillasSummary,
        photoUrl: createdPass?.visitorDetails?.photoUrl || uploadedPassPhotoUrl,
        arrivalMode:
          selectedPassType === 'SERVICE'
            ? (staffDetails.arrivalMode === 'VEHICLE' ? 'VEHICLE' : 'BY_WALK')
            : undefined,
        provider:
          createdPass?.vehicleDetails?.vendor ||
          createdPass?.deliveryDetails?.partner ||
          (selectedPassType === 'SERVICE' ? serviceCatLabel : cabProvider || deliveryPartner),
        vehicleNo:
          createdPass?.vehicleDetails?.number ||
          typed.vehicleNo ||
          (selectedPassType === 'SERVICE' && staffDetails.arrivalMode === 'VEHICLE' ? staffDetails.vehicleNo?.trim().toUpperCase() : undefined),
        allowedWeekdays: selectedPassType === 'SERVICE' ? serviceWeekdays : undefined,
        purpose: createdPass?.serviceDetails?.notes || typed.purpose || undefined,
        aadhaarMasked:
          selectedPassType === 'SERVICE' && staffDetails.aadhaarNumber?.trim()
            ? formatAadhaarDisplay(staffDetails.aadhaarNumber, { canViewFull: false })
            : undefined,
        validFrom:
          createdPass?.validity?.startDate || new Date().toISOString(),
        validUntil:
          createdPass?.validity?.endDate || new Date(Date.now() + 86400000).toISOString(),
        faceEnrolled,
        faceEnrollError,
      });
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to create pass. Please try again.');
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const facePhotoRow = (
    <Pressable
      onPress={() => setFaceSheetOpen(true)}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel="Add optional visitor face photo"
      className="flex-row items-center justify-between px-3.5 py-2.5 rounded-xl bg-card border border-border"
    >
      <View className="flex-row items-center gap-2 flex-1 min-w-0">
        <Icon as={ScanFace} size={16} className="text-primary shrink-0" />
        <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>
          Visitor Face Photo
        </Text>
      </View>
      <StatusBadge
        label={visitorFacePhoto ? 'Photo Ready' : 'Optional • Add'}
        variant={visitorFacePhoto ? 'success' : 'neutral'}
        size="sm"
      />
    </Pressable>
  );

  if (generatedPass) {
    return (
      <View className="flex-1 bg-background">
        <GeneratedPassView
          passData={generatedPass}
          onDone={onDone ?? onClose}
          onCreateAnother={onCreateAnother}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingContainer
      className="flex-1 bg-background"
    >
      {/* Pinned, like every other header in the app. Collapsing it on scroll
          took the top-left back button away with it, so a wizard step you had
          scrolled into offered no way back without scrolling up first. */}
      <View>
        <VisitorPassFlowHeader
          passType={selectedPassType}
          stepTitle={steps[currentStepIndex]?.title || ''}
          onBack={onePage ? undefined : handleBack}
          onCancel={onClose}
        />

        {onePage ? null : <VisitorPassStepIndicator steps={steps} currentStepIndex={currentStepIndex} />}
      </View>

      {renderExtraStepHeader ? renderExtraStepHeader() : null}

      {/* Admin Scope Top Selector when no extra step header is attached */}
      {isAdmin && !purpose && !renderExtraStepHeader && (
        <View className="px-4 pt-2">
          <AdminPassSetupStep data={adminScope} onChange={setAdminScope} />
        </View>
      )}

      {submitError && !onePage && (
        <View accessibilityRole="alert" className="mx-4 mt-3 p-3 bg-danger-soft border border-danger/20 rounded-xl flex-row items-center gap-3">
          <Icon as={AlertCircle} size={16} className="text-danger shrink-0" />
          <Text className="text-xs font-medium text-danger flex-1">{submitError}</Text>
        </View>
      )}

      {/* Step Views (1-page for Cab & Delivery, 2-page for Guest, Group, Service) */}
      <View
        className="flex-1"
      >
        {onePage ? (
          <InviteForm
            user={user}
            types={allowedPassTypes}
            type={selectedPassType}
            onTypeChange={(type) => {
              setSelectedPassType(type);
              setSubmitError(null);
            }}
            disabled={loading}
            admin={
              purpose
                ? {
                    purpose: purpose.purpose,
                    place:
                      purpose.purpose === 'COMMUNITY' ? undefined : (
                        <PassPlaceField scope={adminScope} onChange={setAdminScope} askPlace={purpose.purpose === 'OUTSIDE'} disabled={loading} />
                      ),
                    governmentId: [governmentId, setGovernmentId],
                  }
                : undefined
            }
            fields={{
              guest: [guestDetails, setGuestDetails],
              guestWhen: [guestSchedule, setGuestSchedule],
              guestOptions: [guestOptions, setGuestOptions],
              group: [groupDetails, setGroupDetails],
              groupGuests: [groupGuests, setGroupGuests],
              cabCompany: [cabProvider, setCabProvider],
              cabOther: [customCabProvider, setCustomCabProvider],
              cab: [cabVehicle, setCabVehicle],
              cabWhen: [cabSchedule, setCabSchedule],
              partner: [deliveryPartner, setDeliveryPartner],
              partnerOther: [customDeliveryPartner, setCustomDeliveryPartner],
              delivery: [deliveryDetails, setDeliveryDetails],
              deliveryWhen: [deliveryValidity, setDeliveryValidity],
              staff: [staffDetails, setStaffDetails],
              service: [serviceCategory, setServiceCategory],
              serviceDates: [serviceDateRange, setServiceDateRange],
              serviceDays: [serviceWeekdays, setServiceWeekdays],
            }}
          >
            {facePhotoRow}
          </InviteForm>
        ) : null}

        {!onePage && selectedPassType === 'CAB' && (
          <CabUnifiedPassStep
            selectedProvider={cabProvider}
            onSelectProvider={setCabProvider}
            customProviderName={customCabProvider}
            onCustomProviderChange={setCustomCabProvider}
            vehicleData={cabVehicle}
            onVehicleChange={setCabVehicle}
            scheduleData={cabSchedule}
            onScheduleChange={setCabSchedule}
          />
        )}

        {!onePage && selectedPassType === 'DELIVERY' && (
          <DeliveryUnifiedPassStep
            selectedPartner={deliveryPartner}
            onSelectPartner={setDeliveryPartner}
            customPartnerName={customDeliveryPartner}
            onCustomPartnerChange={setCustomDeliveryPartner}
            detailsData={deliveryDetails}
            onDetailsChange={setDeliveryDetails}
            validityData={deliveryValidity}
            onValidityChange={setDeliveryValidity}
          />
        )}

        {!onePage && selectedPassType === 'GUEST' && (
          <GuestDetailsTimingStep
            details={guestDetails}
            onDetailsChange={setGuestDetails}
            schedule={guestSchedule}
            onScheduleChange={setGuestSchedule}
            options={guestOptions}
            onOptionsChange={setGuestOptions}
          />
        )}

        {!onePage && selectedPassType === 'GROUP' && (
          <GroupEventScheduleStep
            data={groupDetails}
            onChange={setGroupDetails}
            guests={groupGuests}
            onAddGuest={(g) => setGroupGuests((prev) => [...prev, g])}
            onRemoveGuest={(id) => setGroupGuests((prev) => prev.filter((g) => g.id !== id))}
          />
        )}

        {!onePage && selectedPassType === 'SERVICE' && (
          <>
            {currentStepIndex === 0 && (
              <ServiceStaffCategoryStep
                staffData={staffDetails}
                onStaffChange={setStaffDetails}
                selectedCategory={serviceCategory}
                onSelectCategory={setServiceCategory}
                allowMultiVilla={isAdmin || roleContext.role === 'GUARD'}
                activeVillaLabel={adminScope.scope === 'VILLA' ? adminScope.villaName : undefined}
              />
            )}
            {currentStepIndex === 1 && (
              <ServiceScheduleWindowStep
                dateRange={serviceDateRange}
                onDateRangeChange={setServiceDateRange}
                weekdays={serviceWeekdays}
                onWeekdaysChange={setServiceWeekdays}
                timeWindow={serviceTimeWindow}
                onTimeWindowChange={setServiceTimeWindow}
              />
            )}
          </>
        )}

        {/* While typing, hide the face-photo bar and the footer so the form has room. */}
        {!onePage && isLastStep && !keyboardShown ? (
          <View className="px-4 pt-2 pb-1">
            {facePhotoRow}
          </View>
        ) : null}
      </View>

      <BottomSheet
        visible={faceSheetOpen}
        onClose={() => setFaceSheetOpen(false)}
        title="Visitor Face Photo (Optional)"
      >
        <View className="px-4 py-2 pb-6 gap-3">
          <Text className="text-xs text-muted-foreground">
            Add a photo so the guard can verify this visitor&apos;s face 1-to-1 for this pass. It automatically deletes after the pass expires.
          </Text>
          <VisitorPhotoCapture
            photo={visitorFacePhoto}
            validateFaceOnPick
            onChange={(picked) => {
              setVisitorFacePhoto(picked);
              if (picked) setFaceSheetOpen(false);
            }}
            disabled={loading}
          />
        </View>
      </BottomSheet>

      {onePage && !keyboardShown ? (
        <ActionBar className="flex-col items-stretch gap-2">
          {submitError ? (
            <View accessibilityRole="alert" className="flex-row items-center gap-2 rounded-2xl bg-danger-soft p-3">
              <Icon as={AlertCircle} size={18} className="text-danger" />
              <Text className="min-w-0 flex-1 text-sm font-semibold text-danger">{submitError}</Text>
            </View>
          ) : null}
          {summary ? (
            <Text skipTranslate numberOfLines={2} testID="pass-summary" className="text-center text-sm leading-6 text-muted-foreground">{summary}</Text>
          ) : null}
          <Button size="lg" onPress={handleNext} loading={loading} disabled={loading} testID="invite-create">
            {t('invite_create', 'Create pass')}
          </Button>
        </ActionBar>
      ) : null}

      {!onePage && !keyboardShown ? (
        <VisitorPassFlowFooter
          onBack={handleBack}
          onNext={handleNext}
          isLastStep={isLastStep}
          loading={loading}
        />
      ) : null}

      <VisitorInvitationTypeSheet
        visible={typeSheetOpen}
        onClose={() => setTypeSheetOpen(false)}
        onSelectType={(type) => {
          setSelectedPassType(type);
          setCurrentStepIndex(0);
          setTypeSheetOpen(false);
        }}
      />
    </KeyboardAvoidingContainer>
  );
};

export default VisitorPassWizard;
