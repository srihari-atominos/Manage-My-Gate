import React from 'react';
import { Image, View } from 'react-native';
import { CalendarRange, Car, Package, QrCode, Repeat, Ticket, UserCheck, Users, type LucideIcon } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { residentCardShadow } from '@/components/ui/residentCard';
import { Button } from '@/components/ui/button';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { Text } from '@/components/ui/text';
import { NAVY } from '@/lib/theme/navy';
import { PressableScale } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { PassTypeKey } from '@/src/features/visitor/mocks/visitorMocks';
import { useTranslation } from '@/src/utils/i18n';
import { localeFor } from '@/src/utils/i18n/locale';

const KINDS: Record<PassTypeKey, { icon: LucideIcon; label: [string, string] }> = {
  GUEST: { icon: Ticket, label: ['pass_kind_guest', 'Guest pass'] },
  GROUP: { icon: Users, label: ['pass_kind_group', 'Group visit'] },
  CAB: { icon: Car, label: ['pass_kind_cab', 'Cab / Auto'] },
  DELIVERY: { icon: Package, label: ['pass_kind_delivery', 'Delivery'] },
  SERVICE: { icon: UserCheck, label: ['pass_kind_service', 'Service / Maid staff'] },
};

/** What the ticket prints, from a list pass or a raw one. */
export function ticketFacts(pass: any) {
  const raw = pass.rawPass ?? pass;
  const kind: PassTypeKey = raw.isGroupPass ? 'GROUP' : KINDS[raw.passType as PassTypeKey] ? raw.passType : 'GUEST';
  const maxUses = Number(raw.usageLimit?.maxUses) || undefined;
  return {
    kind,
    code: pass.code || raw.shortKey || '',
    validUntil: pass.validUntil || raw.validity?.endDate,
    entry: kind === 'GROUP' || !maxUses ? undefined : maxUses === 1 ? ('SINGLE' as const) : ('MULTIPLE' as const),
  };
}

interface Props {
  pass: any;
  name: string;
  photoUrl?: string;
  initials: string;
  /** Second line: villa, vehicle or phone. */
  detail: string;
  badge: { label: string; variant: StatusVariant };
  /** A pass that still opens the gate is navy; one that is over is grey. */
  live: boolean;
  onPress: () => void;
  onShowCode: () => void;
  className?: string;
}

/** A resident's pass as a ticket: who above the tear line, the gate code below it. */
export function ResidentPassTicket({ pass, name, photoUrl, initials, detail, badge, live, onPress, onShowCode, className }: Props) {
  const { t, language } = useTranslation();
  const { kind, code, validUntil, entry } = ticketFacts(pass);
  const until = validUntil
    ? new Date(validUntil).toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
  const quiet = live ? 'text-white/70' : 'text-muted-foreground';

  return (
    <View className={cn('rounded-3xl bg-card', className)} style={residentCardShadow}>
      <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`${name}. ${t(...KINDS[kind].label)}. ${badge.label}`}>
        <View
          testID={live ? 'ticket-live' : 'ticket-over'}
          className={cn('gap-3 rounded-t-3xl p-4', !live && 'border border-b-0 border-border bg-muted')}
          style={live ? { backgroundColor: NAVY } : undefined}
        >
          <View className="flex-row items-center gap-2">
            <Icon as={KINDS[kind].icon} size={16} className={quiet} />
            <Text skipTranslate numberOfLines={1} className={cn('min-w-0 flex-1 text-xs font-bold', quiet)}>{t(...KINDS[kind].label)}</Text>
            <StatusBadge label={badge.label} variant={badge.variant} size="sm" />
          </View>
          <View className="flex-row items-center gap-3">
            {photoUrl ? (
              <Image accessible={false} source={{ uri: photoUrl }} className="h-12 w-12 rounded-2xl bg-muted" resizeMode="cover" />
            ) : (
              <View className={cn('h-12 w-12 items-center justify-center rounded-2xl', live ? 'bg-white/15' : 'bg-card')}>
                <Text skipTranslate className={cn('text-base font-bold', live ? 'text-white' : 'text-muted-foreground')}>{initials}</Text>
              </View>
            )}
            <View className="min-w-0 flex-1">
              <Text skipTranslate numberOfLines={1} className={cn('text-lg font-extrabold tracking-tight', live ? 'text-white' : 'text-foreground')}>{name}</Text>
              <Text skipTranslate numberOfLines={1} className={cn('mt-0.5 text-xs font-medium', quiet)}>{detail}</Text>
            </View>
          </View>
        </View>
      </PressableScale>

      {/* The tear line, with a notch cut out of each side. */}
      <View className="h-0 justify-center">
        {/* Drawn dash by dash: iOS shows a one-sided dashed border as a solid line. */}
        <View className={cn('mx-5 flex-row justify-between', live && '-top-1')}>
          {Array.from({ length: 24 }, (_, i) => <View key={i} className={cn('h-0.5 w-1.5 rounded-full', live ? 'bg-white/60' : 'bg-input')} />)}
        </View>
        <View className="absolute -left-2.5 h-5 w-5 rounded-full bg-background" />
        <View className="absolute -right-2.5 h-5 w-5 rounded-full bg-background" />
      </View>

      <View className="gap-3 rounded-b-3xl border border-t-0 border-border px-4 pb-4 pt-4">
        {code ? (
          <View className="flex-row items-center gap-3">
            <View className="min-w-0 flex-1">
              <Text className="text-2xs font-semibold text-muted-foreground">{t('pass_code', 'Pass Code')}</Text>
              <Text skipTranslate numberOfLines={1} className={cn('text-xl font-extrabold tracking-[0.12em]', live ? 'text-foreground' : 'text-muted-foreground line-through')}>
                {code}
              </Text>
            </View>
            {live ? (
              <Button size="sm" purpose="code" variant="secondary" leftIcon={QrCode} onPress={onShowCode} accessibilityLabel={t('ticket_show_qr', 'Show QR')}>
                {t('ticket_show_qr', 'Show QR')}
              </Button>
            ) : null}
          </View>
        ) : null}
        {until || entry ? (
          <View className="flex-row flex-wrap gap-x-4 gap-y-1">
            {until ? <Fact icon={CalendarRange} text={t('gate_until', 'Until {date}', { date: until })} /> : null}
            {entry ? (
              <Fact
                icon={entry === 'SINGLE' ? Ticket : Repeat}
                text={entry === 'SINGLE' ? t('entry_single', 'Single Entry') : t('entry_multiple', 'Multiple Entry')}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Fact({ icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Icon as={icon} size={14} className="text-muted-foreground" />
      <Text skipTranslate className="text-xs font-semibold text-muted-foreground">{text}</Text>
    </View>
  );
}
