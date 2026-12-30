import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ChevronDown, ChevronUp, Trash2, UserPlus, type LucideIcon } from 'lucide-react-native';
import { DatePicker } from '@/components/common/DatePicker';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { TextInput } from '@/components/forms/TextInput';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RESIDENT_CARD, residentCardShadow } from '@/components/ui/residentCard';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';
import { validatePhone } from '@/src/utils/validation';
import { AadhaarNumberInput } from '../shared/AadhaarNumberInput';
import { ChoiceChips } from '../shared/ChoiceChips';
import { EntryDaysField } from '../shared/EntryDaysField';
import { GovernmentIdField } from '../shared/GovernmentIdField';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { VisitorPhotoCapture } from '../guard/VisitorPhotoCapture';
import type { CabScheduleData } from '../cab/CabScheduleStep';
import type { CabVehicleData } from '../cab/CabVehicleStep';
import type { DeliveryDetailsData } from '../delivery/DeliveryDetailsStep';
import type { DeliveryValidityData } from '../delivery/DeliveryValidityStep';
import type { GroupGuestItem } from '../group/AddGroupGuestsStep';
import type { GroupVisitDetailsData } from '../group/GroupVisitDetailsStep';
import type { GuestDetailsData } from '../guest/GuestDetailsStep';
import type { GuestPassOptionsData } from '../guest/GuestPassOptionsStep';
import type { GuestScheduleData } from '../guest/GuestScheduleStep';
import type { ServiceDateRangeData } from '../service/ServiceDateRangeStep';
import type { StaffDetailsData } from '../service/StaffDetailsStep';
import { MOCK_CAB_PROVIDERS, MOCK_DELIVERY_PARTNERS, MOCK_SERVICE_TYPES, MOCK_WEEKDAYS, type PassTypeKey } from '../../mocks/visitorMocks';
import { addDays, fromDateKey } from '../../utils/calendar';
import { getAllowedDeliveryDropOffs, resolveProviderOptions } from '../../utils/configuredProviders';
import { toLocalDateKey } from '../../utils/localDate';
import type { GovernmentIdType } from '../../utils/governmentId';
import type { PassPurpose } from '../../utils/passPurpose';
import { DROP_OFF_LABELS, PASS_TYPE_LABELS } from '../../utils/walkInTypes';

type Field<T> = [value: T, set: (next: T) => void];
export interface InviteFields {
  guest: Field<GuestDetailsData>;
  guestWhen: Field<GuestScheduleData>;
  guestOptions: Field<GuestPassOptionsData>;
  group: Field<GroupVisitDetailsData>;
  groupGuests: Field<GroupGuestItem[]>;
  cabCompany: Field<string>;
  cabOther: Field<string>;
  cab: Field<CabVehicleData>;
  cabWhen: Field<CabScheduleData>;
  partner: Field<string>;
  partnerOther: Field<string>;
  delivery: Field<DeliveryDetailsData>;
  deliveryWhen: Field<DeliveryValidityData>;
  staff: Field<StaffDetailsData>;
  service: Field<string>;
  serviceDates: Field<ServiceDateRangeData>;
  serviceDays: Field<string[]>;
}

export interface GovernmentIdValue {
  idType: GovernmentIdType | null;
  idNumber: string;
  idName: string;
}

/** Set when an admin makes the pass: tap answers instead of lists, and any government ID. */
export interface AdminInvite {
  purpose: PassPurpose;
  /** Which home, or a community area. */
  place?: React.ReactNode;
  governmentId: Field<GovernmentIdValue>;
}
const Admin = createContext<AdminInvite | null>(null);

interface Props {
  user: any;
  types: PassTypeKey[];
  type: PassTypeKey;
  onTypeChange: (type: PassTypeKey) => void;
  fields: InviteFields;
  disabled?: boolean;
  admin?: AdminInvite;
  /** The face photo row, last on the page. */
  children?: React.ReactNode;
}

const CAB_KINDS = [
  { value: 'CAB', label: 'Car' },
  { value: 'AUTO', label: 'Auto' },
  { value: 'BIKE', label: 'Bike' },
];
const HOW_OFTEN = [
  { value: 'ONE_TIME', label: 'One time' },
  { value: 'MULTI_USE', label: 'Repeats every week' },
];
const ARRIVAL = [
  { value: 'BY_WALK', label: 'By walk' },
  { value: 'VEHICLE', label: 'Vehicle' },
];
/** Days after the first one. */
const LENGTHS = [
  { value: '30', label: '1 month' },
  { value: '90', label: '3 months' },
  { value: '180', label: '6 months' },
  { value: '365', label: '1 year' },
  { value: 'DATE', label: 'Pick the last day' },
];
const DAYS = [
  { value: 'TODAY', label: 'Today' },
  { value: 'TOMORROW', label: 'Tomorrow' },
  { value: 'PICK', label: 'Pick a date' },
] as const;
const PEOPLE = ['5', '10', '25', '50'];
const PLATE = 'KA 01 AB 1234';
const TYPE_QUESTION: Record<PassPurpose, string> = { COMMUNITY: 'What is it for?', RESIDENT: 'Who is coming?', OUTSIDE: 'Who is coming?' };
export const ADMIN_TYPE_LABELS: Record<PassTypeKey, string> = { GUEST: 'One guest', GROUP: 'Group', CAB: 'Cab', DELIVERY: 'Delivery', SERVICE: 'Service staff' };

/** Every pass on one page for a resident: the pass type decides what it asks, as on the gate's walk-in form. */
export function InviteForm({ user, types, type, onTypeChange, fields, disabled = false, admin, children }: Props) {
  const { t } = useTranslation();
  const contentStyle = useFormContentStyle();
  const forms: Record<PassTypeKey, React.ReactNode> = {
    GUEST: <GuestFields fields={fields} disabled={disabled} />,
    GROUP: admin ? <AdminGroupFields fields={fields} admin={admin} /> : <GroupFields fields={fields} />,
    CAB: <CabFields user={user} fields={fields} />,
    DELIVERY: <DeliveryFields user={user} fields={fields} />,
    SERVICE: <ServiceFields fields={fields} disabled={disabled} />,
  };
  return (
    <KeyboardAwareScrollView
      extraScrollHeight={80}
      className="flex-1 bg-background"
      contentContainerClassName="gap-4 p-4 pb-10"
      contentContainerStyle={contentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {admin ? (
        types.length > 1 || admin.place ? (
          <Section>
            {types.length > 1 ? (
              <ChoiceChips
                label={TYPE_QUESTION[admin.purpose]}
                options={types.map((value) => ({
                  value,
                  label: value === 'GROUP' && admin.purpose === 'COMMUNITY' ? 'Event or group' : ADMIN_TYPE_LABELS[value],
                }))}
                value={type}
                onChange={onTypeChange}
                testID="pass-kind"
              />
            ) : null}
            {admin.place}
          </Section>
        ) : null
      ) : (
        <Section>
          <DropdownSelect
            label={t('invite_pass_type', 'Pass type')}
            required
            searchable={false}
            options={types.map((value) => ({ value, label: PASS_TYPE_LABELS[value] }))}
            value={type}
            onValueChange={(next) => onTypeChange(next as PassTypeKey)}
          />
        </Section>
      )}
      <Admin.Provider value={admin ?? null}>{forms[type]}</Admin.Provider>
      {children}
    </KeyboardAwareScrollView>
  );
}

/** A list for residents, tap answers for an admin. */
function Choice({ label, options, value, onChange, required = false, placeholder }: {
  label: string;
  options: { value: string; label: string }[];
  value: string | null;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
}) {
  if (useContext(Admin)) return <ChoiceChips label={label} required={required} options={options} value={value} onChange={onChange} />;
  return <DropdownSelect label={label} required={required} searchable={false} placeholder={placeholder} options={options} value={value} onValueChange={onChange} />;
}

/** Aadhaar for residents, any government ID for an admin. */
function IdField({ value, onChange }: { value?: string; onChange: (aadhaar: string) => void }) {
  const { t } = useTranslation();
  const admin = useContext(Admin);
  if (!admin) return <AadhaarNumberInput label={t('gate_aadhaar_optional', 'Aadhaar number (optional)')} value={value || ''} onChangeText={onChange} />;
  const [id, setId] = admin.governmentId;
  return <GovernmentIdField type={id.idType} number={id.idNumber} name={id.idName} onChange={(change) => setId({ ...id, ...change })} />;
}

function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View className={cn(RESIDENT_CARD, 'gap-4 p-4')} style={residentCardShadow}>
      {title ? <Text skipTranslate accessibilityRole="header" className="text-base font-bold text-foreground">{title}</Text> : null}
      {children}
    </View>
  );
}

/** What most people leave empty, folded away until asked for. */
function MoreDetails({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <View className={cn(RESIDENT_CARD, 'px-4')} style={residentCardShadow}>
      <Pressable
        onPress={() => setOpen((was) => !was)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="min-h-14 flex-row items-center gap-3 active:opacity-70"
      >
        <Text skipTranslate className="min-w-0 flex-1 text-base font-bold text-foreground">{t('invite_more', 'More details (optional)')}</Text>
        <Icon as={open ? ChevronUp : ChevronDown} size={20} className="text-muted-foreground" />
      </Pressable>
      {open ? <View className="gap-4 pb-4">{children}</View> : null}
    </View>
  );
}

function DateField({ label, value, onChange }: { label: string; value?: string; onChange: (key: string) => void }) {
  const today = toLocalDateKey();
  const tomorrow = toLocalDateKey(addDays(new Date(), 1));
  const [picking, setPicking] = useState(false);
  const day = value || today;
  if (useContext(Admin)) {
    const chosen = picking || (day !== today && day !== tomorrow) ? 'PICK' : day === today ? 'TODAY' : 'TOMORROW';
    return (
      <>
        <ChoiceChips
          label={label}
          options={DAYS}
          value={chosen}
          onChange={(next) => {
            setPicking(next === 'PICK');
            if (next !== 'PICK') onChange(next === 'TODAY' ? today : tomorrow);
          }}
          testID="pass-day"
        />
        {chosen === 'PICK' ? <PlainDate label={label} value={day} onChange={onChange} /> : null}
      </>
    );
  }
  return <PlainDate label={label} value={day} onChange={onChange} />;
}

function PlainDate({ label, value, onChange }: { label: string; value: string; onChange: (key: string) => void }) {
  return (
    <DatePicker
      label={label}
      value={fromDateKey(value)}
      onChange={(date) => onChange(toLocalDateKey(date))}
      minDate={new Date()}
    />
  );
}

function PlateField({ value, onChange }: { value: string; onChange: (plate: string) => void }) {
  const { t } = useTranslation();
  return (
    <TextInput
      label={t('gate_vehicle_number', 'Vehicle number (optional)')}
      value={value}
      onChangeText={(plate) => onChange(plate.toUpperCase())}
      placeholder={PLATE}
      autoCapitalize="characters"
      autoCorrect={false}
    />
  );
}

function Weekdays({ days, onChange }: { days: string[]; onChange: (days: string[]) => void }) {
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      <Text skipTranslate className="text-xs font-semibold text-foreground">{t('invite_days', 'Allowed days')}</Text>
      <View className="flex-row justify-between gap-1">
        {MOCK_WEEKDAYS.map((day) => {
          const selected = days.includes(day.id);
          return (
            <Pressable
              key={day.id}
              onPress={() => onChange(selected ? days.filter((d) => d !== day.id) : [...days, day.id])}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={day.fullLabel}
              className={cn('min-h-11 flex-1 items-center justify-center rounded-xl border active:opacity-80', selected ? 'border-chip bg-chip' : 'border-border bg-muted')}
            >
              <Text numberOfLines={1} className={cn('text-xs font-bold', selected ? 'text-chip-foreground' : 'text-foreground')}>{day.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function GuestFields({ fields, disabled }: { fields: InviteFields; disabled: boolean }) {
  const { t } = useTranslation();
  const [guest, setGuest] = fields.guest;
  const [when, setWhen] = fields.guestWhen;
  const [options, setOptions] = fields.guestOptions;
  return (
    <>
      <Section title={useContext(Admin) ? undefined : t('invite_who', 'Who is coming')}>
        <TextInput
          label={t('invite_guest_name', 'Guest name')}
          required
          value={guest.visitorName}
          onChangeText={(visitorName) => setGuest({ ...guest, visitorName })}
          autoCapitalize="words"
          testID="invite-name"
        />
        <PhoneInput
          label={t('gate_phone', 'Phone number')}
          required
          value={guest.phone}
          onChangeText={(phone) => setGuest({ ...guest, phone })}
          testID="invite-phone"
          rightElement={
            <ContactPickerButton
              onPick={(contact) => setGuest({ ...guest, visitorName: contact.name || guest.visitorName, phone: contact.phone || guest.phone })}
            />
          }
        />
      </Section>
      <Section title={t('invite_when', 'When')}>
        <DateField label={t('invite_first_day', 'First day')} value={when.visitDate} onChange={(visitDate) => setWhen({ ...when, visitDate })} />
        <EntryDaysField
          accent="ink"
          mode={options.entryMode}
          days={when.days ?? 1}
          firstDay={when.visitDate || toLocalDateKey()}
          disabled={disabled}
          onChange={({ entryMode, days }) => {
            if (entryMode) setOptions({ ...options, entryMode });
            if (days) setWhen({ ...when, days });
          }}
        />
      </Section>
      <MoreDetails>
        <PlateField value={options.vehicleNo} onChange={(vehicleNo) => setOptions({ ...options, vehicleNo })} />
        <TextInput
          label={t('invite_gate_note', 'Note for security')}
          value={options.gateInstructions}
          onChangeText={(gateInstructions) => setOptions({ ...options, gateInstructions })}
        />
        <IdField value={guest.aadhaarNumber} onChange={(aadhaarNumber) => setGuest({ ...guest, aadhaarNumber })} />
      </MoreDetails>
    </>
  );
}

function GroupFields({ fields }: { fields: InviteFields }) {
  const { t } = useTranslation();
  const [group, setGroup] = fields.group;
  const [guests, setGuests] = fields.groupGuests;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [problem, setProblem] = useState<string | undefined>();

  const add = () => {
    if (!name.trim()) return setProblem(t('gate_need_name', "Enter the visitor's name."));
    if (phone.trim() && !validatePhone(phone).isValid) return setProblem(t('gate_need_phone_number', 'Enter a valid phone number.'));
    setProblem(undefined);
    setGuests([...guests, { id: `guest-${Date.now()}-${guests.length}`, name: name.trim(), phone: phone.trim() }]);
    setName('');
    setPhone('');
  };

  return (
    <>
      <Section title={t('invite_event', 'Event')}>
        <TextInput
          label={t('invite_event_name', 'Event name')}
          required
          value={group.eventTitle}
          onChangeText={(eventTitle) => setGroup({ ...group, eventTitle })}
          autoCapitalize="words"
        />
        <DateField label={t('gate_visit_date', 'Visit date')} value={group.visitDate} onChange={(visitDate) => setGroup({ ...group, visitDate })} />
        <TextInput
          label={t('gate_people', 'Number of people')}
          value={group.numberOfPasses}
          onChangeText={(people) => setGroup({ ...group, numberOfPasses: people.replace(/\D/g, '') })}
          keyboardType="number-pad"
          maxLength={3}
        />
      </Section>
      <Section title={`${t('invite_guest_list', 'Guest list')} (${guests.length})`}>
        {guests.map((guest) => (
          <View key={guest.id} className="min-h-12 flex-row items-center gap-3 rounded-2xl bg-muted ps-4 pe-1">
            <Text skipTranslate numberOfLines={1} className="min-w-0 flex-1 text-sm font-semibold text-foreground">
              {[guest.name, guest.phone].filter(Boolean).join(' · ')}
            </Text>
            <RowButton icon={Trash2} label={t('invite_remove_guest', 'Remove {name}', { name: guest.name })} onPress={() => setGuests(guests.filter((g) => g.id !== guest.id))} />
          </View>
        ))}
        <TextInput label={t('invite_guest_name', 'Guest name')} required value={name} onChangeText={setName} autoCapitalize="words" error={problem} testID="invite-group-name" />
        <PhoneInput
          label={t('gate_phone_optional', 'Phone number (optional)')}
          value={phone}
          onChangeText={setPhone}
          testID="invite-group-phone"
          rightElement={
            <ContactPickerButton
              onPick={(contact) => {
                if (contact.name) setName(contact.name);
                if (contact.phone) setPhone(contact.phone);
              }}
            />
          }
        />
        <Button variant="outline" leftIcon={UserPlus} onPress={add}>{t('invite_add_guest', 'Add guest')}</Button>
      </Section>
      <MoreDetails>
        <IdField value={group.aadhaarNumber} onChange={(aadhaarNumber) => setGroup({ ...group, aadhaarNumber })} />
      </MoreDetails>
    </>
  );
}

/** One name is enough for a group: the person the gate can ask for. */
function AdminGroupFields({ fields, admin }: { fields: InviteFields; admin: AdminInvite }) {
  const { t } = useTranslation();
  const [group, setGroup] = fields.group;
  const [guests, setGuests] = fields.groupGuests;
  const [typing, setTyping] = useState(!PEOPLE.includes(group.numberOfPasses));
  const main = guests[0] ?? { id: 'main-guest', name: '', phone: '' };
  const setMain = (change: Partial<GroupGuestItem>) => setGuests([{ ...main, ...change }]);
  return (
    <>
      <Section>
        {admin.purpose === 'COMMUNITY' ? (
          <TextInput
            label={t('invite_event_name', 'Event name')}
            required
            value={group.eventTitle}
            onChangeText={(eventTitle) => setGroup({ ...group, eventTitle })}
            autoCapitalize="words"
            testID="pass-event"
          />
        ) : null}
        <TextInput
          label={t('pass_main_guest', 'Main guest name')}
          required
          value={main.name}
          onChangeText={(name) => setMain({ name })}
          autoCapitalize="words"
          testID="pass-main-guest"
        />
        <PhoneInput
          label={t('gate_phone_optional', 'Phone number (optional)')}
          value={main.phone}
          onChangeText={(phone) => setMain({ phone })}
          testID="pass-main-phone"
          rightElement={
            <ContactPickerButton onPick={(contact) => setMain({ name: contact.name || main.name, phone: contact.phone || main.phone })} />
          }
        />
        <ChoiceChips
          label="How many people?"
          options={[...PEOPLE.map((value) => ({ value, label: value })), { value: 'OTHER', label: 'Other' }]}
          value={typing ? 'OTHER' : group.numberOfPasses}
          onChange={(next) => {
            setTyping(next === 'OTHER');
            setGroup({ ...group, numberOfPasses: next === 'OTHER' ? '' : next });
          }}
          testID="pass-people"
        />
        {typing ? (
          <TextInput
            label={t('gate_people', 'Number of people')}
            required
            value={group.numberOfPasses}
            onChangeText={(people) => setGroup({ ...group, numberOfPasses: people.replace(/\D/g, '') })}
            keyboardType="number-pad"
            maxLength={3}
            testID="pass-people-count"
          />
        ) : null}
        <DateField label="When?" value={group.visitDate} onChange={(visitDate) => setGroup({ ...group, visitDate })} />
      </Section>
      <MoreDetails>
        <IdField value={group.aadhaarNumber} onChange={(aadhaarNumber) => setGroup({ ...group, aadhaarNumber })} />
      </MoreDetails>
    </>
  );
}

function RowButton({ icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} className="h-11 w-11 items-center justify-center rounded-full active:bg-card">
      <Icon as={icon} size={18} className="text-danger" />
    </Pressable>
  );
}

/** Companies this resident's role may choose. A choice the role does not offer is replaced by the first one. */
function useCompanies(user: any, kind: 'cabAuto' | 'delivery', all: { id: string; label: string }[], [value, set]: Field<string>) {
  const options = useMemo(() => resolveProviderOptions(user, kind, all, (id, label) => ({ id, label })), [user, kind, all]);
  const admin = useContext(Admin);
  useEffect(() => {
    if (admin && !value) return;
    if (options.length > 0 && !options.some((option) => option.id === value)) set(options[0].id);
  }, [admin, options, value, set]);
  return options.map(({ id, label }) => ({ value: id, label }));
}

function CabFields({ user, fields }: { user: any; fields: InviteFields }) {
  const { t } = useTranslation();
  const [company, setCompany] = fields.cabCompany;
  const [other, setOther] = fields.cabOther;
  const [cab, setCab] = fields.cab;
  const [when, setWhen] = fields.cabWhen;
  const companies = useCompanies(user, 'cabAuto', MOCK_CAB_PROVIDERS, fields.cabCompany);
  return (
    <>
      <Section title={t('invite_ride', 'Ride')}>
        <Choice label="Cab company" required options={companies} value={company} onChange={setCompany} />
        {company === 'other' ? (
          <TextInput label={t('gate_write_other', 'Write what it is')} required value={other} onChangeText={setOther} />
        ) : null}
        <Choice
          label="Vehicle type"
          required
          options={CAB_KINDS}
          value={cab.vehicleType}
          onChange={(vehicleType) => setCab({ ...cab, vehicleType: vehicleType as CabVehicleData['vehicleType'] })}
        />
        <PlateField value={cab.vehicleNo} onChange={(vehicleNo) => setCab({ ...cab, vehicleNo })} />
      </Section>
      <Section title={t('invite_when', 'When')}>
        <Choice
          label="How often"
          required
          options={HOW_OFTEN}
          value={when.usageType}
          onChange={(usageType) => setWhen({ ...when, usageType: usageType as CabScheduleData['usageType'] })}
        />
        {when.usageType === 'MULTI_USE' ? (
          <Weekdays days={when.selectedWeekdays} onChange={(selectedWeekdays) => setWhen({ ...when, selectedWeekdays })} />
        ) : (
          <DateField
            label={t('gate_visit_date', 'Visit date')}
            value={when.customVisitDate}
            onChange={(customVisitDate) => setWhen({ ...when, arrivalWindow: 'CUSTOM', customVisitDate })}
          />
        )}
      </Section>
      <MoreDetails>
        <PhoneInput
          label={t('invite_driver_phone', 'Driver phone number (optional)')}
          value={cab.driverPhone || ''}
          onChangeText={(driverPhone) => setCab({ ...cab, driverPhone })}
          testID="invite-driver-phone"
        />
        <IdField value={cab.aadhaarNumber} onChange={(aadhaarNumber) => setCab({ ...cab, aadhaarNumber })} />
      </MoreDetails>
    </>
  );
}

function DeliveryFields({ user, fields }: { user: any; fields: InviteFields }) {
  const { t } = useTranslation();
  const [partner, setPartner] = fields.partner;
  const [other, setOther] = fields.partnerOther;
  const [delivery, setDelivery] = fields.delivery;
  const [when, setWhen] = fields.deliveryWhen;
  const partners = useCompanies(user, 'delivery', MOCK_DELIVERY_PARTNERS, fields.partner);
  const dropOffs = useMemo(() => getAllowedDeliveryDropOffs(user), [user]);
  useEffect(() => {
    if (!dropOffs.includes(delivery.deliveryAction)) setDelivery({ ...delivery, deliveryAction: dropOffs[0] });
  }, [dropOffs, delivery, setDelivery]);
  return (
    <>
      <Section title={t('invite_delivery', 'Delivery')}>
        <Choice label="Delivery partner" required options={partners} value={partner} onChange={setPartner} />
        {partner === 'other' ? (
          <TextInput label={t('gate_write_other', 'Write what it is')} required value={other} onChangeText={setOther} />
        ) : null}
        <Choice
          label="Deliver to"
          required
          options={dropOffs.map((value) => ({ value, label: DROP_OFF_LABELS[value] }))}
          value={delivery.deliveryAction}
          onChange={(action) => setDelivery({ ...delivery, deliveryAction: action as DeliveryDetailsData['deliveryAction'] })}
        />
        <DateField
          label={t('invite_delivery_date', 'Delivery date')}
          value={when.customVisitDate}
          onChange={(customVisitDate) => setWhen({ ...when, validityDuration: 'CUSTOM', customVisitDate })}
        />
      </Section>
      <MoreDetails>
        <TextInput
          label={t('gate_order_number', 'Order number (optional)')}
          value={delivery.orderId}
          onChangeText={(orderId) => setDelivery({ ...delivery, orderId })}
          autoCapitalize="characters"
        />
        <TextInput
          label={t('invite_gate_note', 'Note for security')}
          value={delivery.instructions}
          onChangeText={(instructions) => setDelivery({ ...delivery, instructions })}
        />
        <IdField value={delivery.aadhaarNumber} onChange={(aadhaarNumber) => setDelivery({ ...delivery, aadhaarNumber })} />
      </MoreDetails>
    </>
  );
}

function ServiceFields({ fields, disabled }: { fields: InviteFields; disabled: boolean }) {
  const { t } = useTranslation();
  const [staff, setStaff] = fields.staff;
  const [service, setService] = fields.service;
  const [dates, setDates] = fields.serviceDates;
  const [days, setDays] = fields.serviceDays;
  const [length, setLength] = useState('30');
  return (
    <>
      <Section title={t('invite_staff', 'Staff details')}>
        <Choice
          label="Service category"
          required
          options={MOCK_SERVICE_TYPES.map(({ id, label }) => ({ value: id, label }))}
          value={service || null}
          onChange={setService}
          placeholder="Select"
        />
        <TextInput
          label={t('gate_staff_name', 'Staff full name')}
          required
          value={staff.staffName}
          onChangeText={(staffName) => setStaff({ ...staff, staffName })}
          testID="invite-staff-name"
          autoCapitalize="words"
        />
        <PhoneInput
          label={t('gate_phone_optional', 'Phone number (optional)')}
          value={staff.phone}
          onChangeText={(phone) => setStaff({ ...staff, phone })}
          testID="invite-staff-phone"
          rightElement={
            <ContactPickerButton
              onPick={(contact) => setStaff({ ...staff, staffName: staff.staffName || contact.name, phone: contact.phone || staff.phone })}
            />
          }
        />
        <Choice
          label="Comes by"
          options={ARRIVAL}
          value={staff.arrivalMode ?? 'BY_WALK'}
          onChange={(mode) => setStaff({ ...staff, arrivalMode: mode as 'BY_WALK' | 'VEHICLE', vehicleNo: mode === 'VEHICLE' ? staff.vehicleNo : '' })}
        />
        {staff.arrivalMode === 'VEHICLE' ? <PlateField value={staff.vehicleNo || ''} onChange={(vehicleNo) => setStaff({ ...staff, vehicleNo })} /> : null}
      </Section>
      <Section title={t('invite_when', 'When')}>
        <Choice
          label={t('gate_pass_duration', 'Duration of pass')}
          required
          options={LENGTHS}
          value={length}
          onChange={(next) => {
            setLength(next);
            if (next !== 'DATE') setDates({ startDate: toLocalDateKey(), endDate: toLocalDateKey(addDays(new Date(), Number(next))) });
          }}
        />
        {length === 'DATE' ? (
          <PlainDate label={t('invite_last_day', 'Last day')} value={dates.endDate} onChange={(endDate) => setDates({ ...dates, endDate })} />
        ) : null}
        <Weekdays days={days} onChange={setDays} />
      </Section>
      <MoreDetails>
        <TextInput
          label={t('gate_agency_name', 'Agency name (optional)')}
          value={staff.notes}
          onChangeText={(notes) => setStaff({ ...staff, notes })}
        />
        <IdField value={staff.aadhaarNumber} onChange={(aadhaarNumber) => setStaff({ ...staff, aadhaarNumber })} />
        <VisitorPhotoCapture
          photo={staff.photo || null}
          disabled={disabled}
          label={t('gate_photo_optional', 'Photo (optional)')}
          takeLabel={t('take_photo', 'Take Photo')}
          onChange={(photo) => setStaff({ ...staff, photo, photoUrl: photo ? staff.photoUrl : undefined })}
        />
      </MoreDetails>
    </>
  );
}
