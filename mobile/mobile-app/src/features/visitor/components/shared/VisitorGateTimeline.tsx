import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { DoorOpen, CheckCircle2, LogIn, LogOut, XCircle, Package } from 'lucide-react-native';
import { visitorService } from '../../services/visitorService';
import { useAppSocket } from '@/src/hooks/useAppSocket';
import { useTranslation } from '@/src/utils/i18n';
import { cn } from '@/lib/utils';

interface TimelineStep {
  action: string;
  gateName?: string | null;
  reason?: string | null;
  occurredAt?: string;
}
interface TimelineLog {
  id: string;
  entryType: string;
  logStatus: string;
  steps: TimelineStep[];
}

const STEP_META: Record<string, { label: string; Icon: any; color: string }> = {
  REQUESTED: { label: 'Arrived at gate', Icon: DoorOpen, color: '#2563eb' },
  APPROVED: { label: 'Approved', Icon: CheckCircle2, color: '#16a34a' },
  CHECKED_IN: { label: 'Entered', Icon: LogIn, color: '#16a34a' },
  CHECKED_OUT: { label: 'Left', Icon: LogOut, color: '#737373' },
  REJECTED: { label: 'Denied', Icon: XCircle, color: '#dc2626' },
  LEFT_AT_GATE: { label: 'Left at gate', Icon: Package, color: '#d97706' },
};

const SOCKET_EVENTS = [
  'VISITOR_CHECKED_IN',
  'VISITOR_CHECKED_OUT',
  'VISITOR_PASS_UPDATED',
  'GATE_APPROVAL_REQUEST',
  'GATE_APPROVAL_RESOLVED',
];

const formatWhen = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/**
 * Live "arrived at gate -> approved -> entered -> left" timeline of one pass. Refreshes by itself when the
 * gate records a new step, and renders nothing until the pass has been used at the gate.
 */
export const VisitorGateTimeline: React.FC<{ passId?: string; active?: boolean; className?: string }> = ({ passId, active = true, className }) => {
  const [logs, setLogs] = useState<TimelineLog[]>([]);
  const { socket } = useAppSocket();
  const { t } = useTranslation();

  const load = useCallback(async () => {
    if (!passId) return;
    try {
      const res: any = await visitorService.getPassTimeline(passId);
      const list = res?.data?.data ?? res?.data ?? res;
      setLogs(Array.isArray(list) ? list : []);
    } catch {
      /* the timeline is optional; keep whatever is shown */
    }
  }, [passId]);

  useEffect(() => {
    if (active) load();
  }, [active, load]);

  useEffect(() => {
    if (!socket || !active) return;
    SOCKET_EVENTS.forEach((e) => socket.on(e, load));
    return () => {
      SOCKET_EVENTS.forEach((e) => socket.off(e, load));
    };
  }, [socket, active, load]);

  const rows = logs.flatMap((log) => log.steps.map((s, i) => ({ ...s, key: `${log.id}-${i}` })));
  if (rows.length === 0) return null;

  return (
    <View className={cn('bg-card border border-border rounded-xl p-3 gap-1', className)}>
      <Text variant="small" className="font-semibold text-foreground mb-1">
        Gate activity
      </Text>
      {rows.map((row, idx) => {
        const meta = STEP_META[row.action] || { label: row.action, Icon: CheckCircle2, color: '#737373' };
        const isLast = idx === rows.length - 1;
        return (
          <View key={row.key} className="flex-row gap-3">
            <View className="items-center">
              <View className="w-7 h-7 rounded-full items-center justify-center" style={{ backgroundColor: `${meta.color}22` }}>
                <meta.Icon size={15} color={meta.color} />
              </View>
              {!isLast ? <View className="w-px flex-1 bg-border my-0.5" /> : null}
            </View>
            <View className="flex-1 pb-3">
              <Text className="text-sm font-semibold text-foreground">
                {row.action === 'CHECKED_OUT' ? t('gate_timeline_left', meta.label) : meta.label}
              </Text>
              <Text variant="muted" className="text-xs">
                {formatWhen(row.occurredAt)}
                {row.gateName ? ` · ${row.gateName}` : ''}
              </Text>
              {row.reason ? (
                <Text variant="muted" className="text-xs">
                  {row.reason}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
};

export default VisitorGateTimeline;
