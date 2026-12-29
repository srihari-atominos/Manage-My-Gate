import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  Car,
  Package,
  Wrench,
  User,
  ShieldAlert,
  Clock,
  LogOut,
  MapPin,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react-native';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';
import { usePassWording } from '@/src/features/visitor/utils/passWording';
import { useTheme } from '@/lib/theme';
import { useUiPersona } from '@/src/features/persona/useUiPersona';

export interface AdminGateLogItem {
  _id: string;
  visitorName?: string;
  phone?: string;
  passType?: string;
  category?: string;
  code?: string;
  shortKey?: string;
  vehicleNo?: string;
  villaNumber?: string;
  unitNumber?: string;
  guardName?: string;
  gateName?: string;
  entryTime?: string | Date;
  exitTime?: string | Date;
  status?: string;
  isBlacklisted?: boolean;
  purpose?: string;
  provider?: string;
  rawPass?: any;
}

export interface AdminGateLogCardProps {
  log: AdminGateLogItem;
  onPress?: (log: AdminGateLogItem) => void;
  onForceCheckout?: (log: AdminGateLogItem) => void;
  className?: string;
}

export const AdminGateLogCard: React.FC<AdminGateLogCardProps> = ({
  log,
  onPress,
  onForceCheckout,
  className,
}) => {
  const { t, translateText, language } = useTranslation();
  const word = usePassWording();
  const { colors } = useTheme();
  const isGuard = useUiPersona() === 'guard';
  // Two equal buttons for guards.
  const actionClass = isGuard ? 'h-12 min-w-0 flex-1 px-2' : undefined;
  const visitorName = log.visitorName || log.rawPass?.visitorName || 'Visitor';
  const passType = (log.passType || log.category || log.rawPass?.passType || 'GUEST').toUpperCase();
  const shortKey = log.code || log.shortKey || log.rawPass?.shortKey || log.rawPass?.code || 'N/A';
  const vehicleNo = log.vehicleNo || log.rawPass?.vehicleDetails?.plateNumber || log.rawPass?.vehicleNo;
  const villa = log.villaNumber || log.unitNumber || log.rawPass?.villaNumber || log.rawPass?.unitNumber;
  const guard = log.guardName || log.rawPass?.guardName || '—';
  const gate = log.gateName || log.rawPass?.gateName || '—';
  const status = (log.status || log.rawPass?.status || 'ACTIVE').toUpperCase();
  const isInside = status === 'ACTIVE' || status === 'CHECKED_IN' || status === 'INSIDE';

  // Status variant mapping
  const statusVariant: StatusVariant =
    status === 'ACTIVE' || status === 'CHECKED_IN' || status === 'INSIDE'
      ? 'success'
      : status === 'PENDING'
      ? 'warning'
      : status === 'REVOKED' || status === 'DENIED' || status === 'BLOCKED'
      ? 'danger'
      : 'neutral';

  const statusLabel =
    status === 'ACTIVE' || status === 'CHECKED_IN' || status === 'INSIDE'
      ? 'CHECKED-IN'
      : status;

  // Icon configuration
  const getIconConfig = () => {
    if (log.isBlacklisted || status === 'BLOCKED' || status === 'DENIED') {
      return { icon: ShieldAlert, bg: colors.dangerSoft, fg: colors.danger };
    }
    if (passType === 'CAB') return { icon: Car, bg: colors.secondary, fg: colors.primary };
    if (passType === 'DELIVERY') return { icon: Package, bg: colors.warningSoft, fg: colors.warning };
    if (passType === 'SERVICE') return { icon: Wrench, bg: colors.infoSoft, fg: colors.info };
    return { icon: User, bg: colors.secondary, fg: colors.primary };
  };

  const { icon: LeftIconComponent, bg: iconBg, fg: iconFg } = getIconConfig();

  // Duration calculation
  const formatDuration = () => {
    if (!log.entryTime) return null;
    const start = new Date(log.entryTime).getTime();
    const end = log.exitTime ? new Date(log.exitTime).getTime() : Date.now();
    const diffMins = Math.max(0, Math.floor((end - start) / 60000));
    const hrs = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    if (hrs > 0) return t('gate_hours_minutes', '{h}h {m}m', { h: hrs, m: mins });
    return t('gate_minutes_short', '{m}m', { m: mins });
  };

  const passLine = () => {
    const kind = language === 'en' ? passType : passType === 'WALK_IN' ? t('gate_walk_in', 'Walk in') : translateText(passType);
    const type = `${kind}${log.provider ? ` (${log.provider})` : ''}`;
    // "N/A" tells a guard nothing.
    if (isGuard && shortKey === 'N/A') return type;
    return `${t('gate_pass_number', 'Pass #{code}', { code: shortKey })} • ${type}`;
  };

  const durationStr = formatDuration();

  return (
    <View className={cn('gap-3 rounded-2xl bg-card border border-border p-4 shadow-xs', className)}>
      <View className="flex-row items-center gap-3">
        <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: iconBg }}>
          <LeftIconComponent size={20} color={iconFg} />
        </View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-sm font-bold text-foreground">
            {translateText(visitorName)}
          </Text>
          <Text skipTranslate numberOfLines={2} className={cn('mt-0.5 text-xs font-medium text-muted-foreground', isGuard && 'leading-5')}>
            {passLine()}
          </Text>
        </View>
        <StatusBadge label={word(statusLabel)} variant={statusVariant} size="sm" />
      </View>

      <View className="gap-3">
        {/* Metadata well */}
        <View className="gap-2 rounded-xl bg-muted p-3">
          <View className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <View className="min-w-0 shrink flex-row items-center gap-2">
              <Icon as={ShieldCheck} size={14} className="shrink-0 text-muted-foreground" />
              <Text className="shrink text-xs font-medium text-muted-foreground" numberOfLines={1}>
                {guard} • <Text className="text-xs font-semibold text-foreground">{gate}</Text>
              </Text>
            </View>

            {villa ? (
              <View className={cn('flex-row items-center', isGuard ? 'gap-2' : 'gap-1')}>
                <Icon as={MapPin} size={14} className="text-muted-foreground" />
                <Text className="text-xs font-semibold text-foreground">Villa {villa}</Text>
              </View>
            ) : null}
          </View>

          {vehicleNo ? (
            <View className="flex-row items-center justify-between gap-3 border-t border-border pt-2">
              <Text className="text-2xs font-medium text-muted-foreground">{t('vehicle_plate', 'Vehicle Plate:')}</Text>
              <Text className="font-mono text-2xs font-bold text-foreground">{vehicleNo}</Text>
            </View>
          ) : null}

          {durationStr && isInside ? (
            <View className="flex-row items-center justify-between gap-3 border-t border-border pt-2">
              <View className="flex-row items-center gap-2">
                <Icon as={Clock} size={13} className="text-success" />
                <Text className="text-2xs font-semibold text-success">{t('duration_inside', 'Duration Inside:')}</Text>
              </View>
              <Text skipTranslate className="text-2xs font-bold text-foreground">{durationStr}</Text>
            </View>
          ) : null}
        </View>

        {/* Action Button Row */}
        {isGuard && !onPress && !(isInside && onForceCheckout) ? null : (
        <View className={cn('flex-row items-center justify-end gap-2', !isGuard && 'flex-wrap')}>
          {isInside && onForceCheckout ? (
            <Button
              variant="destructive"
              size="sm"
              onPress={() => onForceCheckout(log)}
              className={actionClass}
            >
              <LogOut size={15} color={colors.onDestructive} />
              <Text numberOfLines={1} className={cn('text-xs font-bold text-destructive-foreground', isGuard && 'shrink leading-5')}>
                {isGuard ? t('check_out', 'Check Out') : t('force_check_out', 'Force Check-Out')}
              </Text>
            </Button>
          ) : null}

          {onPress ? (
            <Button variant="secondary" size="sm" onPress={() => onPress(log)} className={actionClass}>
              <Text numberOfLines={1} className={cn('text-xs font-semibold text-foreground', isGuard && 'shrink leading-5')}>
                {isGuard ? t('gate_check_history', 'Check History') : t('inspect_trail', 'Inspect Trail')}
              </Text>
              <Icon as={ChevronRight} size={15} className="text-muted-foreground" />
            </Button>
          ) : null}
        </View>
        )}
      </View>
    </View>
  );
};

export default AdminGateLogCard;
