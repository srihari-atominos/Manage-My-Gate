import React from 'react';
import { View } from 'react-native';
import { Trophy, CheckCircle2, AlertCircle } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/src/utils/i18n';
import { PollResultBar } from './PollResultBar';

/**
 * PollResultsView Component (Pure JSX)
 * Renders visual breakdown of poll options with progress bars, vote counts,
 * percentages, quorum tracker, and outcome banner.
 */
export function PollResultsView({ poll, results }) {
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();
  if (!poll) return null;

  const totalVotes = poll.totalVotes || (Array.isArray(poll.options) ? poll.options.reduce((sum, opt) => sum + (opt.votesCount || 0), 0) : 0);
  const eligibleVoters = poll.totalEligibleVoters || 0;
  const quorumPercentage = poll.quorumPercentage || 0;
  const participationRate = eligibleVoters > 0 ? Math.round((totalVotes / eligibleVoters) * 100) : 0;
  const quorumMet = quorumPercentage === 0 || participationRate >= quorumPercentage;

  const isClosed = poll.status === 'Closed';
  const winningOption = poll.winningOption;

  return (
    <View className="mb-4 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      {/* Header */}
      <View className="mb-4 flex-row items-center justify-between gap-2">
        <Text
          accessibilityRole="header"
          className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground"
          numberOfLines={1}
        >
          {t('results_breakdown', 'Results Breakdown')}
        </Text>
        <StatusBadge
          label={`${totalVotes} total ${totalVotes === 1 ? 'vote' : 'votes'}`}
          variant="info"
          size="sm"
        />
      </View>

      {/* Outcome Banner (if closed) */}
      {isClosed && poll.outcome && (
        <View className="mb-4 flex-row items-center gap-3 rounded-xl bg-muted p-3">
          {poll.outcome === 'PASSED' ? (
            <Trophy size={20} color={colors.success} />
          ) : poll.outcome === 'NO_QUORUM' ? (
            <AlertCircle size={20} color={colors.warning} />
          ) : (
            <CheckCircle2 size={20} color={colors.info} />
          )}
          <View className="min-w-0 flex-1">
            <Text className="text-xs font-bold text-foreground">
              Final Outcome: {poll.outcome}
            </Text>
            {winningOption?.text ? (
              <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">
                {t('winning_choice', 'Winning choice')}: {translateText(winningOption.text)} ({winningOption.votesCount || 0} {t('votes', 'votes')})
              </Text>
            ) : null}
          </View>
        </View>
      )}

      {/* Quorum Progress Meter */}
      {quorumPercentage > 0 && (
        <View className="mb-4 rounded-xl bg-muted p-3">
          <View className="mb-2 flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <Text className="text-xs font-semibold text-foreground">
              Quorum Requirement: {quorumPercentage}%
            </Text>
            <Text className="text-xs font-bold text-foreground">
              {participationRate}% ({totalVotes}/{eligibleVoters} eligible)
            </Text>
          </View>
          <View className="h-2 w-full overflow-hidden rounded-full bg-border">
            <PollResultBar
              percentage={participationRate}
              className={`h-full rounded-full ${quorumMet ? 'bg-success' : 'bg-warning'}`}
            />
          </View>
          <Text className="mt-1.5 text-2xs font-medium text-muted-foreground">
            {quorumMet
              ? '✓ Quorum requirement satisfied'
              : `Quorum not yet reached (${quorumPercentage - participationRate}% needed)`}
          </Text>
        </View>
      )}

      {/* Options Vote Bars */}
      <View className="gap-4">
        {poll.options && poll.options.length > 0 ? (
          poll.options.map((opt, index) => {
            const count = opt.votesCount || 0;
            const percentage = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
            const isWinner = winningOption && (winningOption.index === index || winningOption.text === opt.text);
            const isVoted = poll.votedOptionIndex === index ||
              (Array.isArray(poll.votedOptions) && poll.votedOptions.includes(index)) ||
              (Array.isArray(poll.votedOptionIndices) && poll.votedOptionIndices.includes(index));

            return (
              <View key={opt._id || index} className="gap-1.5">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
                    {isWinner && <Trophy size={14} color={colors.warning} />}
                    {isVoted && (
                      <View className="shrink-0 rounded-full bg-primary px-2 py-0.5">
                        <Text className="text-2xs font-bold text-primary-foreground">
                          {t('your_vote', 'Your Vote')}
                        </Text>
                      </View>
                    )}
                    <Text
                      className={`min-w-0 flex-1 text-sm text-foreground ${
                        isVoted || isWinner ? 'font-bold' : 'font-medium'
                      }`}
                    >
                      {translateText(opt.text)}
                    </Text>
                  </View>
                  <Text
                    className={`shrink-0 text-xs font-bold ${
                      isVoted ? 'text-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    {count} ({percentage}%)
                  </Text>
                </View>

                <View className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <PollResultBar
                    percentage={percentage}
                    className={`h-full rounded-full ${
                      isVoted
                        ? 'bg-primary'
                        : isWinner
                        ? 'bg-success'
                        : 'bg-muted-foreground/40'
                    }`}
                  />
                </View>
              </View>
            );
          })
        ) : (
          <Text className="py-2 text-center text-xs font-medium text-muted-foreground">
            {poll.status === 'Draft'
              ? 'No options defined yet for this draft poll.'
              : 'No options available.'}
          </Text>
        )}
      </View>
    </View>
  );
}

export default PollResultsView;
