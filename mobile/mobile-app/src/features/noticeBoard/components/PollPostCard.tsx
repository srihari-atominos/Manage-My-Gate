import React from 'react';
import { View, TouchableOpacity, Share } from 'react-native';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';
import { PollResultBar } from '@/src/features/poll/components/PollResultBar';
import {
  BarChart3,
  Clock,
  Users,
  Lock,
  Globe,
  Share2,
  ArrowRight,
  CheckSquare,
} from 'lucide-react-native';

export interface PollPostCardProps {
  poll: any;
  onPress: (poll: any) => void;
  onVoteOption?: (poll: any, optionIndex: number) => void;
  isVoting?: boolean;
}

export const PollPostCard: React.FC<PollPostCardProps> = ({
  poll,
  onPress,
  onVoteOption,
  isVoting = false,
}) => {
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();
  if (!poll) return null;

  const id = poll._id || poll.id;
  const question = poll.question || poll.title || t('community_ballot', 'Community Ballot');
  const description = poll.description || '';
  const options = Array.isArray(poll.options) ? poll.options : [];
  const isAnonymous = Boolean(poll.isAnonymous);
  const totalVotes =
    typeof poll.totalVotes === 'number'
      ? poll.totalVotes
      : options.reduce((sum: number, opt: any) => sum + (Number(opt?.votesCount ?? opt?.votes) || 0), 0);
  const hasVoted = Boolean(poll.hasVoted || poll.userVoted);
  const isClosed = poll.status === 'Closed';
  const isDraft = poll.status === 'Draft';
  const choiceType = poll.choiceType || 'SINGLE_CHOICE';
  const isPerUnit = poll.votingMode === 'ONE_PER_UNIT';
  const canQuickVote =
    Boolean(onVoteOption) &&
    !isClosed &&
    !isDraft &&
    (!hasVoted || poll.allowVoteChange !== false);
  const votedIndices: number[] = Array.isArray(poll.votedOptions)
    ? poll.votedOptions
    : poll.votedOptionIndex != null
      ? [poll.votedOptionIndex]
      : [];
  const quorumMet = Boolean(poll.quorumMet);
  const quorumPercentage = Number(poll.quorumPercentage) || 0;

  // Relative Time & Expiry
  const formatRelativeTime = (dateStr?: string) => {
    if (!dateStr) return t('recently', 'Recently');
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours < 1) {
      const diffMins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
      return t('minutes_ago', '{{count}}m ago', { count: diffMins });
    }
    if (diffHours < 24) {
      return t('hours_ago', '{{count}}h ago', { count: diffHours });
    }
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) {
      return t('days_ago', '{{count}}d ago', { count: diffDays });
    }
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const formatClosingCountdown = (dateStr?: string) => {
    if (!dateStr) return null;
    const expiry = new Date(dateStr);
    const now = new Date();
    const diffMs = expiry.getTime() - now.getTime();
    if (diffMs <= 0) return t('closed', 'Closed');
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours < 24) {
      return t('closes_in_hours', 'Closes in {{count}}h', { count: diffHours });
    }
    const diffDays = Math.ceil(diffHours / 24);
    return t('closes_in_days', 'Closes in {{count}}d', { count: diffDays });
  };

  const closingCountdown = formatClosingCountdown(poll.endDate);

  const handleShare = async () => {
    try {
      await Share.share({
        title: question,
        message: `Community Poll: ${question}\n\nCast your vote in the Nahom app.`,
      });
    } catch {}
  };

  return (
    <View className="mb-3 overflow-hidden rounded-2xl bg-card border border-border shadow-xs">
      {/* 1. Publisher & Category Header */}
      <TouchableOpacity
        onPress={() => onPress(poll)}
        activeOpacity={0.85}
        accessibilityRole="button"
        className="flex-row items-center justify-between p-4 pb-2"
      >
        <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-info-soft">
            <BarChart3 size={20} color={colors.info} />
          </View>

          <View className="min-w-0 flex-1">
            <View className="flex-row flex-wrap items-center gap-2">
              <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
                {t('community_poll_survey', 'Community Poll & Survey')}
              </Text>
              <View className="rounded-full bg-info-soft px-2 py-0.5">
                <Text className="text-micro font-bold text-info">
                  {t('vote_action', 'VOTE')}
                </Text>
              </View>
            </View>
            <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={2}>
              {formatRelativeTime(poll.createdAt)} • {t('official_ballot', 'Official Ballot')}
            </Text>
          </View>
        </View>

        <View className="shrink-0">
          <StatusBadge
            label={(isClosed ? t('status_closed', 'Closed') : poll.status === 'Draft' ? t('status_draft', 'Draft') : t('status_active', 'Active')).toUpperCase()}
            variant={isClosed ? 'neutral' : poll.status === 'Draft' ? 'warning' : 'success'}
            size="sm"
            dot={!isClosed}
          />
        </View>
      </TouchableOpacity>

      {/* 2. Poll Question & Description */}
      <TouchableOpacity
        onPress={() => onPress(poll)}
        activeOpacity={0.85}
        accessibilityRole="button"
        className="px-4 pb-3"
      >
        <Text className="mb-2 text-base font-bold leading-snug tracking-tight text-foreground">
          {translateText(question)}
        </Text>
        {description ? (
          <Text numberOfLines={2} className="text-xs font-medium leading-relaxed text-muted-foreground">
            {translateText(description)}
          </Text>
        ) : null}
      </TouchableOpacity>

      {/* 3. Live Ballot Options Preview */}
      <View className="gap-2 px-4 pb-3">
        {options.slice(0, 3).map((option: any, index: number) => {
          const optText = typeof option === 'string' ? option : option?.text || `Option ${index + 1}`;
          const optVotes = typeof option === 'object' ? Number(option?.votesCount ?? option?.votes) || 0 : 0;
          const percentage = totalVotes > 0 ? Math.round((optVotes / totalVotes) * 100) : 0;
          const isSelectedOption = votedIndices.includes(index);

          const handleOptionPress = () => {
            if (isVoting || !canQuickVote || !onVoteOption) return;
            onVoteOption(poll, index);
          };

          return (
            <TouchableOpacity
              key={index}
              onPress={handleOptionPress}
              disabled={isVoting || !canQuickVote}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelectedOption }}
              accessibilityLabel={`Vote for ${optText}`}
              className={`relative overflow-hidden rounded-xl p-3 ${
                isSelectedOption ? 'bg-primary/10 border border-primary' : 'bg-muted'
              }`}
            >
              {/* Live progress fill */}
              {totalVotes > 0 && (
                <PollResultBar
                  percentage={percentage}
                  className="absolute inset-y-0 start-0 bg-primary/20"
                />
              )}

              <View className="z-10 flex-row items-center justify-between">
                <View className="me-2 min-w-0 flex-1 flex-row items-center gap-2">
                  <View className="h-6 w-6 items-center justify-center rounded-full bg-card">
                    <Text className="text-micro font-bold text-muted-foreground">
                      {String.fromCharCode(65 + index)}
                    </Text>
                  </View>
                  <Text className="flex-1 text-xs font-semibold text-foreground" numberOfLines={1}>
                    {translateText(optText)}
                  </Text>
                </View>

                {totalVotes > 0 && (
                  <Text className="text-xs font-bold text-foreground">
                    {percentage}%
                  </Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })}

        {options.length > 3 && (
          <Text className="text-center text-2xs font-medium text-muted-foreground">
            {t('more_options_on_ballot', '+{{count}} more options on ballot', { count: options.length - 3 })}
          </Text>
        )}
      </View>

      {/* 4. Ballot Context Chips */}
      <View className="flex-row flex-wrap items-center gap-2 border-t border-border px-4 py-3">
        {isAnonymous ? (
          <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-1">
            <Lock size={12} color={colors.mutedForeground} />
            <Text className="text-2xs font-medium text-foreground">{t('anonymous', 'Anonymous')}</Text>
          </View>
        ) : (
          <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-1">
            <Globe size={12} color={colors.mutedForeground} />
            <Text className="text-2xs font-medium text-foreground">{t('public_ballot', 'Public Ballot')}</Text>
          </View>
        )}

        <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-1">
          <CheckSquare size={12} color={colors.mutedForeground} />
          <Text className="text-2xs font-medium text-foreground">
            {choiceType === 'MULTIPLE_CHOICE' ? t('multi_choice', 'Multi-Choice') : t('single_choice', 'Single Choice')}
          </Text>
        </View>

        {closingCountdown && (
          <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-1">
            <Clock size={12} color={colors.mutedForeground} />
            <Text className="text-2xs font-medium text-foreground">
              {closingCountdown}
            </Text>
          </View>
        )}

        {quorumPercentage > 0 && (
          <View
            className={`flex-row items-center gap-1 rounded-md px-2 py-1 ${
              quorumMet ? 'bg-success-soft' : 'bg-muted'
            }`}
          >
            <Text
              className={`text-2xs font-bold ${
                quorumMet ? 'text-success' : 'text-muted-foreground'
              }`}
            >
              {quorumMet ? t('quorum_met', 'Quorum Met') : `${quorumPercentage}% ${t('quorum', 'Quorum')}`}
            </Text>
          </View>
        )}
      </View>

      {/* 5. Votes Stats & Share */}
      <View className="flex-row items-center justify-between px-4 pb-1">
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          <Users size={16} color={colors.mutedForeground} />
          <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>
            {t('votes_recorded', '{{count}} votes recorded', { count: totalVotes })}
          </Text>
        </View>

        <TouchableOpacity
          onPress={handleShare}
          className="h-touch w-touch items-center justify-center rounded-full"
          accessibilityRole="button"
          accessibilityLabel="Share poll"
        >
          <Share2 size={18} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      {/* 6. Action CTA Button */}
      <View className="px-4 pb-4 pt-1">
        <Button
          variant="default"
          purpose={hasVoted ? 'view' : 'vote'}
          purposeLabel={hasVoted ? t('view_live_ballot_results', 'View Live Ballot Results') : t('cast_your_vote_now', 'Cast Your Vote Now')}
          size="default"
          onPress={() => onPress(poll)}
          className="w-full"
          accessibilityRole="button"
          accessibilityLabel="Cast vote or view results"
        >
          <BarChart3 size={16} color={colors.onPrimary} />
          <Text className="text-sm font-bold text-primary-foreground">
            {hasVoted ? t('view_live_ballot_results', 'View Live Ballot Results') : t('cast_your_vote_now', 'Cast Your Vote Now')}
          </Text>
          <ArrowRight size={16} color={colors.onPrimary} />
        </Button>
      </View>
    </View>
  );
};

export default PollPostCard;
