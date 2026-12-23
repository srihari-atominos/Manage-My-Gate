import React, { useEffect, useState } from 'react';
import { View, Alert, Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { Lock, ShieldCheck } from 'lucide-react-native';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { Button } from '@/components/common/Button';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { Text } from '@/components/ui/text';
import { LoadingState } from '@/components/ds/LoadingState';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView, useTheme } from '@/lib/theme';

import { usePolls } from '../hooks/usePolls.js';
import { PollVotingSection } from '../components/PollVotingSection';
import { PollResultsView } from '../components/PollResultsView';
import { PollVotersModal } from '../components/PollVotersModal';
import { PollEngagementBar } from '../components/PollEngagementBar';
import { checkIsAdmin } from '@/src/utils/rbac';
import { useTranslation } from '@/src/utils/i18n';

/**
 * PollDetailScreen Component (Pure JSX)
 * Detailed view of a single community poll.
 * Features:
 * - Poll header & status badge
 * - Audience and governance configuration detail section
 * - Interactive voting card (single/multiple choice + unit input)
 * - Live results breakdown with quorum progress meter
 * - Administrative controls (Close Poll, View Voters Turnout modal)
 */
export default function PollDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();

  const {
    selectedPoll,
    results,
    voters,
    loading,
    voting,
    user,
    canClose,
    canViewVoters,
    loadPollById,
    loadResults,
    loadVoters,
    castVote,
    closeExistingPoll,
    reactToPoll,
  } = usePolls();

  const [votersModalOpen, setVotersModalOpen] = useState(false);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [closeLoading, setCloseLoading] = useState(false);

  const isCommunityAdmin = checkIsAdmin(user);

  useEffect(() => {
    if (id) {
      loadPollById(id);
      loadResults(id);
    }
  }, [id, loadPollById, loadResults]);

  const rawPoll = selectedPoll?.poll || selectedPoll?.data || selectedPoll;
  const poll =
    rawPoll &&
    (!id ||
      !rawPoll._id ||
      String(rawPoll._id) === String(id) ||
      String(rawPoll.id) === String(id))
      ? rawPoll
      : rawPoll;

  const handleVote = async (votePayload) => {
    try {
      await castVote(id, votePayload);
      loadResults(id);
    } catch (err) {
      if (Platform.OS === 'web') {
        window.alert('Failed to cast vote: ' + (err?.message || 'Unknown error'));
      } else {
        Alert.alert('Voting Error', err?.message || 'Failed to submit vote.');
      }
    }
  };

  const handleOpenVoters = () => {
    loadVoters(id);
    setVotersModalOpen(true);
  };

  const handleConfirmClose = async () => {
    try {
      setCloseLoading(true);
      await closeExistingPoll(id);
      setCloseConfirmOpen(false);
      loadPollById(id);
      loadResults(id);
      if (Platform.OS === 'web') {
        window.alert('Poll has been closed.');
      } else {
        Alert.alert('Poll Closed', 'The poll has been closed to further voting.');
      }
    } catch (err) {
      if (Platform.OS === 'web') {
        window.alert('Failed to close poll: ' + (err?.message || 'Unknown error'));
      } else {
        Alert.alert('Error', err?.message || 'Failed to close poll');
      }
    } finally {
      setCloseLoading(false);
    }
  };

  if (!poll && loading) {
    return (
      <ScreenShell scrollable={false} title="Poll Details" iconName="BarChart2">
        <LoadingState variant="spinner" fill label="Loading poll details..." />
      </ScreenShell>
    );
  }

  if (!poll) {
    return (
      <ScreenShell scrollable={false} title="Poll Details" iconName="BarChart2">
        <View className="flex-1 items-center justify-center p-6">
          <Text className="mb-2 text-center text-lg font-bold tracking-tight text-foreground">Poll Not Found</Text>
          <Text className="mb-6 max-w-xs text-center text-xs font-medium leading-snug text-muted-foreground">
            The requested community poll could not be loaded or you do not have permission to view it.
          </Text>
          <Button variant="outline" onPress={() => router.back()}>
            Go Back
          </Button>
        </View>
      </ScreenShell>
    );
  }

  // A poll past its deadline is closed even if the server has not flipped its status yet (or a saved copy is old).
  const isExpired = poll.status === 'Active' && Boolean(poll.endDate) && new Date(poll.endDate).getTime() < Date.now();
  const isClosed = poll.status === 'Closed' || isExpired;
  const hasVoted = Boolean(poll.hasVoted);
  const isCreator = poll.createdBy?._id === user?.id || poll.createdBy === user?.id;

  // Decide whether to show results based on resultsVisibility policy (Strictly Community Admin only)
  const canSeeResults =
    isCommunityAdmin &&
    (poll.resultsVisibility === 'ALWAYS' ||
      (poll.resultsVisibility === 'AFTER_VOTE' && (hasVoted || isClosed)) ||
      (poll.resultsVisibility === 'AFTER_EXPIRY' && isClosed) ||
      (poll.resultsVisibility === 'ADMIN_ONLY' && (canClose || isCreator)) ||
      isCommunityAdmin);

  return (
    <ScreenShell
      title={t('poll_details', 'Poll Details')}
      subtitle={translateText(poll.question)}
      iconName="BarChart2"
      scrollable
    >
      <ResponsiveContainer size="reading" className="py-4">
        {/* Top Poll Card Header */}
        <EnterView index={0} className="mb-4 rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
          <View className="mb-2 flex-row items-start justify-between">
            <View className="me-3 min-w-0 flex-1">
              <Text accessibilityRole="header" className="text-lg font-bold leading-snug tracking-tight text-foreground">
                {translateText(poll.question)}
              </Text>
              {Boolean(poll.description) && (
                <Text className="mt-2 text-sm font-medium leading-relaxed text-muted-foreground">
                  {translateText(poll.description)}
                </Text>
              )}
            </View>
            <View className="shrink-0">
              <StatusBadge
                label={t(`status_${poll.status.toLowerCase()}`, poll.status)}
                variant={poll.status === 'Active' ? 'success' : 'neutral'}
              />
            </View>
          </View>

          {/* Target Audience / Metadata pill row */}
          <View className="mt-2 flex-row flex-wrap gap-2 border-t border-border/60 pt-3">
            <View className="rounded-full bg-muted px-2 py-1">
              <Text className="text-2xs font-medium text-muted-foreground">
                {t('audience', 'Audience')}: {poll.targetAudience?.targetType || t('all_community_residents', 'ALL RESIDENTS')}
              </Text>
            </View>
            <View className="rounded-full bg-muted px-2 py-1">
              <Text className="text-2xs font-medium text-muted-foreground">
                {t('ends', 'Ends')}: {poll.endDate ? new Date(poll.endDate).toLocaleDateString() : t('no_expiry_set', 'No expiry set')}
              </Text>
            </View>
            {hasVoted && (
              <View className="rounded-full bg-primary/10 px-2 py-1">
                <Text className="text-2xs font-bold text-primary-ink">
                  {t('you_voted', 'You Voted')}
                </Text>
              </View>
            )}
          </View>
        </EnterView>

        {/* Draft Poll Notice Callout */}
        {poll.status === 'Draft' && (
          <View className="mb-4 flex-row items-center gap-3 rounded-2xl bg-warning-soft p-4">
            <Lock size={20} color={colors.warning} />
            <View className="flex-1 min-w-0">
              <Text className="text-sm font-bold text-foreground">{t('draft_poll_not_published', 'Draft Poll (Not Published)')}</Text>
              <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                {t('draft_poll_desc', 'This poll is currently saved as a draft. Voting will open once it is published.')}
              </Text>
            </View>
            {isCommunityAdmin && (
              <Button
                variant="outline"
                size="sm"
                className="self-start"
                onPress={() =>
                  router.navigate({
                    pathname: '/(resident)/community-engagement/edit',
                    params: { mode: 'edit', id: poll._id || poll.id, type: 'POLL' },
                  })
                }
              >
                <Text className="text-xs font-semibold text-foreground">{t('edit_poll', 'Edit Poll')}</Text>
              </Button>
            )}
          </View>
        )}

        {/* Social Engagement & Reactions Bar: Helpful Important Thanks */}
        <PollEngagementBar
          reactions={poll.reactionCounts || poll.reactions}
          userReaction={poll.userReaction}
          likeCount={poll.likeCount || 0}
          isLiked={Boolean(poll.isLiked)}
          onReactionPress={(type) => reactToPoll(poll._id, type)}
          onLikePress={() => reactToPoll(poll._id, 'HELPFUL')}
        />

        {/* Voting Section (Shown when Active and either not yet voted or vote change is allowed) */}
        {poll.status === 'Active' && !isExpired && (!hasVoted || Boolean(poll.allowVoteChange)) && (
          <PollVotingSection
            poll={poll}
            onVote={handleVote}
            submitting={voting}
            userUnit={user?.unitNumber || user?.unit || ''}
          />
        )}

        {/* Already Voted Notice */}
        {!isClosed && hasVoted && (
          <View className="mb-4 flex-row items-center gap-3 rounded-2xl bg-primary/10 p-4">
            <ShieldCheck size={24} color={colors.primary} />
            <View className="flex-1 min-w-0">
              <Text className="text-sm font-bold text-foreground">{t('your_vote_recorded', 'Your Vote Has Been Recorded')}</Text>
              <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                {t('thank_you_voting_desc', 'Thank you for participating in this community decision.')}
              </Text>
            </View>
          </View>
        )}

        {/* Closed Poll Notice */}
        {isClosed && (
          <View className="mb-4 flex-row items-center gap-3 rounded-2xl bg-muted p-4">
            <Lock size={20} color={colors.mutedForeground} />
            <View className="flex-1 min-w-0">
              <Text className="text-sm font-bold text-foreground">{t('poll_closed', 'Poll Closed')}</Text>
              <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                {t('poll_closed_desc', 'Voting has concluded for this poll.')}
              </Text>
            </View>
          </View>
        )}

        {/* Results View (Restricted strictly to Community Admin) */}
        {isCommunityAdmin && (
          canSeeResults ? (
            <PollResultsView poll={poll} results={results} />
          ) : (
            <View className="mb-4 items-center justify-center rounded-3xl bg-card border border-border/60 px-4 py-8 shadow-sm">
              <Lock size={28} color={colors.subtle} />
              <Text className="mt-2 text-sm font-bold text-foreground">{t('results_are_hidden', 'Results are Hidden')}</Text>
              <Text className="mt-1 px-4 text-center text-xs font-medium text-muted-foreground">
                {t('results_restricted_admin', 'Results are restricted to community administrators.')}
              </Text>
            </View>
          )
        )}

        {/* Governance & Rules DetailSection (Restricted strictly to Community Admin) */}
        {isCommunityAdmin && (
          <DetailSection title={t('poll_governance_rules', 'Poll Governance Rules')} iconName="Shield">
            <DetailRow
              label={t('ballot_selection', 'Ballot Selection')}
              value={
                poll.choiceType === 'MULTIPLE_CHOICE'
                  ? `${t('multiple_choice', 'Multiple Choice')} (Max ${poll.maxChoices || 1})`
                  : t('single_choice', 'Single Choice')
              }
            />
            <DetailRow
              label={t('voting_policy', 'Voting Policy')}
              value={poll.votingMode === 'ONE_PER_UNIT' ? t('one_vote_per_unit', 'One Vote Per Unit') : t('one_vote_per_person', 'One Vote Per Person')}
            />
            <DetailRow
              label={t('results_visibility', 'Results Visibility')}
              value={t(poll.resultsVisibility?.toLowerCase(), poll.resultsVisibility)}
            />
            <DetailRow
              label={t('quorum_required', 'Quorum Required')}
              value={`${poll.quorumPercentage || 0}%`}
            />
            <DetailRow
              label={t('anonymous_ballot', 'Anonymous Ballot')}
              value={poll.isAnonymous ? `${t('yes', 'Yes')} (${t('encrypted', 'Encrypted')})` : `${t('no', 'No')} (${t('public', 'Public')})`}
              isLast
            />
          </DetailSection>
        )}

        {/* Administrative & Accountability Actions */}
        {(canClose || canViewVoters || isCreator) && (
          <View className="mt-2 gap-3">
            {canViewVoters && (
              <Button
                variant="outline"
                size="lg"
                onPress={handleOpenVoters}
                className="w-full"
                accessibilityRole="button"
                accessibilityLabel="View Voter Turnout"
              >
                <Text className="text-sm font-bold text-foreground">{t('view_voter_turnout', 'View Voter Turnout')}</Text>
              </Button>
            )}

            {!isClosed && (canClose || isCreator) && (
              <Button
                variant="destructive"
                size="lg"
                onPress={() => setCloseConfirmOpen(true)}
                className="w-full"
                accessibilityRole="button"
                accessibilityLabel="Close Poll"
              >
                <Text className="text-sm font-bold text-white">{t('close_poll_now', 'Close Poll Now')}</Text>
              </Button>
            )}
          </View>
        )}
      </ResponsiveContainer>

      {/* Voter Turnout Modal */}
      <PollVotersModal
        visible={votersModalOpen}
        onClose={() => setVotersModalOpen(false)}
        poll={poll}
        voters={voters?.voters || voters || []}
        loading={loading}
      />

      {/* Confirmation Modal for closing poll */}
      <ConfirmationModal
        visible={closeConfirmOpen}
        title={t('close_poll', 'Close Poll')}
        message={t('close_poll_confirm_desc', 'Are you sure you want to close this poll? No further votes can be submitted once closed.')}
        confirmLabel={t('close_poll', 'Close Poll')}
        cancelLabel={t('cancel', 'Cancel')}
        variant="danger"
        loading={closeLoading}
        onConfirm={handleConfirmClose}
        onCancel={() => setCloseConfirmOpen(false)}
      />
    </ScreenShell>
  );
}

