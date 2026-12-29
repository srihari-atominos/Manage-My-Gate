import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { TabBar } from '@/components/ui/TabBar';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { periodLabel, type Period, type PeriodUnit } from '@/src/features/visitor/utils/calendar';
import { useTranslation } from '@/src/utils/i18n';
import { localeFor } from '@/src/utils/i18n/locale';
import { MiniCalendar } from './MiniCalendar';

interface Props {
  visible: boolean;
  /** Null when no filter is on. */
  value: Period | null;
  onClose: () => void;
  onChange: (period: Period | null) => void;
}

/** Picks one day, month or year of visitors. Mounted only while open, so it always starts from the current filter. */
export function LogPeriodSheet(props: Props) {
  return props.visible ? <OpenSheet {...props} /> : null;
}

function OpenSheet({ value, onClose, onChange }: Props) {
  const { t, language } = useTranslation();
  const locale = localeFor(language);
  const [draft, setDraft] = useState<Period>(value ?? { unit: 'DAY', date: new Date() });
  const today = new Date();
  const year = draft.date.getFullYear();
  // The server deletes logs after 30 days, so nothing is older than last year.
  const years = [today.getFullYear() - 1, today.getFullYear()];

  const choice = (label: string, selected: boolean, date: Date, blocked = false) => (
    <Pressable
      key={label}
      onPress={() => setDraft({ ...draft, date })}
      disabled={blocked}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: blocked }}
      className={cn(
        'min-h-14 w-[30%] grow items-center justify-center rounded-2xl border px-2 active:opacity-80',
        selected ? 'border-primary bg-primary' : 'border-border bg-card',
        blocked && 'opacity-30'
      )}
    >
      <Text
        skipTranslate
        numberOfLines={1}
        className={cn('text-base leading-7 font-bold', selected ? 'text-primary-foreground' : 'text-foreground')}
      >
        {label}
      </Text>
    </Pressable>
  );
  const yearRow = (
    <View className="flex-row gap-2">
      {years.map((y) => {
        // Keeps the month, unless that has not happened yet.
        const month = y === today.getFullYear() ? Math.min(draft.date.getMonth(), today.getMonth()) : draft.date.getMonth();
        return choice(String(y), y === year, new Date(y, month, 1));
      })}
    </View>
  );

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={t('gate_filter_visitors', 'Filter visitors')}
      footer={
        <View className="flex-row gap-3">
          {value ? (
            <Button
              variant="outline"
              onPress={() => {
                onChange(null);
                onClose();
              }}
              className="h-16 flex-1"
            >
              <Text skipTranslate numberOfLines={1} className="shrink text-base leading-7 font-bold text-foreground">
                {t('clear', 'Clear')}
              </Text>
            </Button>
          ) : null}
          <Button
            onPress={() => {
              onChange(draft);
              onClose();
            }}
            className="h-16 flex-[2]"
          >
            <Text skipTranslate numberOfLines={1} className="shrink text-lg leading-8 font-bold text-primary-foreground">
              {t('gate_show_period', 'Show {period}', { period: periodLabel(draft, locale) })}
            </Text>
          </Button>
        </View>
      }
    >
      <View className="gap-4 py-2">
        <TabBar
          tabs={[
            { key: 'DAY', label: t('gate_unit_date', 'Date') },
            { key: 'MONTH', label: t('gate_unit_month', 'Month') },
            { key: 'YEAR', label: t('gate_unit_year', 'Year') },
          ]}
          activeTab={draft.unit}
          onTabChange={(unit) => setDraft({ ...draft, unit: unit as PeriodUnit })}
          variant="pill"
        />
        {draft.unit === 'DAY' ? (
          <MiniCalendar
            value={draft.date}
            onChange={(date) => setDraft({ unit: 'DAY', date })}
            min={new Date(years[0], 0, 1)}
            max={today}
          />
        ) : null}
        {draft.unit === 'MONTH' ? (
          <>
            {yearRow}
            <View className="flex-row flex-wrap gap-2">
              {Array.from({ length: 12 }, (_, m) => {
                const first = new Date(year, m, 1);
                return choice(first.toLocaleDateString(locale, { month: 'short' }), m === draft.date.getMonth(), first, first > today);
              })}
            </View>
          </>
        ) : null}
        {draft.unit === 'YEAR' ? yearRow : null}
        <Text skipTranslate className="text-sm leading-6 font-medium text-muted-foreground">
          {t('gate_logs_kept', 'Visitor logs are kept for 30 days.')}
        </Text>
      </View>
    </BottomSheet>
  );
}
