import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, View } from 'react-native';
import { Building2, CalendarDays, ChevronRight, CircleAlert, IdCard } from 'lucide-react-native';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { TextInput } from '@/components/forms/TextInput';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { useKeyboard } from '@/components/layout/useKeyboard';
import { ActionBar } from '@/components/ui/ActionBar';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useSelector } from 'react-redux';
import { selectActiveOrgId } from '@/src/features/auth/store/authSelectors';
import { AdminVillaFilterSheet } from '@/src/features/visitor/components/admin/AdminVillaFilterSheet';
import { AadhaarNumberInput } from '@/src/features/visitor/components/shared/AadhaarNumberInput';
import { EntryDaysField } from '@/src/features/visitor/components/shared/EntryDaysField';
import { useGateFlats } from '@/src/features/visitor/hooks/useGateFlats';
import { useSendWalkIn } from '@/src/features/visitor/hooks/useSendWalkIn';
import { useVisitorPass } from '@/src/features/visitor/hooks/useVisitorPass';
import { useOfflineGate } from '@/src/features/visitor/offline/useOfflineGate';
import type { PassTypeKey } from '@/src/features/visitor/mocks/visitorMocks';
import {
  CAB_COMPANIES,
  CAB_VEHICLES,
  DELIVERY_PARTNERS,
  DROP_OFF_LABELS,
  EMPTY_WALK_IN,
  MESSAGES,
  OTHER,
  PASS_TYPE_LABELS,
  PURPOSES,
  SERVICES,
  VEHICLES,
  checkWalkIn,
  hasVehicle,
  plateIsRequired,
  walkInFrom,
  withType,
  type DropOff,
  type WalkInErrors,
  type WalkInField,
  type WalkInValues,
} from '@/src/features/visitor/utils/walkInTypes';
import { toLocalDateKey } from '@/src/features/visitor/utils/localDate';
import { useTranslation } from '@/src/utils/i18n';
import { localeFor } from '@/src/utils/i18n/locale';
import { IdCardPhotos } from './IdCardPhotos';
import { PassDurationField } from './PassDurationField';
import { VisitorPhotoCapture, type VisitorPhotoFile } from './VisitorPhotoCapture';
import { WalkInDestinationChips, type SelectedWalkInDestination } from './WalkInDestinationChips';

const options = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
const PASS_TYPES = (Object.keys(PASS_TYPE_LABELS) as PassTypeKey[]).map((value) => ({ value, label: PASS_TYPE_LABELS[value] }));

/** Guards type standing up, often one-handed: a taller field with larger text. */
const EASY_FIELD = { className: 'min-h-16', inputClassName: 'text-base', labelClassName: 'text-sm leading-6' };

/** One page for every unexpected visitor; the pass type decides what it asks. `onDone` runs once the request is sent or saved. */
export function WalkInForm({ onDone }: { onDone: () => void }) {
  const { t, language } = useTranslation();
  const orgId = useSelector(selectActiveOrgId);
  const { flats } = useGateFlats(orgId);
  const { walkInSettings, loadWalkInSettings } = useVisitorPass();
  const { isOffline } = useOfflineGate(orgId);
  const { send, sending } = useSendWalkIn();
  const maxFlats = walkInSettings?.maxDestinations || 1;

  const [destinations, setDestinations] = useState<SelectedWalkInDestination[]>([]);
  const [flatSheetOpen, setFlatSheetOpen] = useState(false);
  const [values, setValues] = useState<WalkInValues>(EMPTY_WALK_IN);
  const [photo, setPhoto] = useState<VisitorPhotoFile | null>(null);
  const [errors, setErrors] = useState<WalkInErrors & { flat?: boolean }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const busy = useRef(false);
  const { keyboardShown } = useKeyboard();
  const { type } = values;

  useEffect(() => {
    void loadWalkInSettings();
  }, [loadWalkInSettings]);

  const fixed = (...fields: (WalkInField | 'flat')[]) =>
    setErrors((prev) =>
      fields.some((field) => prev[field]) ? { ...prev, ...Object.fromEntries(fields.map((field) => [field, undefined])) } : prev
    );
  const set = (change: Partial<WalkInValues>, ...fields: WalkInField[]) => {
    setValues((prev) => ({ ...prev, ...change }));
    fixed(...fields);
  };
  const errorOf = (field: WalkInField) => {
    const key = errors[field];
    return key ? t(MESSAGES[key][0], MESSAGES[key][1]) : undefined;
  };

  const submit = async () => {
    const found = { ...checkWalkIn(values), ...(destinations.length === 0 ? { flat: true } : {}) };
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFailure(t('gate_fill_marked', 'Fill in the marked fields.'));
      return;
    }
    // A second tap can land before the button is drawn as busy, and the server would ask the flat twice.
    if (busy.current) return;
    busy.current = true;
    setFailure(null);
    const result = await send({ ...walkInFrom(values), destinations, photo }).catch(() => ({
      ok: false as const,
      message: t('gate_send_failed', 'Failed to send request.'),
    }));
    busy.current = false;
    if (!result.ok) {
      setFailure(result.message);
      return;
    }
    if (result.saved) {
      Alert.alert(
        t('guard_offline', 'Offline'),
        t('gate_saved_wait', 'Saved, will send. Keep the visitor at the gate until the flat approves.')
      );
    }
    onDone();
  };

  /** A list whose last entry, "Other", opens a field for the guard's own words. */
  const choice = (
    field: WalkInField & ('vehicle' | 'purpose' | 'company' | 'partner' | 'service'),
    label: string,
    list: readonly string[],
    maxLength: number,
    required = true
  ) => {
    const value = values[field];
    const isOther = value.pick === OTHER;
    return (
      <>
        <DropdownSelect
          large
          label={label}
          required={required}
          searchable={false}
          placeholder="Select"
          options={options(list)}
          value={value.pick}
          onValueChange={(pick) => set({ [field]: { ...value, pick } }, field, 'plate')}
          error={isOther ? undefined : errorOf(field)}
        />
        {isOther ? (
          <TextInput
            {...EASY_FIELD}
            label={t('gate_write_other', 'Write what it is')}
            required
            value={value.other}
            onChangeText={(other) => set({ [field]: { ...value, other } }, field)}
            maxLength={maxLength}
            error={errorOf(field)}
            testID={`walkin-${field}-other`}
          />
        ) : null}
      </>
    );
  };

  const nameField = (label: string, required = true) => (
    <TextInput
      {...EASY_FIELD}
      label={label}
      required={required}
      value={values.name}
      onChangeText={(name) => set({ name }, 'name')}
      error={errorOf('name')}
      autoCapitalize="words"
      testID="walkin-name"
    />
  );
  const phoneField = (label: string, required = true) => (
    <PhoneInput
      {...EASY_FIELD}
      label={label}
      required={required}
      value={values.phone}
      onChangeText={(phone) => set({ phone }, 'phone')}
      error={errorOf('phone')}
      testID="walkin-phone"
    />
  );
  const vehicleFields = (list: readonly string[], required = true) => (
    <>
      {choice('vehicle', required ? 'Vehicle type' : 'Vehicle type (optional)', list, 40, required)}
      {hasVehicle(values) ? (
        <TextInput
          {...EASY_FIELD}
          label={plateIsRequired(values) ? t('gate_vehicle_no', 'Vehicle number') : t('gate_vehicle_number', 'Vehicle number (optional)')}
          required={plateIsRequired(values)}
          value={values.plate}
          onChangeText={(plate) => set({ plate }, 'plate')}
          placeholder="KA 01 AB 1234"
          autoCapitalize="characters"
          error={errorOf('plate')}
        />
      ) : null}
    </>
  );

  const visitFields = (
    <>
      {nameField(t('gate_full_name', 'Visitor full name'))}
      {phoneField(t('gate_phone', 'Phone number'))}
      {type === 'GROUP' ? (
        <TextInput
          {...EASY_FIELD}
          label={t('gate_people', 'Number of people')}
          required
          value={values.people}
          onChangeText={(people) => set({ people: people.replace(/\D/g, '') }, 'people')}
          keyboardType="number-pad"
          maxLength={3}
          error={errorOf('people')}
          testID="walkin-people"
        />
      ) : null}
      {vehicleFields(VEHICLES)}
      {choice('purpose', 'Purpose of visit', PURPOSES, 100)}
      <AadhaarNumberInput
        {...EASY_FIELD}
        label={t('gate_aadhaar_optional', 'Aadhaar number (optional)')}
        value={values.aadhaar}
        onChangeText={(aadhaar) => set({ aadhaar }, 'aadhaar')}
        error={errorOf('aadhaar')}
      />
    </>
  );
  const fieldsOf: Record<PassTypeKey, React.ReactNode> = {
    GUEST: visitFields,
    GROUP: visitFields,
    CAB: (
      <>
        {choice('company', 'Cab company', CAB_COMPANIES, 60)}
        {vehicleFields(CAB_VEHICLES)}
        {nameField(t('gate_driver_name', 'Driver name'))}
        {phoneField(t('gate_driver_phone', 'Driver phone number'))}
      </>
    ),
    DELIVERY: (
      <>
        {choice('partner', 'Delivery partner', DELIVERY_PARTNERS, 60)}
        <View className="gap-2">
          <Text skipTranslate className="text-sm leading-6 font-semibold text-foreground">
            {t('gate_deliver_to', 'Deliver to')}
            <Text skipTranslate className="text-sm leading-6 font-semibold text-danger"> *</Text>
          </Text>
          <View className="flex-row gap-3" accessibilityRole="radiogroup">
            {(Object.keys(DROP_OFF_LABELS) as DropOff[]).map((dropOff) => {
              const selected = values.dropOff === dropOff;
              return (
                <Pressable
                  key={dropOff}
                  onPress={() => set({ dropOff }, 'dropOff')}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  className={cn(
                    'min-h-16 flex-1 items-center justify-center rounded-2xl border bg-card px-3 py-2 active:bg-muted',
                    selected ? 'border-primary bg-primary/10' : errors.dropOff ? 'border-danger' : 'border-input'
                  )}
                >
                  <Text className={cn('text-center text-base leading-7 font-semibold', selected ? 'text-primary-ink' : 'text-foreground')}>
                    {DROP_OFF_LABELS[dropOff]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {errors.dropOff ? (
            <Text skipTranslate className="text-xs leading-5 font-medium text-danger">{errorOf('dropOff')}</Text>
          ) : null}
        </View>
        <TextInput
          {...EASY_FIELD}
          label={t('gate_order_number', 'Order number (optional)')}
          value={values.orderNumber}
          onChangeText={(orderNumber) => set({ orderNumber })}
          maxLength={60}
          autoCapitalize="characters"
        />
        {nameField(t('gate_delivery_name', 'Delivery person name (optional)'), false)}
        {phoneField(t('gate_phone_optional', 'Phone number (optional)'), false)}
        {vehicleFields(VEHICLES, false)}
      </>
    ),
    SERVICE: (
      <>
        {choice('service', 'Service category', SERVICES, 60)}
        {nameField(t('gate_staff_name', 'Staff full name'))}
        {phoneField(t('gate_phone', 'Phone number'))}
        <TextInput
          {...EASY_FIELD}
          label={t('gate_agency_name', 'Agency name (optional)')}
          value={values.agencyName}
          onChangeText={(agencyName) => set({ agencyName })}
          maxLength={100}
          autoCapitalize="words"
        />
        <PhoneInput
          {...EASY_FIELD}
          label={t('gate_agency_phone', 'Agency phone number (optional)')}
          value={values.agencyPhone}
          onChangeText={(agencyPhone) => set({ agencyPhone }, 'agencyPhone')}
          error={errorOf('agencyPhone')}
          testID="walkin-agency-phone"
        />
        <IdCardPhotos
          front={values.cardFront}
          back={values.cardBack}
          disabled={sending}
          onChange={(side, card) => set(side === 'front' ? { cardFront: card } : { cardBack: card })}
        />
      </>
    ),
  };

  return (
    <View className="min-h-0 flex-1">
      <KeyboardAwareScrollView
        // Leaves the next field in sight while typing.
        extraScrollHeight={96}
        className="min-h-0 flex-1"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32, gap: 24 }}
      >
        <DropdownSelect
          large
          label="Pass type"
          required
          searchable={false}
          options={PASS_TYPES}
          value={type}
          onValueChange={(next) => {
            setValues((prev) => withType(prev, next as PassTypeKey));
            setErrors({});
            setFailure(null);
          }}
        />
        <View className="gap-2">
          <Text skipTranslate className="text-sm leading-6 font-semibold text-foreground">
            {t('gate_select_villa_resident', 'Select villa or resident details')}
            <Text skipTranslate className="text-sm leading-6 font-semibold text-danger"> *</Text>
          </Text>
          <Pressable
            onPress={() => setFlatSheetOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('gate_select_villa_resident', 'Select villa or resident details')}
            className={cn(
              'min-h-16 flex-row items-center gap-3 rounded-2xl border bg-card px-4 py-3 active:bg-muted',
              errors.flat ? 'border-danger' : 'border-input'
            )}
          >
            <Icon as={Building2} size={22} className="text-primary-ink" />
            <Text
              skipTranslate
              numberOfLines={2}
              className={cn(
                'min-w-0 flex-1 text-base leading-7 font-medium',
                destinations.length > 0 ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              {destinations.length === 0
                ? t('gate_tap_to_select', 'Tap to select')
                : new Set(destinations.map((d) => d.villaId)).size === 1
                  ? [destinations[0].villaName, ...destinations.map((d) => d.residentName)].filter(Boolean).join(' · ')
                  : t('gate_villas_selected', '{count} villas selected', { count: new Set(destinations.map((d) => d.villaId)).size })}
            </Text>
            <Icon as={ChevronRight} size={20} className="text-muted-foreground" />
          </Pressable>
          {errors.flat ? (
            <Text skipTranslate className="text-xs leading-5 font-medium text-danger">{t('gate_need_villa', 'Select a villa or resident.')}</Text>
          ) : null}
          {destinations.length > 1 ? (
            <WalkInDestinationChips
              destinations={destinations}
              maxDestinations={maxFlats}
              disabled={sending}
              onRemove={(key) => setDestinations((prev) => prev.filter((item) => item.key !== key))}
            />
          ) : null}
        </View>

        {type === 'SERVICE' ? (
          <PassDurationField
            value={values.lastDay}
            onChange={(lastDay) => set({ lastDay }, 'lastDay')}
            error={errorOf('lastDay')}
            disabled={sending}
          />
        ) : (
          <View className="gap-2">
            <Text skipTranslate className="text-sm leading-6 font-semibold text-foreground">
              {t('gate_visit_date', 'Visit date')}
              <Text skipTranslate className="text-sm leading-6 font-semibold text-danger"> *</Text>
            </Text>
            {/* Fixed: approval lets the visitor in at once, so it can only be today. */}
            <View className="min-h-16 flex-row items-center gap-3 rounded-2xl bg-muted px-4 py-3">
              <Icon as={CalendarDays} size={22} className="text-muted-foreground" />
              <Text skipTranslate className="min-w-0 flex-1 text-base leading-7 font-medium text-foreground">
                {new Date().toLocaleDateString(localeFor(language), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </Text>
            </View>
          </View>
        )}
        {type === 'GUEST' ? (
          <EntryDaysField
            mode={values.entryMode}
            days={values.days}
            firstDay={toLocalDateKey()}
            onChange={(change) => set(change)}
            singleIsToday
            disabled={sending}
          />
        ) : null}

        {fieldsOf[type]}
        <VisitorPhotoCapture
          photo={photo}
          onChange={setPhoto}
          disabled={sending}
          label={t('gate_photo_optional', 'Photo (optional)')}
          takeLabel={t('take_photo', 'Take Photo')}
        />
        {type === 'SERVICE' || (type === 'GUEST' && values.entryMode === 'MULTIPLE') ? (
          <View className="flex-row items-center gap-3 rounded-2xl bg-muted p-4">
            <Icon as={IdCard} size={24} className="text-primary-ink" />
            <Text skipTranslate className="min-w-0 flex-1 text-sm leading-6 font-medium text-foreground">
              {type === 'GUEST'
                ? t('gate_guest_card_later', 'After the resident approves, share the guest pass from Walk-ins.')
                : t('gate_id_card_later', 'After the resident approves, share the ID card from Walk-ins.')}
            </Text>
          </View>
        ) : null}
      </KeyboardAwareScrollView>

      {/* Send would cover half the space left while typing, and the number pad has no key to close it. */}
      {keyboardShown ? (
        <View className="flex-row justify-end border-t border-border bg-background px-4 py-2">
          <Button variant="outline" onPress={() => Keyboard.dismiss()} className="h-12 px-6">
            <Text skipTranslate className="text-base leading-7 font-bold text-foreground">{t('done', 'Done')}</Text>
          </Button>
        </View>
      ) : (
        <ActionBar className="flex-col items-stretch gap-2">
          {failure ? (
            <View accessibilityRole="alert" className="flex-row items-center gap-2 rounded-2xl bg-danger-soft p-3">
              <Icon as={CircleAlert} size={20} className="text-danger" />
              <Text className="min-w-0 flex-1 text-sm leading-6 font-semibold text-danger">{failure}</Text>
            </View>
          ) : null}
          <Button onPress={submit} disabled={sending} loading={sending} className="h-16 w-full">
            <Text skipTranslate numberOfLines={1} className="shrink text-xl leading-9 font-bold text-primary-foreground">
              {isOffline ? t('gate_save_send_later', 'Save, send later') : t('gate_send_request', 'Send request')}
            </Text>
          </Button>
        </ActionBar>
      )}

      <AdminVillaFilterSheet
        visible={flatSheetOpen}
        mode="multi"
        options={flats}
        maxSelections={maxFlats}
        selectedDestinations={destinations}
        onClose={() => setFlatSheetOpen(false)}
        onSelectVilla={() => {}}
        onConfirmMulti={(selected) => {
          setDestinations(selected);
          fixed('flat');
        }}
      />
    </View>
  );
}
