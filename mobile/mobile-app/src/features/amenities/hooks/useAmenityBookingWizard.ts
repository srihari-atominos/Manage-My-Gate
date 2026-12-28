/**
 * Resident booking wizard controller (Amenity Management V2).
 *
 * The server is the source of truth for everything bookable and payable:
 *  - windows come from /availability/daily-slots (slots, event sessions, full day,
 *    overnight check-in, loan pickup) for the facility's archetype;
 *  - the price and the payment schedule (amount due now, balance later, deposit) are
 *    fixed when the hold is created;
 *  - the amount due now is paid from the digital wallet (confirm) or online (Razorpay
 *    order → checkout → verify, where the server creates the booking). Nothing is due
 *    online for free and pay-at-gate facilities.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from '@/src/utils/safeRouter';
import { AppDispatch, RootState } from '../../../store/store';
import {
  AmenityFacility,
  AmenityResource,
  AmenityGuest,
  AmenityAvailabilityResult,
  AmenityPricingSnapshot,
  AmenityReservation,
  AmenityAccessPass,
  AmenityAmountSchedule,
} from '../types/amenityDomain.types';
import {
  checkAvailabilityThunk,
  calculatePricingThunk,
  createHoldThunk,
  releaseHoldThunk,
  confirmReservationThunk,
  fetchPassesByReservationThunk,
  resetV2BookingState,
  clearV2Errors,
} from '../store/amenityBookingSlice';
import {
  fetchWalletThunk,
  fetchWalletBalance,
  createWalletRazorpayOrder,
  verifyWalletPayment,
} from '../../wallet/store/walletSlice';
import { calculateHoldRemainingSeconds, canDisplayAmenityAccessPass } from '../utils/amenityStateHelpers';
import {
  mapHoldFormToApiPayload,
  mapPricingFormToApiPayload,
  normalizeResourceFromApi,
  normalizeReservationFromApi,
} from '../utils/amenityPayloadMappers';
import { bookingWindowEnd, isLoanFacility, isOvernightFacility, maxLoanDays } from '../utils/amenityBookingWindow';
import amenityManagementService, { generateUUID, ApiDailySlot } from '../services/amenityManagementService';
import paymentService from '../../payment/services/paymentService';
import { RazorpayCheckoutOptions } from '../../billing/components/RazorpayCheckoutModal';
import { createOperationId, buildWalletOrderKey, buildWalletVerifyKey } from '../../../utils/idempotency';
import { useTranslation } from '@/src/utils/i18n';

export type WizardStepKey =
  | 'details'
  | 'checkout'
  | 'result'
  | 'resource'
  | 'datetime'
  | 'quantity'
  | 'review'
  | 'payment';

export interface WizardStepDefinition {
  key: WizardStepKey;
  title: string;
  subtitle?: string;
}

export type BookingPaymentMethod = 'WALLET' | 'RAZORPAY';

/** Staff booking for a resident: the hold is taken in their name and nothing is charged. */
export interface BookingOnBehalfOf {
  residentId: string;
  residentName: string;
}

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function useAmenityBookingWizard(
  facility: AmenityFacility,
  options: {
    initialDate?: string;
    initialSlot?: string;
    initialStep?: string;
    initialHeadcount?: number;
    initialNotes?: string;
    payOnline?: boolean;
    onBehalfOf?: BookingOnBehalfOf | null;
  } = {}
) {
  const onBehalfOf = options.onBehalfOf || null;
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { t } = useTranslation();

  const { activeHold, v2CurrentReservation, v2AccessPasses, v2Holding, v2Confirming, v2Error } = useSelector(
    (state: RootState) => state.amenityBookings
  );
  const { balance = 0, isLoading: walletLoading = false } = useSelector((state: RootState) => state.wallet);

  const isResourceDriven = facility.archetype === 'ROOM_RESOURCE' || facility.archetype === 'INVENTORY_TOOLS';
  const partyIsQuantity = facility.archetype === 'INVENTORY_TOOLS';

  // ─── Steps ──────────────────────────────────────────────────────────────
  const steps: WizardStepDefinition[] = useMemo(() => {
    return [
      {
        key: 'details',
        title: t('amenity_booking_step_details', 'Booking Details'),
        subtitle: isOvernightFacility(facility)
          ? t('amenity_booking_step_schedule_stay', 'Check-in date and nights')
          : isLoanFacility(facility)
            ? t('amenity_booking_step_schedule_loan', 'Pickup and return')
            : t('amenity_booking_step_schedule_sub', 'Select date, time & party size'),
      },
      {
        key: 'checkout',
        title: t('amenity_booking_step_checkout', 'Review & Pay'),
        subtitle: t('amenity_booking_step_checkout_sub', 'Hold slot & confirm reservation'),
      },
      {
        key: 'result',
        title: t('amenity_booking_step_result', 'Booking Result'),
        subtitle: t('amenity_booking_step_result_sub', 'Status and access pass'),
      },
    ];
  }, [facility, t]);

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const currentStep = steps[currentStepIndex] || steps[0];

  // ─── Selections ─────────────────────────────────────────────────────────
  const [selectedResource, setSelectedResource] = useState<AmenityResource | null>(null);
  const [availableResources, setAvailableResources] = useState<AmenityResource[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState<boolean>(false);

  const [selectedDate, setSelectedDate] = useState<string>(options.initialDate || todayLocal());
  const [availableDailySlots, setAvailableDailySlots] = useState<ApiDailySlot[] | undefined>(undefined);
  // Fully booked times of the chosen day, and the ones this resident has joined the waiting list for
  const [fullDailySlots, setFullDailySlots] = useState<ApiDailySlot[]>([]);
  const [waitlistByStart, setWaitlistByStart] = useState<Record<string, { id: string; position: number | null }>>({});
  const [waitlistBusy, setWaitlistBusy] = useState<string | null>(null);
  const [waitlistMessage, setWaitlistMessage] = useState<string | null>(null);
  const [loadingDailySlots, setLoadingDailySlots] = useState<boolean>(false);
  const [selectedSlot, setSelectedSlot] = useState<ApiDailySlot | null>(null);
  const [nights, setNights] = useState<number>(1);
  const [loanDays, setLoanDays] = useState<number>(0);

  const [headcount, setHeadcount] = useState<number>(options.initialHeadcount || 1);
  const [quantity, setQuantity] = useState<number>(1);
  const [guests, setGuests] = useState<AmenityGuest[]>([]);
  const [bookingNotes, setBookingNotes] = useState<string>(options.initialNotes || '');

  const [paymentMethod, setPaymentMethod] = useState<BookingPaymentMethod>(options.payOnline ? 'RAZORPAY' : 'WALLET');
  const [isRazorpayConfigured, setIsRazorpayConfigured] = useState<boolean>(true);

  const [availabilityResult, setAvailabilityResult] = useState<AmenityAvailabilityResult | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState<boolean>(false);
  const [pricingSnapshot, setPricingSnapshot] = useState<AmenityPricingSnapshot | null>(null);
  const [calculatingPricing, setCalculatingPricing] = useState<boolean>(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [paying, setPaying] = useState<boolean>(false);

  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [isTopUpOpen, setIsTopUpOpen] = useState<boolean>(false);
  const [isRazorpayOpen, setIsRazorpayOpen] = useState<boolean>(false);
  const [razorpayOptions, setRazorpayOptions] = useState<RazorpayCheckoutOptions | null>(null);
  const [gatewayReservation, setGatewayReservation] = useState<AmenityReservation | null>(null);
  const operationIdRef = useRef<string>(createOperationId());

  useEffect(() => {
    let active = true;
    paymentService
      .getGatewayStatus()
      .then((res: any) => {
        const data = res?.data || res;
        if (active) setIsRazorpayConfigured(Boolean(data?.isConfigured ?? data === true));
      })
      .catch(() => active && setIsRazorpayConfigured(false));
    return () => {
      active = false;
    };
  }, []);

  // ─── Hold countdown ─────────────────────────────────────────────────────
  const [holdRemainingSeconds, setHoldRemainingSeconds] = useState<number>(0);
  useEffect(() => {
    if (!activeHold?.expiresAt) {
      setHoldRemainingSeconds(0);
      return;
    }
    const tick = () => setHoldRemainingSeconds(calculateHoldRemainingSeconds(activeHold.expiresAt));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [activeHold?.expiresAt]);
  const isHoldExpired = useMemo(() => !!activeHold && holdRemainingSeconds <= 0, [activeHold, holdRemainingSeconds]);

  // ─── Resources (rooms / items) ──────────────────────────────────────────
  useEffect(() => {
    if (!isResourceDriven || !facility?._id) return;
    let mounted = true;
    setResourcesLoading(true);
    amenityManagementService
      .getResources({ facilityId: String(facility._id) })
      .then((res) => {
        if (!mounted) return;
        const payload: any = res?.data;
        const list: any[] = Array.isArray(payload) ? payload : payload?.data || payload?.items || [];
        const normalized = list.map((r: any) => normalizeResourceFromApi(r)).filter((r) => r.isActive !== false);
        setAvailableResources(normalized);
        if (normalized.length === 1) setSelectedResource((prev) => prev || normalized[0]);
      })
      .catch(() => mounted && setAvailableResources([]))
      .finally(() => mounted && setResourcesLoading(false));
    return () => {
      mounted = false;
    };
  }, [facility?._id, isResourceDriven]);

  // ─── Bookable windows for the selected day ──────────────────────────────
  const fetchDailySlots = useCallback(
    async (date: string, resourceId?: string) => {
      if (!facility._id || !date) return;
      setLoadingDailySlots(true);
      try {
        const res = await amenityManagementService.getDailySlots({
          facilityId: facility._id,
          date,
          resourceId,
          headcount: partyIsQuantity ? 1 : headcount,
          quantity: partyIsQuantity ? quantity : 1,
          includeFull: true,
        });
        const slots: ApiDailySlot[] = (res?.data as any)?.slots || (res as any)?.slots || [];
        setAvailableDailySlots(slots);
        setFullDailySlots(((res?.data as any)?.fullSlots || (res as any)?.fullSlots || []) as ApiDailySlot[]);
        const initialSlot = options.initialSlot?.trim();
        const matchingSlot = initialSlot
          ? slots.find(
              (s) =>
                s.start === initialSlot ||
                s.startUtc === initialSlot ||
                `${s.start} - ${s.end}`.includes(initialSlot) ||
                s.start.startsWith(initialSlot) ||
                (s.label && s.label.toLowerCase().includes(initialSlot.toLowerCase()))
            )
          : null;
        setSelectedSlot((prev) => (matchingSlot || (prev && slots.some((s) => s.startUtc === prev.startUtc) ? prev : slots[0] || null)));
      } catch {
        setAvailableDailySlots([]);
        setFullDailySlots([]);
        setSelectedSlot(null);
      } finally {
        setLoadingDailySlots(false);
      }
    },
    [facility._id, partyIsQuantity, headcount, quantity]
  );

  // Queue for a fully booked time; the server tells us when it opens up
  const joinWaitlistFor = useCallback(
    async (slot: ApiDailySlot) => {
      setWaitlistBusy(slot.startUtc);
      setWaitlistMessage(null);
      try {
        const res: any = await amenityManagementService.joinWaitlist({
          facilityId: facility._id,
          resourceId: selectedResource?._id,
          startDateTime: slot.startUtc,
          endDateTime: slot.endUtc,
          headcount: partyIsQuantity ? 1 : headcount,
          quantity: partyIsQuantity ? quantity : 1,
        });
        const entry = res?.data || res;
        setWaitlistByStart((prev) => ({ ...prev, [slot.startUtc]: { id: entry?.id || entry?._id, position: entry?.position ?? null } }));
        setWaitlistMessage(t('amenity_waitlist_joined', "You're on the waiting list. We'll notify you if this time opens up."));
      } catch (err: any) {
        setWaitlistMessage(err?.message || t('amenity_waitlist_failed', 'Could not join the waiting list.'));
      } finally {
        setWaitlistBusy(null);
      }
    },
    [facility._id, selectedResource?._id, partyIsQuantity, headcount, quantity, t]
  );

  const leaveWaitlistFor = useCallback(async (slot: ApiDailySlot) => {
    const entry = waitlistByStart[slot.startUtc];
    if (!entry?.id) return;
    setWaitlistBusy(slot.startUtc);
    try {
      await amenityManagementService.leaveWaitlist(entry.id);
      setWaitlistByStart((prev) => {
        const next = { ...prev };
        delete next[slot.startUtc];
        return next;
      });
      setWaitlistMessage(null);
    } catch (err: any) {
      setWaitlistMessage(err?.message || t('amenity_waitlist_failed', 'Could not update the waiting list.'));
    } finally {
      setWaitlistBusy(null);
    }
  }, [waitlistByStart, t]);

  useEffect(() => {
    if (isResourceDriven && !selectedResource) return;
    fetchDailySlots(selectedDate, selectedResource?._id);
  }, [fetchDailySlots, selectedDate, selectedResource?._id, isResourceDriven, selectedResource]);

  useEffect(() => {
    dispatch(fetchWalletThunk());
  }, [dispatch]);

  useEffect(() => {
    setStepError(null);
    dispatch(clearV2Errors());
  }, [currentStepIndex, dispatch]);

  // ─── Requested window (UTC) ─────────────────────────────────────────────
  const startUtcIso = selectedSlot?.startUtc || '';
  const endUtcIso = useMemo(
    () => (selectedSlot ? bookingWindowEnd(facility, selectedSlot, { nights, loanDays }) : ''),
    [facility, selectedSlot, nights, loanDays]
  );

  const selectWindow = useCallback((slot: ApiDailySlot) => {
    setSelectedSlot(slot);
    setAvailabilityResult(null);
  }, []);

  // ─── Availability & price ───────────────────────────────────────────────
  const handleEvaluateAvailability = useCallback(async (): Promise<boolean> => {
    if (!startUtcIso || !endUtcIso) {
      setStepError(t('amenity_booking_err_pick_window', 'Please choose a time to continue.'));
      return false;
    }
    setCheckingAvailability(true);
    setStepError(null);
    try {
      const res = await dispatch(
        checkAvailabilityThunk({
          facilityId: facility._id,
          resourceId: selectedResource?._id,
          startDateTime: startUtcIso,
          endDateTime: endUtcIso,
          requestedQuantity: partyIsQuantity ? quantity : headcount,
          headcount: partyIsQuantity ? 1 : headcount,
          quantity: partyIsQuantity ? quantity : 1,
        } as any)
      ).unwrap();
      setAvailabilityResult(res);
      if (!res.available) {
        setStepError(res.reason || t('amenity_booking_err_unavailable', 'This time is not available.'));
        return false;
      }
      return true;
    } catch (err: any) {
      setStepError(err?.message || t('amenity_booking_err_availability', 'Could not check availability. Please try again.'));
      return false;
    } finally {
      setCheckingAvailability(false);
    }
  }, [dispatch, facility._id, selectedResource?._id, startUtcIso, endUtcIso, partyIsQuantity, quantity, headcount, t]);

  const handleFetchAuthoritativePricing = useCallback(async (): Promise<boolean> => {
    if (!startUtcIso || !endUtcIso) return false;
    setCalculatingPricing(true);
    try {
      const quote = await dispatch(
        calculatePricingThunk(
          mapPricingFormToApiPayload({ facilityId: facility._id, startDateTime: startUtcIso, endDateTime: endUtcIso, headcount, quantity })
        )
      ).unwrap();
      setPricingSnapshot(quote);
      return true;
    } catch (err: any) {
      setStepError(err?.message || t('amenity_booking_err_price', 'Could not get the price. Please try again.'));
      return false;
    } finally {
      setCalculatingPricing(false);
    }
  }, [dispatch, facility._id, startUtcIso, endUtcIso, headcount, quantity, t]);


  // ─── Step progression ───────────────────────────────────────────────────
  const validateCurrentStep = useCallback(async (): Promise<boolean> => {
    switch (currentStep.key) {
      case 'details': {
        if (isResourceDriven && !selectedResource) {
          setStepError(t('amenity_booking_err_pick_resource', 'Please select an item or room to continue.'));
          return false;
        }
        if (!selectedSlot) {
          setStepError(t('amenity_booking_err_pick_window', 'Please choose a time to continue.'));
          return false;
        }
        const n = partyIsQuantity ? quantity : headcount;
        if (n < 1) {
          setStepError(t('amenity_booking_err_min_one', 'Enter at least 1.'));
          return false;
        }
        return handleEvaluateAvailability();
      }
      case 'resource':
        if (!selectedResource) {
          setStepError(t('amenity_booking_err_pick_resource', 'Please select an item or room to continue.'));
          return false;
        }
        return true;
      case 'datetime':
        if (!selectedSlot) {
          setStepError(t('amenity_booking_err_pick_window', 'Please choose a time to continue.'));
          return false;
        }
        return handleEvaluateAvailability();
      case 'quantity': {
        const n = partyIsQuantity ? quantity : headcount;
        if (n < 1) {
          setStepError(t('amenity_booking_err_min_one', 'Enter at least 1.'));
          return false;
        }
        return handleEvaluateAvailability();
      }
      default:
        return true;
    }
  }, [currentStep.key, isResourceDriven, selectedResource, selectedSlot, partyIsQuantity, quantity, headcount, handleEvaluateAvailability, t]);

  const handleCreateHold = useCallback(async () => {
    setStepError(null);
    try {
      const payload = mapHoldFormToApiPayload({
        facilityId: facility._id,
        resourceId: selectedResource?._id,
        slotSelection: {
          slotId: selectedSlot?.startUtc || 'window',
          date: selectedDate,
          startTime: selectedSlot?.start || '',
          endTime: selectedSlot?.end || '',
          utcStartDateTime: startUtcIso,
          utcEndDateTime: endUtcIso,
        },
        headcount: partyIsQuantity ? 1 : headcount,
        quantity: partyIsQuantity ? quantity : 1,
        holdType: 'STANDARD',
      });
      if (onBehalfOf) (payload as any).residentId = onBehalfOf.residentId;
      return await dispatch(createHoldThunk({ payload, idempotencyKey: generateUUID() })).unwrap();
    } catch (err: any) {
      setStepError(err?.message || t('amenity_booking_err_hold', 'Could not hold this time. Please pick another.'));
      throw err;
    }
  }, [dispatch, facility._id, selectedResource?._id, selectedSlot, selectedDate, startUtcIso, endUtcIso, partyIsQuantity, headcount, quantity, t, onBehalfOf]);

  // ─── Auto-Advance to Hold & Payment if deep-linked with payOnline / payment step ───
  const autoNavigatedRef = useRef<boolean>(false);
  useEffect(() => {
    const isPaymentRequested = options.initialStep === 'payment' || options.initialStep === 'checkout' || options.payOnline;
    if (!isPaymentRequested) return;

    const pIdx = steps.findIndex((s) => s.key === 'checkout' || s.key === 'payment');
    if (pIdx === -1) return;

    if (activeHold) {
      if (currentStepIndex !== pIdx) {
        setCurrentStepIndex(pIdx);
      }
      return;
    }

    if (selectedSlot && !autoNavigatedRef.current) {
      autoNavigatedRef.current = true;
      (async () => {
        try {
          await handleFetchAuthoritativePricing();
          await handleCreateHold();
          setCurrentStepIndex(pIdx);
        } catch (err) {
          console.warn('[useAmenityBookingWizard] auto-advance to payment failed:', err);
        }
      })();
    }
  }, [options.initialStep, options.payOnline, selectedSlot, activeHold, handleFetchAuthoritativePricing, handleCreateHold, steps, currentStepIndex]);

  const handleNext = useCallback(async () => {
    if (!(await validateCurrentStep())) return;
    const nextIndex = currentStepIndex + 1;
    if (nextIndex >= steps.length) return;
    const nextKey = steps[nextIndex].key;

    if (nextKey === 'checkout') {
      try {
        await handleFetchAuthoritativePricing();
      } catch (e) {
        console.warn('[handleNext] pricing warning:', e);
      }
      if (!activeHold) {
        try {
          await handleCreateHold();
        } catch {
          // Nothing is held, so there is nothing to pay for: stay here, where the reason is shown.
          return;
        }
      }
    } else if (nextKey === 'review') {
      if (!(await handleFetchAuthoritativePricing())) return;
    } else if (currentStep.key === 'review' && nextKey === 'payment' && !activeHold) {
      try {
        await handleCreateHold();
      } catch {
        return;
      }
    }
    setCurrentStepIndex(nextIndex);
  }, [validateCurrentStep, currentStepIndex, steps, currentStep.key, handleFetchAuthoritativePricing, activeHold, handleCreateHold]);

  const handleBack = useCallback(() => {
    if (currentStepIndex === 0) {
      router.back();
      return;
    }
    if ((currentStep.key === 'payment' || currentStep.key === 'checkout') && activeHold && !isHoldExpired) {
      setIsCancelModalOpen(true);
      return;
    }
    setCurrentStepIndex(currentStepIndex - 1);
  }, [currentStepIndex, currentStep.key, activeHold, isHoldExpired, router]);

  const handleReleaseHoldAndExit = useCallback(async () => {
    if (activeHold?._id) {
      try {
        await dispatch(releaseHoldThunk(activeHold._id)).unwrap();
      } catch {
        // The hold also lapses on its own when its time runs out.
      }
    }
    dispatch(resetV2BookingState());
    setIsCancelModalOpen(false);
    router.back();
  }, [activeHold?._id, dispatch, router]);

  // ─── Payment ────────────────────────────────────────────────────────────
  const amountSchedule: AmenityAmountSchedule | null = activeHold?.amountSchedule || null;
  const dueNow = Number(amountSchedule?.dueNowAmount ?? 0);

  // When amount is due and wallet balance is insufficient, default to Online Payment (Razorpay / UPI / Cards)
  useEffect(() => {
    if (dueNow > 0 && balance < dueNow && isRazorpayConfigured !== false) {
      setPaymentMethod('RAZORPAY');
    }
  }, [dueNow, balance, isRazorpayConfigured]);
  const currency = pricingSnapshot?.currency || activeHold?.pricingSnapshot?.currency || 'INR';

  const goToResult = useCallback(() => {
    const idx = steps.findIndex((s) => s.key === 'result');
    if (idx >= 0) setCurrentStepIndex(idx);
  }, [steps]);

  const confirmHold = useCallback(
    async (method?: BookingPaymentMethod | 'WAIVED') => {
      if (!activeHold?._id) return;
      const payload: Record<string, any> = { holdId: activeHold._id, notes: bookingNotes || undefined };
      if (method) payload.paymentMethod = method;
      const result = await dispatch(
        confirmReservationThunk({ payload: payload as any, idempotencyKey: `amenity-cfm-${activeHold._id}-${method || 'NONE'}` })
      ).unwrap();
      if (canDisplayAmenityAccessPass(result.reservation)) {
        dispatch(fetchPassesByReservationThunk(result.reservation._id));
      }
      dispatch(fetchWalletBalance());
      goToResult();
    },
    [activeHold?._id, bookingNotes, dispatch, goToResult]
  );

  const handleLaunchRazorpay = useCallback(async () => {
    if (!activeHold?._id) return;
    const response = await amenityManagementService.createReservationPaymentOrder({ holdId: activeHold._id });
    const order: any = response.data;
    if (order?.alreadyVerified) {
      // A replayed checkout that was already captured: the booking already exists.
      await confirmHold('RAZORPAY');
      return;
    }
    if (!order?.paymentId || !order?.orderId || !order?.razorpayKeyId) {
      throw new Error(t('amenity_booking_err_gateway', 'The payment gateway did not return a valid checkout.'));
    }
    setRazorpayOptions({
      paymentId: order.paymentId,
      orderId: order.orderId,
      razorpayKeyId: order.razorpayKeyId,
      amount: Number(order.amount || 0),
      currency: order.currency || 'INR',
      description: `${t('amenity_booking_payment_for', 'Amenity booking')}: ${facility.name}`,
    });
    setIsRazorpayOpen(true);
  }, [activeHold?._id, confirmHold, facility.name, t]);

  /** Single CTA: confirm (nothing due online), pay from wallet, or open online checkout. */
  const handleConfirmReservation = useCallback(async () => {
    if (!activeHold?._id) {
      setStepError(t('amenity_booking_err_no_hold', 'Your hold is no longer active. Please choose a time again.'));
      return;
    }
    if (isHoldExpired) {
      setStepError(t('amenity_booking_err_hold_expired', 'Your hold has expired. Please choose a new time.'));
      return;
    }
    setStepError(null);
    setPaying(true);
    try {
      if (onBehalfOf) {
        await confirmHold('WAIVED');
      } else if (dueNow <= 0) {
        await confirmHold();
      } else if (paymentMethod === 'RAZORPAY') {
        await handleLaunchRazorpay();
      } else if (balance < dueNow) {
        setStepError(
          t('amenity_booking_err_low_balance', 'Your wallet balance ({balance}) is less than the amount due now ({due}). Please top up.', {
            balance,
            due: dueNow,
          })
        );
        setIsTopUpOpen(true);
      } else {
        await confirmHold('WALLET');
      }
    } catch (err: any) {
      setStepError(err?.message || t('amenity_booking_err_confirm', 'Could not confirm the booking. Please try again.'));
    } finally {
      setPaying(false);
    }
  }, [activeHold?._id, isHoldExpired, dueNow, paymentMethod, balance, confirmHold, handleLaunchRazorpay, onBehalfOf, t]);

  const handleRazorpaySuccess = useCallback(
    async (payload: any) => {
      setIsRazorpayOpen(false);
      const isWalletTopUp = (razorpayOptions as any)?.isWalletTopUp;
      const paymentId = payload?.paymentId || razorpayOptions?.paymentId;
      const orderId = payload?.orderId || payload?.razorpayOrderId || razorpayOptions?.orderId;
      const razorpayPaymentId = payload?.razorpayPaymentId || payload?.razorpay_payment_id;
      const razorpaySignature = payload?.razorpaySignature || payload?.razorpay_signature;

      if (isWalletTopUp) {
        try {
          await dispatch(
            verifyWalletPayment({
              paymentData: { ...payload, paymentId, orderId, razorpayPaymentId, razorpaySignature, amount: razorpayOptions?.amount },
              idempotencyKey: paymentId && orderId ? buildWalletVerifyKey(paymentId, orderId) : undefined,
            })
          ).unwrap();
          await dispatch(fetchWalletBalance());
          setStepError(null);
        } catch (err: any) {
          setStepError(err?.message || t('amenity_booking_err_topup_verify', 'Wallet top-up could not be verified.'));
        }
        return;
      }

      setPaying(true);
      setStepError(null);
      try {
        const res = await amenityManagementService.verifyReservationPayment({
          paymentId,
          orderId,
          razorpayPaymentId,
          razorpaySignature,
        });
        const data: any = res.data;
        if (!data?.fulfilled || !data?.reservation) {
          setStepError(
            t('amenity_booking_err_late_payment', 'Your payment arrived after the hold ended, so it is being refunded to your card. Please book again.')
          );
          return;
        }
        const reservation = normalizeReservationFromApi(data.reservation);
        setGatewayReservation(reservation);
        dispatch(fetchPassesByReservationThunk(reservation._id));
        dispatch(resetV2BookingState());
        goToResult();
      } catch (err: any) {
        setStepError(err?.message || t('amenity_booking_err_verify', 'Your payment could not be verified. Check My Bookings before paying again.'));
      } finally {
        setPaying(false);
      }
    },
    [dispatch, razorpayOptions, goToResult, t]
  );

  const handleRazorpayDismiss = useCallback(() => {
    setIsRazorpayOpen(false);
    setRazorpayOptions(null);
  }, []);

  const handleTopUpSubmit = useCallback(
    async (amount: number) => {
      if (amount <= 0) return;
      setIsTopUpOpen(false);
      try {
        const orderData: any = await dispatch(
          createWalletRazorpayOrder({ amount, idempotencyKey: buildWalletOrderKey('amenity-topup', amount, operationIdRef.current) })
        ).unwrap();
        setRazorpayOptions({
          razorpayKeyId: orderData?.razorpayKeyId || orderData?.keyId || orderData?.key || '',
          orderId: orderData?.orderId || orderData?.id || '',
          paymentId: orderData?.paymentId || '',
          amount,
          currency: orderData?.currency || 'INR',
          description: t('amenity_booking_topup_desc', 'Digital wallet top-up'),
          isWalletTopUp: true,
        });
        setIsRazorpayOpen(true);
      } catch (err: any) {
        setStepError(err?.message || t('amenity_booking_err_topup', 'Could not start the wallet top-up.'));
      }
    },
    [dispatch, t]
  );

  const handleRestartBooking = useCallback(async () => {
    // Give the held time back first, otherwise the resident's own hold blocks picking it again.
    if (activeHold?._id && !isHoldExpired) {
      try {
        await dispatch(releaseHoldThunk(activeHold._id)).unwrap();
      } catch {
        // The hold also lapses on its own when its time runs out.
      }
    }
    operationIdRef.current = createOperationId();
    setGatewayReservation(null);
    setRazorpayOptions(null);
    setAvailabilityResult(null);
    dispatch(resetV2BookingState());
    setCurrentStepIndex(0);
    setStepError(null);
  }, [activeHold?._id, isHoldExpired, dispatch]);

  const displayReservation = gatewayReservation || v2CurrentReservation;
  const displayPasses: AmenityAccessPass[] = v2AccessPasses;
  const isPassEligible = useMemo(
    () => canDisplayAmenityAccessPass(displayReservation) && displayPasses.length > 0,
    [displayReservation, displayPasses]
  );

  return {
    onBehalfOf,
    facility,
    steps,
    currentStepIndex,
    currentStep,
    isFirstStep: currentStepIndex === 0,
    isLastStep: currentStepIndex === steps.length - 1,

    // Selections
    selectedResource,
    setSelectedResource,
    availableResources,
    resourcesLoading,
    selectedDate,
    setSelectedDate,
    availableDailySlots,
    fullDailySlots,
    waitlistByStart,
    waitlistBusy,
    waitlistMessage,
    joinWaitlistFor,
    leaveWaitlistFor,
    loadingDailySlots,
    fetchDailySlots,
    selectedSlot,
    selectWindow,
    nights,
    setNights,
    loanDays,
    setLoanDays,
    maxLoanDays: maxLoanDays(facility),
    startUtcIso,
    endUtcIso,
    headcount,
    setHeadcount,
    quantity,
    setQuantity,
    guests,
    setGuests,
    bookingNotes,
    setBookingNotes,
    paymentMethod,
    setPaymentMethod,

    // Feedback
    availabilityResult,
    checkingAvailability,
    pricingSnapshot,
    calculatingPricing,
    stepError,
    setStepError,

    // Hold, payment & result
    activeHold,
    amountSchedule,
    dueNow,
    currency,
    holdRemainingSeconds,
    isHoldExpired,
    v2Holding,
    v2Confirming: v2Confirming || paying,
    v2CurrentReservation: displayReservation,
    v2AccessPasses: displayPasses,
    v2Error,
    isPassEligible,

    // Modals & gateway
    isCancelModalOpen,
    setIsCancelModalOpen,
    isTopUpOpen,
    setIsTopUpOpen,
    isRazorpayOpen,
    setIsRazorpayOpen,
    razorpayOptions,
    isRazorpayConfigured,
    balance,
    walletLoading,

    // Handlers
    handleNext,
    handleBack,
    handleEvaluateAvailability,
    handleFetchAuthoritativePricing,
    handleCreateHold,
    handleReleaseHoldAndExit,
    handleConfirmReservation,
    handleLaunchRazorpay: handleConfirmReservation,
    handleRazorpaySuccess,
    handleRazorpayDismiss,
    handleTopUpSubmit,
    handleRestartBooking,
  };
}

export default useAmenityBookingWizard;
