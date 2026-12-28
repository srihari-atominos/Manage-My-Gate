import React, { useState, useEffect, useMemo } from 'react';
import { View, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { Text } from '@/components/ui/text';
import { Amenity, MaintenanceTask } from '../../store/amenitySlice';
import { MaintenanceFlowHeader } from './MaintenanceFlowHeader';
import { MaintenanceStepIndicator, MaintenanceStepItem } from './MaintenanceStepIndicator';
import { MaintenanceFlowFooter } from './MaintenanceFlowFooter';
import { MaintenanceScopeStep } from './steps/MaintenanceScopeStep';
import { MaintenanceScheduleStep } from './steps/MaintenanceScheduleStep';
import { MaintenanceReviewStep } from './steps/MaintenanceReviewStep';
import { MaintenanceFormData } from '../MaintenanceModal';

export interface MaintenanceWizardProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (amenityId: string, formData: MaintenanceFormData) => Promise<void> | void;
  amenities: Amenity[];
  initialData?: MaintenanceTask | null;
  initialAmenityId?: string | null;
  loading?: boolean;
}

const formatLocalYmd = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const getDefaultUpcomingWindow = (now = new Date()): { dateStr: string; startTime: string; endTime: string } => {
  const nextHour = now.getHours() + 1;
  if (nextHour >= 23) {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return { dateStr: formatLocalYmd(tomorrow), startTime: '09:00', endTime: '10:00' };
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    dateStr: formatLocalYmd(now),
    startTime: `${pad(nextHour)}:00`,
    endTime: `${pad(nextHour + 1)}:00`,
  };
};

const normalizeHm = (hm: string): string | null => {
  const match = String(hm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const WIZARD_STEPS: MaintenanceStepItem[] = [
  { key: 'scope', title: 'Scope & Type', subtitle: 'Define maintenance purpose & assigned staff' },
  { key: 'schedule', title: 'Date & Time', subtitle: 'Set operating schedule and timing window' },
  { key: 'review', title: 'Review & Confirm', subtitle: 'Review specifications and confirm upkeep' },
];

export const MaintenanceWizard: React.FC<MaintenanceWizardProps> = ({
  visible,
  onClose,
  onSubmit,
  amenities,
  initialData,
  initialAmenityId,
  loading = false,
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [stepError, setStepError] = useState<string | null>(null);

  // Form State
  const [amenityId, setAmenityId] = useState<string>('');
  const [maintenanceType, setMaintenanceType] = useState<string>('CLEANING');
  const [title, setTitle] = useState<string>('');
  const [assignedStaff, setAssignedStaff] = useState<string>('Facilities Team');
  const [description, setDescription] = useState<string>('');

  // Schedule State
  const [isRecurring, setIsRecurring] = useState<boolean>(false);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [startTime, setStartTime] = useState<string>('00:00');
  const [endTime, setEndTime] = useState<string>('17:00');
  const [frequency, setFrequency] = useState<string>('WEEKLY');
  const [interval, setInterval] = useState<number>(1);
  const [occurrenceCount, setOccurrenceCount] = useState<number>(8);
  const [selectedDays, setSelectedDays] = useState<number[]>([1]);
  const [isOngoing, setIsOngoing] = useState<boolean>(true);

  // Review State
  const [autoCancelBookings, setAutoCancelBookings] = useState<boolean>(true);

  // Initialize or reset form when modal opens
  useEffect(() => {
    if (visible) {
      setCurrentStepIndex(0);
      setStepError(null);

      const targetId =
        initialAmenityId ||
        initialData?.amenityId ||
        (amenities.length > 0 ? amenities[0]._id : '');
      setAmenityId(targetId);

      const defaults = getDefaultUpcomingWindow();

      if (initialData) {
        setTitle(initialData.title || initialData.reason || '');
        setMaintenanceType(initialData.maintenanceType || 'CLEANING');
        setAssignedStaff(initialData.assignedStaff || 'Facilities Team');
        setDescription(initialData.description || '');
        setIsRecurring(Boolean(initialData.isRecurring || initialData.recurringSeriesId));
        setStartDate(initialData.startDate || defaults.dateStr);
        setEndDate(initialData.endDate || initialData.startDate || defaults.dateStr);
        setStartTime(initialData.startTime || defaults.startTime);
        setEndTime(initialData.endTime || defaults.endTime);
        setAutoCancelBookings(initialData.autoCancelBookings !== false);
        const initOccurrences = (initialData as any)?.occurrenceCount;
        if (initOccurrences && initOccurrences < 50) {
          setIsOngoing(false);
          setOccurrenceCount(initOccurrences);
        } else {
          setIsOngoing(true);
          setOccurrenceCount(8);
        }
      } else {
        setTitle('Routine Cleaning & Servicing');
        setMaintenanceType('CLEANING');
        setAssignedStaff('Facilities Team');
        setDescription('');
        setIsRecurring(false);
        setStartDate(defaults.dateStr);
        setEndDate(defaults.dateStr);
        setStartTime(defaults.startTime);
        setEndTime(defaults.endTime);
        setFrequency('WEEKLY');
        setInterval(1);
        setOccurrenceCount(8);
        setSelectedDays([1]);
        setIsOngoing(true);
        setAutoCancelBookings(true);
      }
    }
  }, [visible, initialData, initialAmenityId, amenities]);

  const selectedFacility = useMemo(() => {
    return amenities.find((a) => String(a._id) === String(amenityId));
  }, [amenities, amenityId]);

  const handleToggleDay = (day: number) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const validateStep = (index: number): boolean => {
    setStepError(null);
    if (index === 0) {
      if (!title.trim()) {
        setStepError('Please enter a maintenance title');
        return false;
      }
      if (!amenityId) {
        setStepError('Please select a target facility');
        return false;
      }
    }
    if (index === 1) {
      if (!startDate) {
        setStepError('Please select a start date');
        return false;
      }
      const normStart = normalizeHm(startTime);
      const normEnd = normalizeHm(endTime);
      if (!normStart || !normEnd) {
        setStepError('Please select valid start and end times');
        return false;
      }
      const effectiveEndDate = isRecurring ? startDate : endDate || startDate;
      if (!isRecurring && effectiveEndDate < startDate) {
        setStepError('End date cannot be earlier than start date');
        return false;
      }
      const startDt = new Date(`${startDate}T${normStart}:00`);
      const endDt = new Date(`${effectiveEndDate}T${normEnd}:00`);
      if (isNaN(startDt.getTime()) || isNaN(endDt.getTime())) {
        setStepError('Please select a valid maintenance date and time');
        return false;
      }
      if (endDt <= startDt) {
        setStepError('End time must be later than start time');
        return false;
      }
      if (startDt.getTime() < Date.now() - 2 * 60 * 1000) {
        setStepError('Maintenance start time cannot be in the past');
        return false;
      }
    }
    return true;
  };

  const handleNext = async () => {
    if (!validateStep(currentStepIndex)) return;

    if (currentStepIndex < WIZARD_STEPS.length - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    } else {
      // Final Submit
      const effectiveOccurrences = isOngoing
        ? frequency === 'DAILY'
          ? 30
          : frequency === 'WEEKLY'
          ? 52
          : frequency === 'MONTHLY'
          ? 12
          : 5
        : occurrenceCount;

      const formData: MaintenanceFormData = {
        amenityId,
        title: title.trim(),
        maintenanceType: maintenanceType as any,
        startDate,
        endDate: endDate || startDate,
        startTime,
        endTime,
        description: description.trim(),
        assignedStaff: assignedStaff.trim(),
        isRecurring,
        frequency: frequency as any,
        interval,
        occurrenceCount: effectiveOccurrences,
        selectedDays,
        dayOfMonth: 1,
        isCompleteClosure: true, // Complete facility closure is silently true in background
        autoCancelBookings,
        isOngoing,
        windows: [
          {
            id: '1',
            startDate,
            endDate: endDate || startDate,
            startTime,
            endTime,
          },
        ],
      };

      await onSubmit(amenityId, formData);
    }
  };

  const handleBack = () => {
    setStepError(null);
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  const currentStep = WIZARD_STEPS[currentStepIndex];
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === WIZARD_STEPS.length - 1;

  if (!visible) return null;

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      // Android back goes one step back; swiping the sheet down on iOS closes it.
      onRequestClose={Platform.OS === 'ios' || isFirstStep ? onClose : handleBack}
    >
      <KeyboardAvoidingContainer className="flex-1 bg-background">
        {/* Step Flow Header */}
        <MaintenanceFlowHeader
          category={selectedFacility?.category || selectedFacility?.type || 'FACILITY'}
          stepTitle={currentStep.title}
          stepSubtitle={currentStep.subtitle}
          onBack={isFirstStep ? undefined : handleBack}
          onCancel={onClose}
          canGoBack={!isFirstStep}
        />

        {/* Step Indicator */}
        <MaintenanceStepIndicator
          steps={WIZARD_STEPS}
          currentStepIndex={currentStepIndex}
        />

        {/* Wizard Step Body */}
        <View className="flex-1 px-4 pt-2">
          {stepError ? (
            <View className="mb-2.5 rounded-xl bg-destructive/10 border border-destructive/30 px-3.5 py-2.5">
              <Text className="text-xs font-semibold text-destructive">{stepError}</Text>
            </View>
          ) : null}

          {currentStep.key === 'scope' && (
            <MaintenanceScopeStep
              amenities={amenities}
              selectedAmenityId={amenityId}
              onSelectAmenity={setAmenityId}
              maintenanceType={maintenanceType}
              onSelectType={setMaintenanceType}
              title={title}
              onChangeTitle={setTitle}
              assignedStaff={assignedStaff}
              onChangeStaff={setAssignedStaff}
              description={description}
              onChangeDescription={setDescription}
              error={stepError}
              isEditing={Boolean(initialData)}
            />
          )}

          {currentStep.key === 'schedule' && (
            <MaintenanceScheduleStep
              isRecurring={isRecurring}
              onToggleRecurring={setIsRecurring}
              startDate={startDate}
              onChangeStartDate={setStartDate}
              endDate={endDate}
              onChangeEndDate={setEndDate}
              startTime={startTime}
              onChangeStartTime={setStartTime}
              endTime={endTime}
              onChangeEndTime={setEndTime}
              frequency={frequency}
              onChangeFrequency={setFrequency}
              interval={interval}
              onChangeInterval={setInterval}
              occurrenceCount={occurrenceCount}
              onChangeOccurrences={setOccurrenceCount}
              selectedDays={selectedDays}
              onToggleDay={handleToggleDay}
              isOngoing={isOngoing}
              onToggleOngoing={setIsOngoing}
            />
          )}

          {currentStep.key === 'review' && (
            <MaintenanceReviewStep
              facility={selectedFacility}
              title={title}
              maintenanceType={maintenanceType}
              assignedStaff={assignedStaff}
              description={description}
              isRecurring={isRecurring}
              startDate={startDate}
              endDate={endDate}
              startTime={startTime}
              endTime={endTime}
              frequency={frequency}
              occurrenceCount={occurrenceCount}
              selectedDays={selectedDays}
              autoCancelBookings={autoCancelBookings}
              onToggleAutoCancel={setAutoCancelBookings}
              isOngoing={isOngoing}
            />
          )}
        </View>

        {/* Step Footer */}
        <MaintenanceFlowFooter
          onBack={isFirstStep ? undefined : handleBack}
          onNext={handleNext}
          canGoBack={!isFirstStep}
          isLastStep={isLastStep}
          loading={loading}
          nextLabel={
            isLastStep
              ? initialData
                ? 'Save Changes'
                : 'Confirm & Schedule Upkeep'
              : 'Next'
          }
        />
      </KeyboardAvoidingContainer>
    </Modal>
  );
};

export default MaintenanceWizard;
