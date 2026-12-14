import React, { useState, useEffect } from 'react';
import { View, ScrollView, Share, Platform, Alert, Pressable } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  Pin,
  PinOff,
  Share2,
  Trash2,
  Users,
  Vote,
  FileText,
  Calendar,
  BarChart2,
  Download,
  Lock,
  RefreshCw,
  Edit3,
  SlidersHorizontal,
  ChevronRight,
  ArrowUpRight,
  Megaphone,
  Send,
  type LucideIcon,
} from 'lucide-react-native';
import { EngagementCardItem } from './EngagementCard';
import * as noticeBoardService from '@/src/features/noticeBoard/services/noticeBoardService';
import communityEngagementService from '../services/communityEngagementService';
import { pollApi } from '@/src/features/poll/services/pollApi';
import { PollVotersModal } from '@/src/features/poll/components/PollVotersModal';
import { useTranslation } from '@/src/utils/i18n';

const VotersModal = PollVotersModal as React.ComponentType<any>;

type RowTone = 'primary' | 'success' | 'warning' | 'info' | 'danger';

const TONE_TILE: Record<RowTone, string> = {
  primary: 'bg-primary/10',
  success: 'bg-success-soft',
  warning: 'bg-warning-soft',
  info: 'bg-info-soft',
  danger: 'bg-danger-soft',
};

const TONE_ICON: Record<RowTone, string> = {
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  info: 'text-info',
  danger: 'text-danger',
};

/** One row in the management actions sheet. `tone` tints the whole row; `iconTone` only the icon tile. */
const ActionRow = ({
  icon,
  label,
  onPress,
  tone,
  iconTone = 'primary',
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  tone?: 'success' | 'danger';
  iconTone?: RowTone;
}) => {
  const resolvedIconTone = tone ?? iconTone;
  return (
    <Pressable
      accessibilityState={{ selected: tone === 'success' }}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn(
        'min-h-[3.5rem] flex-row items-center gap-3 rounded-xl p-3 active:opacity-80',
        tone === 'success' ? 'bg-success-soft' : tone === 'danger' ? 'bg-danger-soft' : 'bg-muted'
      )}
    >
      <View
        className={cn(
          'h-10 w-10 items-center justify-center rounded-lg',
          tone ? 'bg-card' : TONE_TILE[resolvedIconTone]
        )}
      >
        <Icon as={icon} size={20} className={TONE_ICON[resolvedIconTone]} />
      </View>
      <Text
        numberOfLines={2}
        className={cn(
          'min-w-0 flex-1 text-sm font-semibold',
          tone === 'success' ? 'text-success' : tone === 'danger' ? 'text-danger' : 'text-foreground'
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
};

const SpecRow = ({ label, value }: { label: string; value: string }) => (
  <View className="flex-row items-center justify-between gap-3 py-2">
    <Text className="text-xs font-medium text-muted-foreground">{label}</Text>
    <Text numberOfLines={1} className="min-w-0 flex-1 text-right text-xs font-semibold text-foreground">
      {value}
    </Text>
  </View>
);

export interface EngagementActionsBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  item: EngagementCardItem | null;
  onActionSuccess?: () => void;
}

export const EngagementActionsBottomSheet: React.FC<EngagementActionsBottomSheetProps> = ({
  visible,
  onClose,
  item,
  onActionSuccess,
}) => {
  const router = useRouter();
  const { t, translateText } = useTranslation();

  // Pinning state
  const [isPinning, setIsPinning] = useState(false);
  const [pinnedLocal, setPinnedLocal] = useState(Boolean(item?.isPinned));

  // Poll live results state
  const [pollResults, setPollResults] = useState<any>(null);
  const [loadingResults, setLoadingResults] = useState(false);

  // Poll voters modal state
  const [votersModalVisible, setVotersModalVisible] = useState(false);
  const [voters, setVoters] = useState<any[]>([]);
  const [loadingVoters, setLoadingVoters] = useState(false);

  // Nested actions bottom sheet
  const [actionsSheetVisible, setActionsSheetVisible] = useState(false);

  // Confirmation Modals
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [closePollConfirmVisible, setClosePollConfirmVisible] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (visible && item) {
      setPinnedLocal(Boolean(item.isPinned));

      if (item.type === 'POLL') {
        setLoadingResults(true);
        pollApi
          .getPollResults(item.id)
          .then((res: any) => {
            const data = res?.data?.data || res?.data || res;
            setPollResults(data);
          })
          .catch(() => {})
          .finally(() => setLoadingResults(false));
      }
    }
  }, [visible, item]);

  if (!item) return null;

  const isNotice = item.type === 'NOTICE';

  const formatExpiryDisplay = (d?: string) => {
    if (!d) return '—';
    try {
      const date = new Date(d);
      if (isNaN(date.getTime())) return d;
      const datePart = date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      const hours = date.getHours();
      const minutes = date.getMinutes();
      const hasTime = !(hours === 0 && minutes === 0);
      if (hasTime) {
        const timePart = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `${datePart}, ${timePart}`;
      }
      return datePart;
    } catch {
      return d;
    }
  };

  // 1. Notice Pin Toggle
  const handleTogglePin = async () => {
    try {
      setIsPinning(true);
      const nextPinState = !pinnedLocal;
      await noticeBoardService.togglePin(item.id, nextPinState);
      setPinnedLocal(nextPinState);
      onActionSuccess?.();
    } catch (e: any) {
      const msg = e?.message || 'Could not update pinned state.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Action Failed', msg);
    } finally {
      setIsPinning(false);
    }
  };

  // 2. Share
  const handleShare = async () => {
    try {
      await Share.share({
        title: item.title,
        message: `${item.title}\n\n${item.subtitle || ''}`,
      });
    } catch (e) {
      console.warn('Share error:', e);
    }
  };

  // 3. Delete
  const handleConfirmDelete = async () => {
    try {
      setActionLoading(true);
      if (isNotice) {
        await noticeBoardService.deleteNotice(item.id);
      } else {
        await pollApi.deletePoll(item.id);
      }
      setDeleteConfirmVisible(false);
      onClose();
      onActionSuccess?.();
    } catch (e: any) {
      const msg = e?.message || 'Failed to delete item.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Delete Failed', msg);
    } finally {
      setActionLoading(false);
    }
  };

  // 4. Poll Close Early
  const handleConfirmClosePoll = async () => {
    try {
      setActionLoading(true);
      await pollApi.closePoll(item.id);
      setClosePollConfirmVisible(false);
      onClose();
      onActionSuccess?.();
    } catch (e: any) {
      const msg = e?.message || 'Failed to close poll.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Error', msg);
    } finally {
      setActionLoading(false);
    }
  };

  // 5. Poll Reopen
  const handleReopenPoll = async () => {
    try {
      setActionLoading(true);
      await pollApi.reopenPoll(item.id);
      onClose();
      onActionSuccess?.();
    } catch (e: any) {
      const msg = e?.message || 'Failed to reopen poll.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Error', msg);
    } finally {
      setActionLoading(false);
    }
  };

  // 6. View Voters
  const handleOpenVoters = async () => {
    try {
      setLoadingVoters(true);
      setVotersModalVisible(true);
      const res = await pollApi.getPollVoters(item.id);
      const list = res?.data?.data || res?.data?.voters || res?.data || [];
      setVoters(Array.isArray(list) ? list : []);
    } catch {
      setVoters([]);
    } finally {
      setLoadingVoters(false);
    }
  };

  // 7. Export CSV
  const handleExportCSV = async () => {
    try {
      await pollApi.exportPollCSV(item.id);
      if (Platform.OS === 'web') window.alert('Export started.');
      else Alert.alert('Export Successful', 'Ballot CSV records exported.');
    } catch (e: any) {
      const msg = e?.message || 'Failed to export CSV.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Export Failed', msg);
    }
  };

  // 7b. Edit Content via Wizard
  const handleEdit = () => {
    onClose();
    router.navigate({
      pathname: '/(resident)/community-engagement/edit' as any,
      params: {
        mode: 'edit',
        id: item.id,
        type: isNotice ? 'NOTICE' : 'POLL',
      },
    });
  };

  // 7c. Direct Publish Draft Action
  const handlePublishDraft = async () => {
    try {
      setActionLoading(true);
      if (isNotice) {
        const formData = new FormData();
        formData.append('contentType', 'NOTICE');
        formData.append('title', item.title);
        formData.append('status', 'Published');
        await communityEngagementService.updateEngagementContent(item.id, 'NOTICE', formData);
      } else {
        await pollApi.publishPoll(item.id);
      }
      setActionsSheetVisible(false);
      onClose();
      onActionSuccess?.();
    } catch (e: any) {
      const msg = typeof e === 'string' ? e : (e?.message || 'Failed to publish draft.');
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Publish Failed', msg);
    } finally {
      setActionLoading(false);
    }
  };

  // 8. Full Details Navigation
  const handleViewFullDetails = () => {
    onClose();
    router.navigate(item.route as any);
  };

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title={isNotice ? t('notice_actions_title') : t('poll_actions_title')}
        snapPoints={['88%']}
        scrollable={false}
      >
        <ScrollView className="flex-1 px-4 py-2" showsVerticalScrollIndicator={false}>
          <View className="gap-4 pb-14">
            {/* Card 1: Expiry / Voting Closes Date */}
            <View className="flex-row items-center gap-3 rounded-2xl bg-muted p-4">
              <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                <Icon as={Calendar} size={20} className="text-primary" />
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-xs font-medium text-muted-foreground">
                  {isNotice ? t('expiry_date', 'Expiry Date') : t('voting_closes')}
                </Text>
                <Text className="mt-0.5 text-sm font-bold text-foreground">
                  {formatExpiryDisplay(item.expiryDate)}
                </Text>
              </View>
            </View>

            {/* Card 2: Live Results & Quorum (Poll) OR Core Specs (Notice) */}
            {!isNotice ? (
              <View className="gap-3 rounded-2xl border border-border/60 bg-card p-4">
                <View className="flex-row items-center gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                    <Icon as={BarChart2} size={20} className="text-primary" />
                  </View>
                  <Text className="min-w-0 flex-1 text-base font-semibold text-foreground">
                    {t('live_results_quorum')}
                  </Text>
                </View>

                {loadingResults ? (
                  <Text className="py-2 text-xs font-medium text-muted-foreground">
                    {t('loading_live_ballot_distribution')}
                  </Text>
                ) : pollResults?.options && pollResults.options.length > 0 ? (
                  <View className="gap-3 pt-1">
                    {/* Quorum indicator callout */}
                    {pollResults.quorumPercentage ? (
                      <View className="rounded-xl bg-secondary p-3">
                        <Text className="text-xs font-semibold text-secondary-foreground">
                          {t('participation_quorum', { pct: pollResults.quorumPercentage })}
                        </Text>
                        <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">
                          {t('total_votes_recorded', { count: pollResults.totalVotes || 0 })}
                        </Text>
                      </View>
                    ) : null}

                    {/* Option tallies */}
                    <View className="gap-3">
                      {pollResults.options.map((opt: any, idx: number) => {
                        const total = pollResults.totalVotes || 0;
                        const count = opt.votesCount || 0;
                        const pct = total > 0 ? Math.round((count / total) * 100) : 0;

                        return (
                          <View key={opt._id || idx} className="gap-2">
                            <View className="flex-row items-center justify-between gap-2">
                              <Text className="min-w-0 flex-1 text-xs font-medium text-foreground">
                                {translateText(opt.text)}
                              </Text>
                              <Text className="text-xs font-bold text-primary-ink">
                                {count} ({pct}%)
                              </Text>
                            </View>
                            <View className="h-2 overflow-hidden rounded-full bg-sunken">
                              <View
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${pct}%` }}
                              />
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                ) : (
                  <Text className="py-2 text-xs font-medium text-muted-foreground">
                    {item.status.toUpperCase() === 'DRAFT'
                      ? t('poll_has_not_been_published')
                      : t('no_votes_recorded_yet')}
                  </Text>
                )}
              </View>
            ) : (
              <View className="gap-3 rounded-2xl border border-border/60 bg-card p-4">
                <View className="flex-row items-center gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                    <Icon as={Megaphone} size={20} className="text-primary" />
                  </View>
                  <Text className="min-w-0 flex-1 text-base font-semibold text-foreground">
                    {t('core_specifications')}
                  </Text>
                </View>

                <View className="border-t border-border/60 pt-1">
                  <SpecRow label={t('category', 'Category')} value={translateText(item.category) || t('general', 'General')} />
                  <SpecRow label={t('priority', 'Priority')} value={translateText(item.priority) || t('priority_medium', 'Medium')} />
                  <SpecRow
                    label={t('signoff_compliance')}
                    value={item.requiresAcknowledgement ? t('mandatory_signoff') : t('not_required', 'Not Required')}
                  />
                  <SpecRow
                    label={t('pinned_status')}
                    value={pinnedLocal ? t('pinned_to_top') : t('standard_feed')}
                  />
                </View>
              </View>
            )}

            {/* MANAGEMENT Section */}
            <View className="gap-3">
              <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                {t('management')}
              </Text>

              {/* Actions Button */}
              <Pressable
                onPress={() => setActionsSheetVisible(true)}
                className="min-h-touch flex-row items-center justify-between rounded-2xl bg-secondary p-4 active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel={t('actions')}
              >
                <View className="flex-row items-center gap-3">
                  <Icon as={SlidersHorizontal} size={20} className="text-primary" />
                  <Text className="text-sm font-semibold text-secondary-foreground">
                    {t('actions')}
                  </Text>
                </View>
                <Icon as={ChevronRight} size={20} className="text-muted-foreground" />
              </Pressable>
            </View>

            {/* Primary View Action Button */}
            <View className="pt-2">
              <Button
                size="lg"
                onPress={handleViewFullDetails}
                leftIcon={isNotice ? FileText : Vote}
                rightIcon={ArrowUpRight}
                className="w-full"
                accessibilityLabel={isNotice ? t('view_full_notice') : t('view_full_ballot')}
              >
                {isNotice ? t('view_full_notice') : t('view_full_ballot')}
              </Button>
            </View>
          </View>
        </ScrollView>
      </BottomSheet>

      {/* Secondary Management Actions Bottom Sheet */}
      <BottomSheet
        visible={actionsSheetVisible}
        onClose={() => setActionsSheetVisible(false)}
        title={t('actions')}
      >
        <View className="gap-2 px-1 pb-6 pt-1">
          {/* Direct Publish Draft Option */}
          {item.status.toUpperCase() === 'DRAFT' && (
            <ActionRow
              icon={Send}
              tone="success"
              label={isNotice ? t('publish_notice_now', 'Publish Notice Now') : t('publish_poll_now', 'Publish Poll Now')}
              onPress={() => {
                setActionsSheetVisible(false);
                handlePublishDraft();
              }}
            />
          )}

          {/* Edit */}
          <ActionRow
            icon={Edit3}
            label={isNotice ? t('edit_notice') : t('edit_poll')}
            onPress={() => {
              setActionsSheetVisible(false);
              handleEdit();
            }}
          />

          {/* Close Early / Reopen or Pin / Unpin */}
          {isNotice ? (
            <ActionRow
              icon={pinnedLocal ? PinOff : Pin}
              iconTone="warning"
              label={pinnedLocal ? t('unpin') : t('pin_to_top')}
              onPress={() => {
                setActionsSheetVisible(false);
                handleTogglePin();
              }}
            />
          ) : item.status.toUpperCase() === 'ACTIVE' ? (
            <ActionRow
              icon={Lock}
              iconTone="warning"
              label={t('close_early')}
              onPress={() => {
                setActionsSheetVisible(false);
                setClosePollConfirmVisible(true);
              }}
            />
          ) : item.status.toUpperCase() === 'CLOSED' ? (
            <ActionRow
              icon={RefreshCw}
              label={t('reopen_poll')}
              onPress={() => {
                setActionsSheetVisible(false);
                handleReopenPoll();
              }}
            />
          ) : null}

          {/* Audit Voters (Poll only) */}
          {!isNotice ? (
            <ActionRow
              icon={Users}
              iconTone="info"
              label={t('audit_voters')}
              onPress={() => {
                setActionsSheetVisible(false);
                handleOpenVoters();
              }}
            />
          ) : null}

          {/* Export CSV (Poll only) */}
          {!isNotice ? (
            <ActionRow
              icon={Download}
              iconTone="success"
              label={t('export_csv')}
              onPress={() => {
                setActionsSheetVisible(false);
                handleExportCSV();
              }}
            />
          ) : null}

          {/* Share */}
          <ActionRow
            icon={Share2}
            iconTone="info"
            label={isNotice ? t('share_notice') : t('share_poll')}
            onPress={() => {
              setActionsSheetVisible(false);
              handleShare();
            }}
          />

          {/* Delete */}
          <ActionRow
            icon={Trash2}
            tone="danger"
            label={t('delete')}
            onPress={() => {
              setActionsSheetVisible(false);
              setDeleteConfirmVisible(true);
            }}
          />
        </View>
      </BottomSheet>

      {/* Confirmation Modal for Delete */}
      <ConfirmationModal
        visible={deleteConfirmVisible}
        title={`${t('delete')} ${isNotice ? t('notice') : t('poll')}?`}
        message={`${t('confirm_delete', 'Are you sure you want to delete')} "${item.title}"?`}
        variant="danger"
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteConfirmVisible(false)}
        loading={actionLoading}
      />

      {/* Confirmation Modal for Closing Poll Early */}
      <ConfirmationModal
        visible={closePollConfirmVisible}
        title={t('close_poll_early')}
        message={t('close_poll_confirm_msg', 'Closing this poll will prevent residents from submitting any further votes. The current results will be finalized.')}
        variant="warning"
        confirmLabel={t('close_early')}
        cancelLabel={t('cancel')}
        onConfirm={handleConfirmClosePoll}
        onCancel={() => setClosePollConfirmVisible(false)}
        loading={actionLoading}
      />

      {/* Poll Voters Inspection Modal */}
      <VotersModal
        visible={votersModalVisible}
        onClose={() => setVotersModalVisible(false)}
        poll={item}
        voters={voters}
        loading={loadingVoters}
      />
    </>
  );
};

export default EngagementActionsBottomSheet;
