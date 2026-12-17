import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Heart, ThumbsUp, Award, Pin, Globe, Archive, Edit, Trash2, ChevronRight, Users } from 'lucide-react-native';
import { ListCard } from '@/components/ui/ListCard';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';

// Button icon slot: routed through `Icon` so the label colour class applies.
const ReadIcon = (props) => <Icon as={ChevronRight} {...props} />;

const reactionChipClass = 'flex-row items-center rounded-full bg-muted px-2 py-0.5';

/**
 * NoticeCard Component
 * Structured card layout matching Visitor Management standards (VisitorPassCard pattern).
 * Displays Category Icon, Notice Title, Subtitle, StatusBadge, and dedicated right CTA Button.
 * Bottom details contain urgency banner, description preview, acknowledgement status, and action controls.
 */
export function NoticeCard({
  notice,
  onPress,
  onBookmarkToggle,
  onPinToggle,
  onStatusChange,
  onEditPress,
  onDeletePress,
  isAdmin,
  canPin,
  canUpdate,
  canDelete,
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const isBookmarked = notice?.isBookmarkedByUser;
  const isPinned = notice?.isPinned;
  const status = notice?.status;
  const reactionCounts = notice?.reactionCounts || notice?.reactions || {};
  const helpfulCount = (reactionCounts.HELPFUL || 0) + (reactionCounts.LIKE || 0);
  const importantCount = (reactionCounts.IMPORTANT || 0) + (reactionCounts.LOVE || 0);
  const thanksCount = (reactionCounts.THANKS || 0) + (reactionCounts.APPLAUD || 0);

  // Map category to Lucide Icon string names for ListCard leftIcon mapping
  const getCategoryIconName = (category) => {
    switch (category) {
      case 'Emergency': return 'ShieldAlert';
      case 'Maintenance': return 'Wrench';
      case 'Events': return 'Calendar';
      case 'Meetings': return 'Building2';
      default: return 'Megaphone';
    }
  };

  // Category tones come from the semantic token pairs so they adapt to dark mode.
  const getCategoryColor = (category) => {
    switch (category) {
      case 'Emergency': return colors.dangerSoft;
      case 'Maintenance': return colors.warningSoft;
      case 'Events': return colors.infoSoft;
      case 'Meetings': return colors.secondary;
      default: return colors.muted;
    }
  };

  const getCategoryIconColor = (category) => {
    switch (category) {
      case 'Emergency': return colors.danger;
      case 'Maintenance': return colors.warning;
      case 'Events': return colors.info;
      case 'Meetings': return colors.secondaryForeground;
      default: return colors.mutedForeground;
    }
  };

  const getNoticeStatusVariant = (st) => {
    switch (st) {
      case 'Published': return 'success';
      case 'Scheduled': return 'info';
      case 'Draft': return 'secondary';
      case 'Expired': return 'warning';
      case 'Archived': return 'muted';
      default: return 'neutral';
    }
  };

  const formatSubtitle = () => {
    const details = [];
    if (notice?.category) details.push(notice.category);
    if (notice?.scheduleDate && status === 'Scheduled') {
      details.push(`Scheduled: ${new Date(notice.scheduleDate).toLocaleDateString()}`);
    } else if (notice?.expiryDate) {
      details.push(`Expires: ${new Date(notice.expiryDate).toLocaleDateString()}`);
    }
    return details.join(' • ');
  };

  const isHighNotice = notice?.priority === 'High';
  const isMediumNotice = notice?.priority === 'Medium';
  const isLowNotice = notice?.priority === 'Low';

  // Primary badge priority
  const computeStatusBadge = () => {
    if (isHighNotice) {
      return { label: t('priority_high', 'High Priority').toUpperCase(), variant: 'warning' };
    }
    if (isAdmin && status && status !== 'Published') {
      return { label: status, variant: getNoticeStatusVariant(status) };
    }
    if (isMediumNotice) {
      return { label: t('priority_medium', 'Medium').toUpperCase(), variant: 'info' };
    }
    if (isLowNotice) {
      return { label: t('priority_low', 'Low').toUpperCase(), variant: 'neutral' };
    }
    return status ? { label: status, variant: getNoticeStatusVariant(status) } : undefined;
  };

  // Secondary badge: for admins or when status adds extra context
  const computeSecondaryBadge = () => {
    if (isAdmin && isHighNotice && status) {
      return { label: status, variant: getNoticeStatusVariant(status) };
    }
    return undefined;
  };

  // Emergency notices get a soft danger tint; high priority a quiet warning edge.
  const isEmergency = notice?.category === 'Emergency';
  const cardToneClass = isEmergency
    ? 'border-danger/25 bg-danger-soft'
    : isHighNotice
    ? 'border-warning/30'
    : '';

  const iconButtonClass = 'h-touch w-touch items-center justify-center rounded-xl';

  return (
    <ListCard
      title={notice?.title || ''}
      subtitle={formatSubtitle()}
      timestamp={notice?.createdAt}
      leftIcon={getCategoryIconName(notice?.category)}
      leftIconBgColor={
        isEmergency ? colors.card : isHighNotice ? colors.warningSoft : getCategoryColor(notice?.category)
      }
      leftIconColor={isHighNotice && !isEmergency ? colors.warning : getCategoryIconColor(notice?.category)}
      status={computeStatusBadge()}
      secondaryBadge={computeSecondaryBadge()}
      onPress={() => onPress?.(notice)}
      rightContent={
        !isAdmin ? (
          <Button
            variant="info"
            size="sm"
            leftIcon={ReadIcon}
            onPress={(e) => {
              e?.stopPropagation?.();
              onPress?.(notice);
            }}
            className="shrink-0 px-3"
            textClassName="text-xs"
            accessibilityLabel={t('read_notice', 'Read Notice')}
          >
            {t('read_notice', 'Read')}
          </Button>
        ) : undefined
      }
      className={`mb-3 ${cardToneClass}`}
    >
      <View className="mt-3 gap-3 border-t border-border/60 pt-3">
        {/* Notice Description Snippet */}
        {notice?.description ? (
          <TouchableOpacity
            className="min-h-[2.75rem] justify-center"
            activeOpacity={0.7}
            onPress={() => onPress?.(notice)}
            accessibilityRole="button"
          >
            <Text
              numberOfLines={2}
              className="text-sm font-medium leading-snug text-muted-foreground"
            >
              {notice.description}
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Status Pills / Badges (Pinned, Target Audience) */}
        {(isPinned || (isAdmin && notice?.targetAudience?.targetType)) && (
          <View className="flex-row flex-wrap items-center gap-2">
            {isPinned && (
              <View className="flex-row items-center gap-1 rounded-full bg-warning-soft px-2 py-1">
                <Pin size={12} color={colors.warning} />
                <Text className="text-2xs font-bold text-warning">
                  {t('pinned', 'Pinned to Top')}
                </Text>
              </View>
            )}
            {isAdmin && notice?.targetAudience?.targetType && (
              <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-1">
                <Users size={12} color={colors.mutedForeground} />
                <Text className="text-2xs font-bold text-foreground">
                  {notice.targetAudience.targetType === 'ALL'
                    ? 'Everyone'
                    : notice.targetAudience.targetType === 'ROLES'
                    ? 'Staff / Roles'
                    : notice.targetAudience.targetType === 'RESIDENCY_TYPES'
                    ? `${(notice.targetAudience.targetResidencyTypes || []).join(', ') || 'Residency'}`
                    : notice.targetAudience.targetType === 'CUSTOM'
                    ? 'Specific Resident'
                    : notice.targetAudience.targetType}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Admin Dedicated Action Button Row */}
        {isAdmin ? (
          <View className="flex-row items-center justify-end">
            {/* Quick Action Icons */}
            <View className="flex-row items-center gap-2">
              {/* Pin Action */}
              {canPin && (
                <TouchableOpacity
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onPinToggle?.(notice?._id, isPinned);
                  }}
                  activeOpacity={0.7}
                  className={`${iconButtonClass} ${isPinned ? 'bg-warning-soft' : 'bg-muted'}`}
                  accessibilityRole="button"
                  accessibilityLabel="Toggle Pin Notice"
                >
                  <Pin size={18} color={isPinned ? colors.warning : colors.mutedForeground} />
                </TouchableOpacity>
              )}

              {/* Publish / Unarchive Action */}
              {canUpdate && (status === 'Draft' || status === 'Archived' || status === 'Expired') && (
                <TouchableOpacity
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onStatusChange?.(notice?._id, 'Published');
                  }}
                  activeOpacity={0.7}
                  className={`${iconButtonClass} bg-success-soft`}
                  accessibilityRole="button"
                  accessibilityLabel="Publish Notice"
                >
                  <Globe size={18} color={colors.success} />
                </TouchableOpacity>
              )}

              {/* Archive Action */}
              {canUpdate && status === 'Published' && (
                <TouchableOpacity
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onStatusChange?.(notice?._id, 'Archived');
                  }}
                  activeOpacity={0.7}
                  className={`${iconButtonClass} bg-muted`}
                  accessibilityRole="button"
                  accessibilityLabel="Archive Notice"
                >
                  <Archive size={18} color={colors.mutedForeground} />
                </TouchableOpacity>
              )}

              {/* Edit Action */}
              {canUpdate && (
                <TouchableOpacity
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onEditPress?.(notice?._id);
                  }}
                  activeOpacity={0.7}
                  className={`${iconButtonClass} bg-info-soft`}
                  accessibilityRole="button"
                  accessibilityLabel="Edit Notice"
                >
                  <Edit size={18} color={colors.info} />
                </TouchableOpacity>
              )}

              {/* Delete Action */}
              {canDelete && (
                <TouchableOpacity
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onDeletePress?.(notice?._id);
                  }}
                  activeOpacity={0.7}
                  className={`${iconButtonClass} ${isEmergency ? 'bg-card' : 'bg-danger-soft'}`}
                  accessibilityRole="button"
                  accessibilityLabel="Delete Notice"
                >
                  <Trash2 size={18} color={colors.danger} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          /* Resident Action Row */
          <View className="flex-row items-center justify-between gap-2">
            <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
              <Text className="me-1 text-2xs font-medium text-muted-foreground">
                {notice?.readerCount || notice?.readBy?.length || 0} read{(notice?.readerCount || notice?.readBy?.length) === 1 ? '' : 's'}
              </Text>
              {helpfulCount > 0 && (
                <View className={reactionChipClass}>
                  <ThumbsUp size={11} color="#2563eb" />
                  <Text className="ms-1 text-2xs font-semibold text-foreground">
                    {helpfulCount}
                  </Text>
                </View>
              )}
              {importantCount > 0 && (
                <View className={reactionChipClass}>
                  <Heart size={11} color="#e11d48" />
                  <Text className="ms-1 text-2xs font-semibold text-foreground">
                    {importantCount}
                  </Text>
                </View>
              )}
              {thanksCount > 0 && (
                <View className={reactionChipClass}>
                  <Award size={11} color="#d97706" />
                  <Text className="ms-1 text-2xs font-semibold text-foreground">
                    {thanksCount}
                  </Text>
                </View>
              )}
            </View>
            <View className="shrink-0 flex-row items-center gap-2">
              {onBookmarkToggle && (
                <TouchableOpacity
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onBookmarkToggle?.(notice?._id, !isBookmarked);
                  }}
                  activeOpacity={0.7}
                  className="min-h-touch flex-row items-center gap-2 rounded-lg px-3"
                  accessibilityRole="button"
                  accessibilityLabel="Bookmark notice"
                >
                  <Heart
                    size={16}
                    color={isBookmarked ? colors.danger : colors.subtle}
                    fill={isBookmarked ? colors.danger : 'none'}
                  />
                  <Text className={`text-xs font-semibold ${isBookmarked ? 'text-danger' : 'text-muted-foreground'}`}>
                    {isBookmarked ? t('saved', 'Saved') : t('save', 'Save')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </View>
    </ListCard>
  );
}

export default NoticeCard;
