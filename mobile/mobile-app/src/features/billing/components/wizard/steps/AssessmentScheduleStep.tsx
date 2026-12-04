import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect, DropdownOption } from '@/components/forms/DropdownSelect';
import { DayOfMonthPicker } from '@/components/forms/DayOfMonthPicker';
import { DatePicker } from '@/components/common/DatePicker';
import { TimePicker } from '@/components/common/TimePicker';
import { Chip } from '@/components/common/Chip';
import { Icon } from '@/components/ui/icon';
import { Calendar, Clock, Layers, AlertCircle, CheckCircle2 } from 'lucide-react-native';

const CYCLE_OPTIONS: DropdownOption[] = [
  { label: 'Monthly Billing', value: 'MONTHLY' },
  { label: 'Weekly Billing', value: 'WEEKLY' },
  { label: 'Quarterly Billing', value: 'QUARTERLY' },
  { label: 'Annual Billing', value: 'ANNUALLY' },
  { label: 'Ad-Hoc (One-Time)', value: 'AD_HOC' },
];

const DAYS_OF_WEEK = [
  { label: 'Sun', fullLabel: 'Sunday', value: 0 },
  { label: 'Mon', fullLabel: 'Monday', value: 1 },
  { label: 'Tue', fullLabel: 'Tuesday', value: 2 },
  { label: 'Wed', fullLabel: 'Wednesday', value: 3 },
  { label: 'Thu', fullLabel: 'Thursday', value: 4 },
  { label: 'Fri', fullLabel: 'Friday', value: 5 },
  { label: 'Sat', fullLabel: 'Saturday', value: 6 },
];

interface AssessmentScheduleStepProps {
  type: string;
  billingCycle: string;
  onChangeBillingCycle: (val: string) => void;
  genDayOption: string;
  onChangeGenDayOption: (val: string) => void;
  customDay: string;
  onChangeCustomDay: (val: string) => void;
  selectedDays: number[];
  onToggleDay: (idx: number) => void;
  triggerMode: string;
  onChangeTriggerMode: (val: string) => void;
  scheduledDate: string;
  onChangeScheduledDate: (val: string) => void;
  scheduledTime: string;
  onChangeScheduledTime: (val: string) => void;
  collectionMethod: string;
  onChangeCollectionMethod: (val: string) => void;
  totalInstallments: string;
  onChangeTotalInstallments: (val: string) => void;
}

export const AssessmentScheduleStep: React.FC<AssessmentScheduleStepProps> = ({
  type,
  billingCycle,
  onChangeBillingCycle,
  genDayOption,
  onChangeGenDayOption,
  customDay,
  onChangeCustomDay,
  selectedDays,
  onToggleDay,
  triggerMode,
  onChangeTriggerMode,
  scheduledDate,
  onChangeScheduledDate,
  scheduledTime,
  onChangeScheduledTime,
  collectionMethod,
  onChangeCollectionMethod,
  totalInstallments,
  onChangeTotalInstallments,
}) => {
  const isCapitalRepair = type === 'CAPITAL_REPAIR';
  const isOneTime = type === 'ONE_TIME' || (isCapitalRepair && collectionMethod === 'LUMP_SUM');
  const isRecurring = type === 'RECURRING' || (isCapitalRepair && collectionMethod === 'INSTALLMENT');
  const isWeekly = isRecurring && billingCycle === 'WEEKLY';

  const selectedDayLabels = selectedDays
    .map((d) => DAYS_OF_WEEK.find((w) => w.value === d)?.fullLabel)
    .filter(Boolean)
    .join(', ');

  return (
    <View className="gap-4">
      {/* ── CAPITAL REPAIR Collection Method Selection ─────────────────── */}
      {isCapitalRepair && (
        <View className="gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
            Capital Repair Collection Method
          </Text>
          <View className="flex-row gap-2">
            <TouchableOpacity
              onPress={() => onChangeCollectionMethod('LUMP_SUM')}
              activeOpacity={0.7}
              accessibilityRole="radio"
              accessibilityState={{ selected: collectionMethod === 'LUMP_SUM' }}
              className={`min-h-touch flex-1 items-center justify-center rounded-xl border p-3 ${
                collectionMethod === 'LUMP_SUM' ? 'border-foreground bg-muted' : 'border-border bg-card'
              }`}
            >
              <Text
                className={`text-center text-xs ${collectionMethod === 'LUMP_SUM' ? 'font-bold' : 'font-semibold'} text-foreground`}
              >
                💰 Lump Sum
              </Text>
              <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground">One-time collection</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onChangeCollectionMethod('INSTALLMENT')}
              activeOpacity={0.7}
              accessibilityRole="radio"
              accessibilityState={{ selected: collectionMethod === 'INSTALLMENT' }}
              className={`min-h-touch flex-1 items-center justify-center rounded-xl border p-3 ${
                collectionMethod === 'INSTALLMENT' ? 'border-foreground bg-muted' : 'border-border bg-card'
              }`}
            >
              <Text
                className={`text-center text-xs ${collectionMethod === 'INSTALLMENT' ? 'font-bold' : 'font-semibold'} text-foreground`}
              >
                📆 Installment Plan
              </Text>
              <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground">Split over months</Text>
            </TouchableOpacity>
          </View>

          {collectionMethod === 'INSTALLMENT' && (
            <View className="mt-2">
              <TextInput
                label="Total Installments Count *"
                placeholder="e.g. 4"
                keyboardType="number-pad"
                value={totalInstallments}
                onChangeText={onChangeTotalInstallments}
              />
              <Text className="mt-1 text-2xs font-medium text-muted-foreground">
                Minimum 2 installments required. Total amount will be divided evenly across installments.
              </Text>
            </View>
          )}
        </View>
      )}

      {/* ── RECURRING CYCLE & GENERATION DAY CONFIGURATION ─────────────── */}
      {isRecurring && (
        <View className="gap-4">
          <DropdownSelect
            label="Billing Cycle *"
            options={CYCLE_OPTIONS}
            value={billingCycle}
            onValueChange={onChangeBillingCycle}
            placeholder="Select Billing Cycle"
          />

          {/* ── WEEKLY DAY-OF-THE-WEEK SELECTOR ───────────────────────── */}
          {isWeekly ? (
            <View className="gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
              <View className="flex-row items-center justify-between">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                  Weekly Generation Day *
                </Text>
                <Text className="text-xs font-semibold text-foreground">
                  {selectedDays.length} Selected
                </Text>
              </View>

              <Text className="text-xs font-medium text-muted-foreground">
                Choose the day of the week when recurring invoices should generate automatically.
              </Text>

              <View className="mt-1 flex-row flex-wrap gap-2">
                {DAYS_OF_WEEK.map((d) => {
                  const isSelected = selectedDays.includes(d.value);
                  return (
                    <TouchableOpacity
                      key={d.value}
                      onPress={() => onToggleDay(d.value)}
                      activeOpacity={0.7}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isSelected }}
                      accessibilityLabel={d.fullLabel}
                      className={`min-h-touch min-w-[42px] flex-1 items-center justify-center rounded-xl border ${
                        isSelected ? 'border-foreground bg-foreground' : 'border-border bg-card'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          isSelected ? 'text-background' : 'text-foreground'
                        }`}
                      >
                        {d.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {selectedDays.length > 0 ? (
                <View className="mt-1 flex-row items-center gap-2.5 rounded-xl border border-success/20 bg-success-soft p-3">
                  <Icon as={CheckCircle2} size={16} className="shrink-0 text-success" />
                  <Text className="flex-1 text-xs font-medium text-foreground">
                    Invoices will automatically generate every {selectedDayLabels} at 00:00 UTC.
                  </Text>
                </View>
              ) : (
                <Text accessibilityRole="alert" className="mt-1 text-xs font-semibold text-danger">
                  ⚠️ Please select at least one day of the week.
                </Text>
              )}
            </View>
          ) : (
            /* ── MONTHLY / QUARTERLY / ANNUAL GENERATION DAY PICKER ─────── */
            <View className="gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
              <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                {billingCycle === 'QUARTERLY' ? 'Quarterly' : billingCycle === 'ANNUALLY' ? 'Annual' : 'Monthly'} Generation Day
              </Text>

              <TouchableOpacity
                onPress={() => onChangeGenDayOption('FIRST')}
                activeOpacity={0.7}
                accessibilityRole="radio"
                accessibilityState={{ selected: genDayOption === 'FIRST' }}
                className={`min-h-touch flex-row items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
                  genDayOption === 'FIRST' ? 'border-foreground bg-muted' : 'border-border bg-card'
                }`}
              >
                <Text className="min-w-0 flex-1 text-sm font-semibold text-foreground">First Day of Cycle (1st)</Text>
                {genDayOption === 'FIRST' && <View className="h-2.5 w-2.5 rounded-full bg-foreground" />}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => onChangeGenDayOption('LAST')}
                activeOpacity={0.7}
                accessibilityRole="radio"
                accessibilityState={{ selected: genDayOption === 'LAST' }}
                className={`min-h-touch flex-row items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
                  genDayOption === 'LAST' ? 'border-foreground bg-muted' : 'border-border bg-card'
                }`}
              >
                <Text className="min-w-0 flex-1 text-sm font-semibold text-foreground">Last Day of Month / Cycle</Text>
                {genDayOption === 'LAST' && <View className="h-2.5 w-2.5 rounded-full bg-foreground" />}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => onChangeGenDayOption('CUSTOM')}
                activeOpacity={0.7}
                accessibilityRole="radio"
                accessibilityState={{ selected: genDayOption === 'CUSTOM' }}
                className={`min-h-touch flex-row items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
                  genDayOption === 'CUSTOM' ? 'border-foreground bg-muted' : 'border-border bg-card'
                }`}
              >
                <Text className="min-w-0 flex-1 text-sm font-semibold text-foreground">Custom Date (Day 1 - 28)</Text>
                {genDayOption === 'CUSTOM' && <View className="h-2.5 w-2.5 rounded-full bg-foreground" />}
              </TouchableOpacity>

              {genDayOption === 'CUSTOM' && (
                <View className="mt-2">
                  <DayOfMonthPicker
                    label="Select Generation Date (1 - 28) *"
                    value={customDay || '1'}
                    onChange={onChangeCustomDay}
                    maxDay={28}
                  />
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* ── ONE-TIME / LUMP SUM TRIGGER MODE ──────────────────────────── */}
      {isOneTime && (
        <View className="gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
            Generation Schedule Trigger Mode
          </Text>

          <View className="flex-row gap-2">
            <TouchableOpacity
              onPress={() => onChangeTriggerMode('IMMEDIATE')}
              activeOpacity={0.7}
              accessibilityRole="radio"
              accessibilityState={{ selected: triggerMode === 'IMMEDIATE' }}
              className={`min-h-touch flex-1 items-center justify-center rounded-xl border p-3 ${
                triggerMode === 'IMMEDIATE' ? 'border-foreground bg-muted' : 'border-border bg-card'
              }`}
            >
              <Text
                className={`text-center text-xs ${triggerMode === 'IMMEDIATE' ? 'font-bold' : 'font-semibold'} text-foreground`}
              >
                ⚡ Immediate Run
              </Text>
              <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground">Generate right away</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onChangeTriggerMode('SCHEDULED')}
              activeOpacity={0.7}
              accessibilityRole="radio"
              accessibilityState={{ selected: triggerMode === 'SCHEDULED' }}
              className={`min-h-touch flex-1 items-center justify-center rounded-xl border p-3 ${
                triggerMode === 'SCHEDULED' ? 'border-foreground bg-muted' : 'border-border bg-card'
              }`}
            >
              <Text
                className={`text-center text-xs ${triggerMode === 'SCHEDULED' ? 'font-bold' : 'font-semibold'} text-foreground`}
              >
                📅 Specific Schedule
              </Text>
              <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground">Pick future date/time</Text>
            </TouchableOpacity>
          </View>

          {triggerMode === 'SCHEDULED' && (
            <View className="gap-3 mt-2">
              <DatePicker
                label="Scheduled Generation Date *"
                value={scheduledDate ? new Date(scheduledDate) : null}
                onChange={(date: Date) => {
                  const y = date.getFullYear();
                  const m = String(date.getMonth() + 1).padStart(2, '0');
                  const d = String(date.getDate()).padStart(2, '0');
                  onChangeScheduledDate(`${y}-${m}-${d}`);
                }}
              />
              <TimePicker
                label="Scheduled Execution Time"
                value={
                  scheduledTime
                    ? (() => {
                        const parts = scheduledTime.split(':');
                        const d = new Date();
                        d.setHours(Number(parts[0]) || 0, Number(parts[1]) || 0, 0, 0);
                        return d;
                      })()
                    : null
                }
                onChange={(date: Date) => {
                  const h = String(date.getHours()).padStart(2, '0');
                  const m = String(date.getMinutes()).padStart(2, '0');
                  onChangeScheduledTime(`${h}:${m}`);
                }}
              />
            </View>
          )}
        </View>
      )}
    </View>
  );
};

export default AssessmentScheduleStep;
