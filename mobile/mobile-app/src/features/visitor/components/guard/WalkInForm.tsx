import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, View } from 'react-native';
import { Building2, ChevronRight, CircleAlert, CloudOff, Send } from 'lucide-react-native';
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
import { useGateFlats } from '@/src/features/visitor/hooks/useGateFlats';
import { useSendWalkIn } from '@/src/features/visitor/hooks/useSendWalkIn';
import { useVisitorPass } from '@/src/features/visitor/hooks/useVisitorPass';
import { useOfflineGate } from '@/src/features/visitor/offline/useOfflineGate';
import { isValidAadhaar, normalizeAadhaar } from '@/src/utils/aadhaar';
import { useTranslation } from '@/src/utils/i18n';
import { validatePhone } from '@/src/utils/validation';
import { VisitorPhotoCapture, type VisitorPhotoFile } from './VisitorPhotoCapture';
import { WalkInDestinationChips, type SelectedWalkInDestination } from './WalkInDestinationChips';

const ON_FOOT = 'By walk';
const OTHER = 'Other';
// Stored in English; each reader's app translates the words it knows.
const VEHICLES = [ON_FOOT, 'Bike', 'Car', 'Auto'];
const PURPOSES = ['Delivery', 'Guest visit', 'House help', 'Repair or service', 'Cab pickup or drop', OTHER];
const options = (values: string[]) => values.map((value) => ({ value, label: value }));

/** Guards type standing up, often one-handed: a taller field with larger text. */
const EASY_FIELD = { className: 'min-h-16', inputClassName: 'text-base', labelClassName: 'text-sm leading-6' };

type Field = 'flat' | 'name' | 'phone' | 'vehicle' | 'purpose' | 'aadhaar';

/** Everything asked of an unexpected visitor, on one page. `onDone` runs once the request is sent or saved. */
export function WalkInForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const orgId = useSelector(selectActiveOrgId);
  const { flats } = useGateFlats(orgId);
  const { walkInSettings, loadWalkInSettings } = useVisitorPass();
  const { isOffline } = useOfflineGate(orgId);
  const { send, sending } = useSendWalkIn();
  const maxFlats = walkInSettings?.maxDestinations || 1;

  const [destinations, setDestinations] = useState<SelectedWalkInDestination[]>([]);
  const [flatSheetOpen, setFlatSheetOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState<string | null>(null);
  const [plate, setPlate] = useState('');
  const [purpose, setPurpose] = useState<string | null>(null);
  const [otherPurpose, setOtherPurpose] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [photo, setPhoto] = useState<VisitorPhotoFile | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const busy = useRef(false);
  const { keyboardShown } = useKeyboard();

  useEffect(() => {
    void loadWalkInSettings();
  }, [loadWalkInSettings]);

  const fixed = (field: Field) => setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  const hasVehicle = Boolean(vehicle) && vehicle !== ON_FOOT;
  const purposeText = purpose === OTHER ? otherPurpose.trim() : purpose;

  const submit = async () => {
    const found: Partial<Record<Field, string>> = {};
    if (destinations.length === 0) found.flat = t('gate_need_villa', 'Select a villa or resident.');
    if (!name.trim()) found.name = t('gate_need_name', "Enter the visitor's name.");
    if (!phone.trim() || !validatePhone(phone).isValid) found.phone = t('gate_need_phone', "Enter the visitor's phone number.");
    if (!vehicle) found.vehicle = t('gate_need_vehicle', 'Select how the visitor came.');
    if (!purposeText) found.purpose = t('gate_need_purpose', 'Select the purpose of the visit.');
    if (aadhaar.trim() && !isValidAadhaar(aadhaar)) found.aadhaar = t('gate_aadhaar_12', 'Aadhaar number must contain exactly 12 digits.');
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFailure(t('gate_fill_marked', 'Fill in the marked fields.'));
      return;
    }
    // A second tap can land before the button is drawn as busy, and the server would ask the flat twice.
    if (busy.current) return;
    busy.current = true;
    setFailure(null);
    const result = await send({
      visitorName: name.trim(),
      phone: phone.trim(),
      destinations,
      vehicleType: vehicle!,
      vehicleNumber: hasVehicle && plate.trim() ? plate.trim() : undefined,
      purpose: purposeText!,
      idProofNumber: aadhaar.trim() ? normalizeAadhaar(aadhaar) : undefined,
      photo,
    }).catch(() => ({ ok: false as const, message: t('gate_send_failed', 'Failed to send request.') }));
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
            <Text skipTranslate className="text-xs leading-5 font-medium text-danger">{errors.flat}</Text>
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

        <TextInput
          {...EASY_FIELD}
          label={t('gate_full_name', 'Visitor full name')}
          required
          value={name}
          onChangeText={(value) => {
            setName(value);
            fixed('name');
          }}
          error={errors.name}
          autoCapitalize="words"
          testID="walkin-name"
        />
        <PhoneInput
          {...EASY_FIELD}
          label={t('gate_phone', 'Phone number')}
          required
          value={phone}
          onChangeText={(value) => {
            setPhone(value);
            fixed('phone');
          }}
          error={errors.phone}
          testID="walkin-phone"
        />
        <DropdownSelect
          large
          label="Vehicle type"
          required
          searchable={false}
          placeholder="Select"
          options={options(VEHICLES)}
          value={vehicle}
          onValueChange={(value) => {
            setVehicle(value);
            fixed('vehicle');
          }}
          error={errors.vehicle}
        />
        {hasVehicle ? (
          <TextInput
            {...EASY_FIELD}
            label={t('gate_vehicle_number', 'Vehicle number (optional)')}
            value={plate}
            onChangeText={setPlate}
            placeholder="KA 01 AB 1234"
            autoCapitalize="characters"
          />
        ) : null}
        <DropdownSelect
          large
          label="Purpose of visit"
          required
          searchable={false}
          placeholder="Select"
          options={options(PURPOSES)}
          value={purpose}
          onValueChange={(value) => {
            setPurpose(value);
            fixed('purpose');
          }}
          error={purpose === OTHER ? undefined : errors.purpose}
        />
        {purpose === OTHER ? (
          <TextInput
            {...EASY_FIELD}
            label={t('gate_write_purpose', 'Write the purpose')}
            required
            value={otherPurpose}
            onChangeText={(value) => {
              setOtherPurpose(value);
              fixed('purpose');
            }}
            maxLength={100}
            error={errors.purpose}
          />
        ) : null}
        <AadhaarNumberInput
          {...EASY_FIELD}
          label={t('gate_aadhaar_optional', 'Aadhaar number (optional)')}
          value={aadhaar}
          onChangeText={(value) => {
            setAadhaar(value);
            fixed('aadhaar');
          }}
          error={errors.aadhaar}
        />
        <VisitorPhotoCapture
          photo={photo}
          onChange={setPhoto}
          disabled={sending}
          label={t('gate_visitor_photo', 'Visitor photo')}
          takeLabel={t('take_photo', 'Take Photo')}
        />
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
            <Icon as={isOffline ? CloudOff : Send} size={20} className="text-primary-foreground" />
            <Text skipTranslate numberOfLines={1} className="shrink text-base leading-7 font-bold text-primary-foreground">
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
