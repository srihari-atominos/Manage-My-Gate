import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, View } from 'react-native';
import { Building2, CalendarDays, Car, ChevronRight, CircleAlert, Footprints, IdCard, type LucideIcon } from 'lucide-react-native';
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
import { EntryDaysField } from '@/src/features/visitor/components/shared/EntryDaysField';
import { GovernmentIdField } from '@/src/features/visitor/components/shared/GovernmentIdField';
import { useGateFlats } from '@/src/features/visitor/hooks/useGateFlats';
import { useSendWalkIn } from '@/src/features/visitor/hooks/useSendWalkIn';
import { useVisitorPass } from '@/src/features/visitor/hooks/useVisitorPass';
import { useOfflineGate } from '@/src/features/visitor/offline/useOfflineGate';
import type { PassTypeKey } from '@/src/features/visitor/mocks/visitorMocks';
import {
  CAB_COMPANIES,
  DELIVERY_PARTNERS,
  DROP_OFF_LABELS,
  EMPTY_WALK_IN,
  MESSAGES,
  OTHER,
  PASS_TYPE_LABELS,
  SERVICES,
  TRAVEL,
  checkWalkIn,
  guestLastDay,
  isVisit,
  travelOf,
  walkInFrom,
  type DropOff,
  type Travel,
  type WalkInErrors,
  type WalkInField,
  type WalkInValues,
} from '@/src/features/visitor/utils/walkInTypes';
import { GOVERNMENT_IDS } from '@/src/features/visitor/utils/governmentId';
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
  const errorOf = (field: Exclude<WalkInField, 'idNumber'>) => {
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
    field: 'company' | 'partner' | 'service',
    label: string,
    list: readonly string[]
  ) => {
    const value = values[field];
    const isOther = value.pick === OTHER;
    return (
      <>
        <DropdownSelect
          large
          label={label}
          required
          searchable={false}
          placeholder="Select"
          options={options(list)}
          value={value.pick}
          onValueChange={(pick) => set({ [field]: { ...value, pick } }, field)}
          error={isOther ? undefined : errorOf(field)}
        />
        {isOther ? (
          <TextInput
            {...EASY_FIELD}
            label={t('gate_write_other', 'Write what it is')}
            required
            value={value.other}
            onChangeText={(other) => set({ [field]: { ...value, other } }, field)}
            maxLength={60}
            error={errorOf(field)}
            testID={`walkin-${field}-other`}
          />
        ) : null}
      </>
    );
  };

  /** Two large buttons side by side: one tap, no list to open. */
  const twoWays = <T extends string>(
    field: 'travel' | 'dropOff',
    label: string,
    ways: readonly { value: T; label: string; icon?: LucideIcon }[],
    onPick: (value: T) => void,
    required = true
  ) => (
    <View className="gap-2">
      <Text skipTranslate className="text-sm leading-6 font-semibold text-foreground">
        {label}
        {required ? <Text skipTranslate className="text-sm leading-6 font-semibold text-danger"> *</Text> : null}
      </Text>
      <View className="flex-row gap-3" accessibilityRole="radiogroup">
        {ways.map((way) => {
          const selected = values[field] === way.value;
          return (
            <Pressable
              key={way.value}
              onPress={() => onPick(way.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              className={cn(
                'min-h-16 flex-1 flex-row items-center justify-center gap-2 rounded-2xl border bg-card px-3 py-2 active:bg-muted',
                selected ? 'border-primary bg-primary/10' : errors[field] ? 'border-danger' : 'border-input'
              )}
            >
              {way.icon ? <Icon as={way.icon} size={22} className={selected ? 'text-primary-ink' : 'text-muted-foreground'} /> : null}
              <Text className={cn('shrink text-center text-base leading-7 font-semibold', selected ? 'text-primary-ink' : 'text-foreground')}>
                {way.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {errors[field] ? (
        <Text skipTranslate className="text-xs leading-5 font-medium text-danger">{errorOf(field)}</Text>
      ) : null}
    </View>
  );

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
  const phoneField = (label: string) => (
    <PhoneInput
      {...EASY_FIELD}
      label={label}
      value={values.phone}
      onChangeText={(phone) => set({ phone }, 'phone')}
      error={errorOf('phone')}
      testID="walkin-phone"
    />
  );
  const plateField =
    travelOf(values) === 'VEHICLE' ? (
      <TextInput
        {...EASY_FIELD}
        label={t('gate_vehicle_no', 'Vehicle number')}
        required
        value={values.plate}
        onChangeText={(plate) => set({ plate }, 'plate')}
        placeholder="KA 01 AB 1234"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={20}
        error={errorOf('plate')}
        testID="walkin-plate"
      />
    ) : null;
  const travelFields = (required = true) => (
    <>
      {twoWays<Travel>(
        'travel',
        required ? t('gate_travel_by', 'Travel by') : t('gate_travel_by_optional', 'Travel by (optional)'),
        [
          { value: 'WALK', label: TRAVEL.WALK.label, icon: Footprints },
          { value: 'VEHICLE', label: TRAVEL.VEHICLE.label, icon: Car },
        ],
        // An optional answer can be taken back with a second tap.
        (travel) => set({ travel: !required && values.travel === travel ? null : travel }, 'travel', 'plate'),
        required
      )}
      {plateField}
    </>
  );
  const idField = (
    <GovernmentIdField
      {...EASY_FIELD}
      type={values.idType}
      number={values.idNumber}
      name={values.idName}
      onChange={(change) => set(change, 'idNumber', 'idName')}
      nameError={errorOf('idName')}
      error={errors.idNumber ? t(`gate_need_${errors.idNumber}`, GOVERNMENT_IDS[errors.idNumber].problem) : undefined}
    />
  );
  const phoneLabel = t('gate_phone_optional', 'Phone number (optional)');

  const visitFields = (
    <>
      {nameField(t('gate_full_name', 'Visitor full name'))}
      {phoneField(phoneLabel)}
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
      {travelFields()}
      {idField}
    </>
  );
  const fieldsOf: Record<PassTypeKey, React.ReactNode> = {
    GUEST: visitFields,
    GROUP: visitFields,
    CAB: (
      <>
        {choice('company', 'Cab company', CAB_COMPANIES)}
        {plateField}
        {nameField(t('gate_driver_name', 'Driver name'))}
        {phoneField(t('gate_driver_phone_optional', 'Driver phone number (optional)'))}
      </>
    ),
    DELIVERY: (
      <>
        {choice('partner', 'Delivery partner', DELIVERY_PARTNERS)}
        {twoWays<DropOff>(
          'dropOff',
          t('gate_deliver_to', 'Deliver to'),
          (Object.keys(DROP_OFF_LABELS) as DropOff[]).map((value) => ({ value, label: DROP_OFF_LABELS[value] })),
          (dropOff) => set({ dropOff }, 'dropOff')
        )}
        <TextInput
          {...EASY_FIELD}
          label={t('gate_order_number', 'Order number (optional)')}
          value={values.orderNumber}
          onChangeText={(orderNumber) => set({ orderNumber })}
          maxLength={60}
          autoCapitalize="characters"
        />
        {nameField(t('gate_delivery_name', 'Delivery person name (optional)'), false)}
        {phoneField(phoneLabel)}
        {travelFields(false)}
      </>
    ),
    SERVICE: (
      <>
        {choice('service', 'Service category', SERVICES)}
        {nameField(t('gate_staff_name', 'Staff full name'))}
        {phoneField(phoneLabel)}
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
        {idField}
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
            setValues((prev) => ({ ...prev, type: next as PassTypeKey }));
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
        ) : isVisit(type) ? (
          <PassDurationField
            label={t('gate_visit_duration', 'Duration of visit')}
            value={guestLastDay(values)}
            // More than today only makes sense for somebody who may come back.
            onChange={(day) => set({ guestLastDay: day, ...(day > toLocalDateKey() ? { entryMode: 'MULTIPLE' as const } : {}) })}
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
        {isVisit(type) ? (
          <EntryDaysField
            mode={values.entryMode}
            // One entry is used up at once, so it is for today.
            onChange={({ entryMode }) => entryMode && set({ entryMode, ...(entryMode === 'SINGLE' ? { guestLastDay: null } : {}) })}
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
        {type === 'SERVICE' || (isVisit(type) && values.entryMode === 'MULTIPLE') ? (
          <View className="flex-row items-center gap-3 rounded-2xl bg-muted p-4">
            <Icon as={IdCard} size={24} className="text-primary-ink" />
            <Text skipTranslate className="min-w-0 flex-1 text-sm leading-6 font-medium text-foreground">
              {isVisit(type)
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
