import * as React from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ChevronRight, Megaphone } from 'lucide-react-native';

import { Text } from '../ui/text';
import { Icon } from '../ui/icon';
import { TodayBento, type TodayTile } from './TodayBento';
import { useRouter } from '../../src/utils/safeRouter';
import { useTranslation } from '../../src/utils/i18n';
import { isFeatureAllowedForUser } from '../../src/utils/rbac';
import { useAuth } from '../../src/features/auth/hooks/useAuth';
import { useBilling } from '../../src/features/billing/hooks/useBilling';
import { useComplaints } from '../../src/features/complaints/hooks/useComplaints';
import { useVisitorPass } from '../../src/features/visitor/hooks/useVisitorPass';
import * as noticeBoardService from '../../src/features/noticeBoard/services/noticeBoardService';

/**
 * The home screen's first answer to "is anything waiting for me?".
 *
 * Every tile is gated by the same `isFeatureAllowedForUser` rules the quick
 * actions use, so a guard never sees "my dues" and a resident never sees
 * figures meant for an admin. A tile the role cannot open is not rendered —
 * never rendered empty or disabled, which would advertise a screen that is not
 * theirs.
 */

/** Statuses that mean a ticket is finished. Everything else still needs someone. */
const CLOSED_TICKET_STATUSES = new Set([
  'completed',
  'closed',
  'cancelled',
  'rejected',
  'resolved',
]);

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** A pass counts for today if today falls inside its validity window. */
const isExpectedToday = (pass: any): boolean => {
  const status = String(pass?.status || '').toUpperCase();
  if (status !== 'PENDING' && status !== 'ACTIVE') return false;

  const today = new Date();
  const from = pass?.validFrom ? new Date(pass.validFrom) : null;
  const until = pass?.validUntil ? new Date(pass.validUntil) : null;
  if (from && !isNaN(from.getTime()) && isSameDay(from, today)) return true;
  if (from && until && !isNaN(from.getTime()) && !isNaN(until.getTime())) {
    return from.getTime() <= today.getTime() && today.getTime() <= until.getTime();
  }
  return false;
};

const formatAmount = (amount: number): string => {
  // Lakhs stay readable as lakhs; a seven-digit rupee figure in a 150pt tile
  // shrinks to the point where the user cannot read the number at all.
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
};

export function NeedsYouToday() {
  const router = useRouter();
  const { t } = useTranslation();
  const { user } = useAuth();

  const canSeeDues = React.useMemo(
    () =>
      isFeatureAllowedForUser(
        { id: 'billing_my_invoices', permission: 'billing:my_invoices', categoryKey: 'financial_billing' },
        user,
      ),
    [user],
  );
  const canSeeTickets = React.useMemo(
    () =>
      isFeatureAllowedForUser(
        { id: 'complaints_track_requests', permission: 'complaints:track_requests', categoryKey: 'complaints_helpdesk' },
        user,
      ),
    [user],
  );
  const canSeeVisitors = React.useMemo(
    () =>
      isFeatureAllowedForUser(
        { id: 'visitor_resident_passes', permission: 'visitor:resident', categoryKey: 'visitor_management' },
        user,
      ),
    [user],
  );
  const canSeeNotices = React.useMemo(
    () =>
      isFeatureAllowedForUser(
        { id: 'notices_active_board', permission: 'notices:active_board', categoryKey: 'notice_board_polls' },
        user,
      ),
    [user],
  );

  const { activeDues, loadResidentDues, loadingStates } = useBilling();
  const { complaints, fetchComplaints } = useComplaints();
  const { dashboard, fetchDashboardData } = useVisitorPass();

  const [notice, setNotice] = React.useState<{ id: string; title: string } | null>(null);
  const [loaded, setLoaded] = React.useState(false);

  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      const work: Promise<unknown>[] = [];

      if (canSeeDues) work.push(Promise.resolve(loadResidentDues()));
      if (canSeeTickets) work.push(Promise.resolve(fetchComplaints({ page: 1, limit: 50 })));
      if (canSeeVisitors) work.push(Promise.resolve(fetchDashboardData()));
      if (canSeeNotices) {
        work.push(
          noticeBoardService
            .getNotices({ limit: 1, sort: 'latest', status: 'Published' })
            .then((response: any) => {
              if (!active) return;
              const payload = response?.data?.data || response?.data;
              const list = Array.isArray(payload?.notices) ? payload.notices : payload;
              const latest = Array.isArray(list) ? list.find((entry: any) => entry?._id) : null;
              setNotice(latest ? { id: latest._id, title: latest.title || t('untitled_notice', 'Untitled notice') } : null);
            })
            // A failed notice fetch leaves the line out rather than showing an
            // error on the home screen: the tiles beside it are still useful.
            .catch(() => active && setNotice(null)),
        );
      }

      Promise.allSettled(work).then(() => active && setLoaded(true));

      return () => {
        active = false;
      };
    }, [canSeeDues, canSeeTickets, canSeeVisitors, canSeeNotices, loadResidentDues, fetchComplaints, fetchDashboardData, t]),
  );

  const amountDue = Number(activeDues?.totalPortfolioDue || 0);
  const openTickets = React.useMemo(() => {
    if (!Array.isArray(complaints)) return 0;
    return complaints.filter(
      (item: any) => !CLOSED_TICKET_STATUSES.has(String(item?.status || '').toLowerCase()),
    ).length;
  }, [complaints]);
  const visitorsToday = React.useMemo(() => {
    const passes = dashboard?.recentPasses;
    if (!Array.isArray(passes)) return 0;
    return passes.filter(isExpectedToday).length;
  }, [dashboard?.recentPasses]);

  const cards: TodayTile[] = [];
  if (canSeeDues) {
    cards.push({
      id: 'dues',
      title: t('amount_due', 'Amount due'),
      value: amountDue > 0 ? formatAmount(amountDue) : t('all_settled', 'Settled'),
      // The colour is the information: an outstanding balance is the one thing
      // on this strip that costs the user money if ignored.
      variant: amountDue > 0 ? 'warning' : 'success',
      iconName: 'CreditCard',
      // With a balance the button says what to do; without one there is
      // nothing to pay, so the tile says that instead of offering a button.
      subtitle: amountDue > 0 ? undefined : t('nothing_outstanding', 'Nothing outstanding'),
      actionLabel: amountDue > 0 ? t('pay_now', 'Pay now') : undefined,
      onPress: () => router.push('/(resident)/billing/my-dues' as any),
    });
  }
  if (canSeeTickets) {
    cards.push({
      id: 'tickets',
      // Not "Open tickets": `Text` auto-translates its own children, and that
      // phrase normalises to the `open_tickets` key, which the dictionary binds
      // to the complaints dashboard's "REPORTED" column header. The subtitle
      // carries the state instead.
      title: t('tickets', 'Tickets'),
      value: openTickets,
      variant: openTickets > 0 ? 'info' : 'success',
      iconName: 'Wrench',
      subtitle: openTickets > 0 ? t('in_progress', 'In progress') : t('all_clear', 'All clear'),
      onPress: () => router.push('/(resident)/complaints/my-tickets' as any),
    });
  }
  if (canSeeVisitors) {
    cards.push({
      id: 'visitors',
      // "Visitors today" wraps to two lines in a small tile and
      // then drags the tile taller; the subtitle carries "today".
      title: t('home_visitors', 'Visitors'),
      value: visitorsToday,
      variant: 'default',
      iconName: 'Users',
      subtitle: visitorsToday > 0 ? t('home_expected_today', 'Expected today') : t('home_none_today', 'None today'),
      onPress: () => router.push('/(resident)/visitor' as any),
    });
  }

  if (cards.length === 0 && !notice) return null;

  return (
    <View className="w-full gap-3">
      <Text accessibilityRole="header" className="text-base font-bold tracking-tight text-foreground">
        {t('needs_you_today', 'Needs you today')}
      </Text>

      {cards.length > 0 ? (
        <TodayBento
          tiles={cards}
          // Only the very first load shows placeholders. On every later focus
          // the previous figures stay on screen while they refresh, so the
          // home screen does not flash grey each time the user comes back.
          loading={!loaded && !!loadingStates?.fetchDues}
        />
      ) : null}

      {notice ? (
        <Pressable
          onPress={() => router.push(`/(resident)/notices/${notice.id}` as any)}
          accessibilityRole="button"
          accessibilityLabel={`${t('latest_notice', 'Latest notice')}: ${notice.title}`}
          className="min-h-touch flex-row items-center gap-3 border-b border-border px-1 pb-3 active:opacity-70">
          <View className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Icon as={Megaphone} size={18} className="text-primary-ink" />
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-2xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('latest_notice', 'Latest notice')}
            </Text>
            <Text skipTranslate numberOfLines={1} className="text-sm font-semibold text-foreground">
              {notice.title}
            </Text>
          </View>
          <Icon as={ChevronRight} size={18} className="shrink-0 text-muted-foreground" />
        </Pressable>
      ) : null}
    </View>
  );
}

export default NeedsYouToday;
