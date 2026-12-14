import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSelector } from 'react-redux';
import { BarChart3, ChevronRight, Megaphone, type LucideIcon } from 'lucide-react-native';

import { Text } from '../ui/text';
import { Icon } from '../ui/icon';
import { useRouter } from '../../src/utils/safeRouter';
import { useTranslation } from '../../src/utils/i18n';
import { isFeatureAllowedForUser } from '../../src/utils/rbac';
import { ALL_AVAILABLE_FEATURES } from '../../src/features/dashboard/dashboardCatalog';
import * as noticeBoardService from '../../src/features/noticeBoard/services/noticeBoardService';
import { pollApi } from '../../src/features/poll/services/pollApi';

interface UpdateItem {
  id: string;
  title: string;
  detail: string;
  route: string;
}

/** `null` while loading, `'error'` when the request failed. */
type PanelState = UpdateItem[] | null | 'error';

const LIMIT = 3;

function listFrom(response: any, key: string): any[] {
  const payload = response?.data?.data || response?.data;
  const list = Array.isArray(payload?.[key]) ? payload[key] : payload;
  return Array.isArray(list) ? list.filter((entry) => entry?._id).slice(0, LIMIT) : [];
}

function UpdatesPanel({ title, icon, items, emptyText, onSeeAll, onOpen }: {
  title: string;
  icon: LucideIcon;
  items: PanelState;
  emptyText: string;
  onSeeAll: () => void;
  onOpen: (route: string) => void;
}) {
  const { t } = useTranslation();
  const message =
    items === null ? t('loading', 'Loading…')
    : items === 'error' ? t('updates_unavailable', 'Could not load. Open to try again.')
    : items.length === 0 ? emptyText
    : null;

  return (
    <View className="min-w-0 flex-1 rounded-3xl border border-border/50 bg-card px-4 py-2">
      <Pressable
        onPress={onSeeAll}
        accessibilityRole="button"
        accessibilityLabel={title}
        className="min-h-touch flex-row items-center gap-3 active:opacity-70">
        <Icon as={icon} size={18} className="text-primary" />
        <Text accessibilityRole="header" numberOfLines={1} className="min-w-0 flex-1 text-base font-bold tracking-tight text-foreground">
          {title}
        </Text>
        <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
      </Pressable>

      {message ? (
        <Text className="border-t border-border/50 py-4 text-sm font-medium text-muted-foreground">{message}</Text>
      ) : (
        (items as UpdateItem[]).map((item) => (
          <Pressable
            key={item.id}
            onPress={() => onOpen(item.route)}
            accessibilityRole="button"
            className="min-h-touch justify-center gap-0.5 border-t border-border/50 py-3 active:opacity-70">
            <Text skipTranslate numberOfLines={2} className="text-sm font-semibold text-foreground">{item.title}</Text>
            <Text numberOfLines={1} className="text-2xs font-medium text-muted-foreground">{item.detail}</Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

/** Latest notices and active polls, shown on tablets where the home screen has room for them. */
export function CommunityUpdates() {
  const router = useRouter();
  const { t } = useTranslation();
  const user = useSelector((state: any) => state.auth?.user ?? null);
  const feature = ALL_AVAILABLE_FEATURES.find((item) => item.id === 'notices_active_board');
  const allowed = feature ? isFeatureAllowedForUser(feature, user) : false;

  const [notices, setNotices] = useState<PanelState>(null);
  const [polls, setPolls] = useState<PanelState>(null);

  useFocusEffect(
    useCallback(() => {
      if (!allowed) return;
      let active = true;

      noticeBoardService
        .getNotices({ limit: LIMIT, sort: 'latest', status: 'Published' })
        .then((response: any) => {
          if (!active) return;
          setNotices(listFrom(response, 'notices').map((notice) => ({
            id: notice._id,
            title: notice.title || 'Untitled Notice',
            detail: notice.category ? `${notice.category} Notice` : 'Notice',
            route: `/(resident)/notices/${notice._id}`,
          })));
        })
        .catch(() => active && setNotices('error'));

      pollApi
        .getActivePolls({ limit: LIMIT, sort: 'latest' })
        .then((response: any) => {
          if (!active) return;
          setPolls(listFrom(response, 'polls').map((poll) => ({
            id: poll._id,
            title: poll.question || 'Untitled Poll',
            detail: `${poll.options?.length || 0} options`,
            route: `/(resident)/polls/${poll._id}`,
          })));
        })
        .catch(() => active && setPolls('error'));

      return () => {
        active = false;
      };
    }, [allowed, user?.orgId]),
  );

  if (!allowed) return null;

  const open = (route: string) => router.push(route as any);
  const seeAll = () => open('/(resident)/notices/active-board');

  return (
    <View className="w-full flex-row items-start gap-4">
      <UpdatesPanel
        title={t('latest_notices', 'Latest notices')}
        icon={Megaphone}
        items={notices}
        emptyText={t('no_notices_yet', 'No published notices yet.')}
        onSeeAll={seeAll}
        onOpen={open}
      />
      <UpdatesPanel
        title={t('active_polls', 'Active polls')}
        icon={BarChart3}
        items={polls}
        emptyText={t('no_active_polls', 'No active polls right now.')}
        onSeeAll={seeAll}
        onOpen={open}
      />
    </View>
  );
}

export default CommunityUpdates;
