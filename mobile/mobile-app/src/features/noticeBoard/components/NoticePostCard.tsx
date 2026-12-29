import React from 'react';
import { getImageUrl } from '@/src/utils/imageUrl';
import { View, Image, TouchableOpacity, Share } from 'react-native';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';
import {
  Megaphone,
  Wrench,
  ShieldAlert,
  Calendar,
  Building2,
  Pin,
  Clock,
  Users,
  CheckCircle2,
  AlertTriangle,
  Heart,
  MessageSquare,
  Share2,
  Bookmark,
  Camera,
  ArrowRight,
  FileText,
} from 'lucide-react-native';

// Button icon slots: routed through `Icon` so the label colour class applies.
const AcknowledgeIcon = (props: any) => <Icon as={AlertTriangle} {...props} />;
const ViewIcon = (props: any) => <Icon as={ArrowRight} {...props} />;

export interface NoticePostCardProps {
  notice: any;
  onPress: (notice: any) => void;
  onBookmarkToggle?: (id: string, isBookmarked: boolean) => void;
  onAcknowledge?: (id: string) => void;
  isAdmin?: boolean;
}

export const NoticePostCard: React.FC<NoticePostCardProps> = ({
  notice,
  onPress,
  onBookmarkToggle,
  onAcknowledge,
  isAdmin = false,
}) => {
  const { t, translateText, tRole } = useTranslation();
  const { colors } = useTheme();
  if (!notice) return null;

  const id = notice._id || notice.id;
  const title = notice.title || 'Untitled Announcement';
  const description = notice.description || '';
  const category = notice.category || 'General';
  const priority = notice.priority || 'Medium';
  const isPinned = Boolean(notice.isPinned);
  const isCritical = Boolean(notice.isCritical || priority === 'Critical');
  const isHighPriority = priority === 'High' || isCritical;
  const isBookmarked = Boolean(notice.isBookmarkedByUser);
  const requiresAck = Boolean(notice.requiresAcknowledgement);
  const hasAcknowledged = Boolean(notice.hasAcknowledged);

  // Author details
  const authorName =
    notice.author?.name ||
    notice.author?.fullName ||
    notice.createdBy?.name ||
    notice.createdByName ||
    'Community Management';
  const authorRole = tRole(notice.author?.role || 'Office', 'Office');

  // Images
  const rawImages = Array.isArray(notice.images) ? notice.images : [];
  const imageUrl =
    rawImages[0]?.url ||
    rawImages[0]?.uri ||
    (typeof rawImages[0] === 'string' ? rawImages[0] : null);
  const totalImages = rawImages.length;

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

  const formatExpiryCountdown = (dateStr?: string) => {
    if (!dateStr) return null;
    const expiry = new Date(dateStr);
    const now = new Date();
    const diffMs = expiry.getTime() - now.getTime();
    if (diffMs <= 0) return t('expired', 'Expired');
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours < 24) {
      return t('expires_in_hours', 'Expires in {{count}}h', { count: diffHours });
    }
    const diffDays = Math.ceil(diffHours / 24);
    return t('expires_in_days', 'Expires in {{count}}d', { count: diffDays });
  };

  const formatAudienceScope = (ta?: any) => {
    if (!ta) return t('all_residents', 'All Residents');
    if (ta.targetType === 'ALL' || !ta.targetType) return t('all_residents', 'All Residents');
    if (ta.targetType === 'RESIDENCY_TYPES') {
      const types = ta.targetResidencyTypes || [];
      if (types.some((t: string) => t.toLowerCase().includes('owner'))) return t('owners_only', 'Owners Only');
      if (types.some((t: string) => t.toLowerCase().includes('staff'))) return t('staff_only', 'Staff Only');
    }
    if (ta.targetType === 'BLOCKS' && ta.blocks?.length) {
      return `Blocks: ${ta.blocks.join(', ')}`;
    }
    if (ta.targetType === 'UNITS' && ta.units?.length) {
      return `${ta.units.length} Units`;
    }
    if (ta.targetType === 'ROLES' && ta.targetRoles?.length) {
      return 'Specific Roles';
    }
    return 'Targeted';
  };

  const expiryCountdown = formatExpiryCountdown(notice.expiryDate);
  const audienceLabel = formatAudienceScope(notice.targetAudience);

  // Reaction counts
  const reactionCounts = notice.reactionCounts || notice.reactions || {};
  const totalReactions = Object.values(reactionCounts).reduce(
    (acc: number, val: any) => acc + (typeof val === 'number' ? val : 0),
    0
  );
  const commentsCount = notice.commentCount || notice.commentsCount || 0;

  // Category icon and tone (semantic token pairs, so they adapt to dark mode)
  const getCategoryMeta = (cat: string) => {
    switch (cat) {
      case 'Emergency':
        return { icon: ShieldAlert, bg: 'bg-danger-soft', text: 'text-danger', border: 'border-danger/20' };
      case 'Maintenance':
        return { icon: Wrench, bg: 'bg-warning-soft', text: 'text-warning', border: 'border-warning/20' };
      case 'Events':
        return { icon: Calendar, bg: 'bg-info-soft', text: 'text-info', border: 'border-info/20' };
      case 'Meetings':
        return { icon: Building2, bg: 'bg-secondary', text: 'text-secondary-foreground', border: 'border-border' };
      default:
        return { icon: Megaphone, bg: 'bg-primary/10', text: 'text-primary-ink', border: 'border-primary/20' };
    }
  };

  const catMeta = getCategoryMeta(category);
  const CategoryIcon = catMeta.icon;
  // Emergency and critical notices get a soft danger tint instead of a loud red block.
  const isEmergency = category === 'Emergency' || isCritical;
  const isUnread = notice.isReadByUser === false;

  const handleShare = async () => {
    try {
      await Share.share({
        title,
        message: `${title}\n\n${description}`,
      });
    } catch {}
  };

  return (
    <View
      className={`mb-3 overflow-hidden rounded-2xl border bg-card shadow-xs ${
        isEmergency ? 'border-danger/25' : 'border-border'
      }`}
    >
      {/* 1. Author & Publisher Header */}
      <TouchableOpacity
        onPress={() => onPress(notice)}
        activeOpacity={0.85}
        accessibilityRole="button"
        className={`flex-row items-center justify-between gap-2 px-4 py-3 ${isEmergency ? 'bg-danger-soft' : ''}`}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View
            className={`h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              isEmergency ? 'bg-card' : 'bg-primary/10'
            }`}
          >
            <Icon as={CategoryIcon} size={20} className={isEmergency ? 'text-danger' : 'text-primary'} />
          </View>

          <View className="min-w-0 flex-1">
            <View className="flex-row flex-wrap items-center gap-2">
              <Text className="shrink text-sm font-bold text-foreground" numberOfLines={1}>
                {authorName}
              </Text>
              <View className={`rounded-md px-2 py-0.5 ${isEmergency ? 'bg-card' : 'bg-muted'}`}>
                <Text className="text-2xs font-semibold text-muted-foreground">
                  {authorRole}
                </Text>
              </View>
            </View>
            <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={2}>
              {formatRelativeTime(notice.createdAt)} • {audienceLabel}
            </Text>
          </View>
        </View>

        {/* Priority & Pinned Badges */}
        <View className="shrink-0 flex-row items-center gap-2">
          {isPinned && (
            <View className="flex-row items-center gap-1 rounded-full border border-warning/20 bg-warning-soft px-2 py-1">
              <Icon as={Pin} size={12} className="text-warning" />
              <Text className="text-micro font-bold uppercase text-warning">
                {t('pinned', 'PINNED')}
              </Text>
            </View>
          )}

          {isCritical ? (
            <StatusBadge label={t('critical', 'CRITICAL').toUpperCase()} variant="danger" size="sm" dot />
          ) : isHighPriority ? (
            <StatusBadge label={t('priority_high', 'HIGH').toUpperCase()} variant="warning" size="sm" />
          ) : (
            <View
              className={`flex-row items-center gap-1 rounded-full border px-2 py-1 ${catMeta.bg} ${catMeta.border}`}
            >
              <Text className={`text-micro font-bold uppercase ${catMeta.text}`}>
                {t(category.toLowerCase(), category)}
              </Text>
            </View>
          )}
        </View>
      </TouchableOpacity>

      {/* 2. Headline & Text Body Preview */}
      <TouchableOpacity
        onPress={() => onPress(notice)}
        activeOpacity={0.85}
        accessibilityRole="button"
        className="px-4 pb-3 pt-3"
      >
        <View className="flex-row items-start gap-2">
          {isUnread ? <View className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" /> : null}
          <Text className="min-w-0 flex-1 text-lg font-bold leading-snug tracking-tight text-foreground">
            {translateText(title)}
          </Text>
        </View>
        {description ? (
          <Text numberOfLines={2} className="mt-2 text-sm font-medium leading-snug text-muted-foreground">
            {translateText(description)}
          </Text>
        ) : null}
      </TouchableOpacity>

      {/* 3. Media (photo cover, or a quiet category well when there is no photo) */}
      <TouchableOpacity
        onPress={() => onPress(notice)}
        activeOpacity={0.9}
        accessibilityRole="button"
        className="w-full overflow-hidden"
      >
        {imageUrl ? (
          <View className="relative h-52 w-full bg-muted">
            <Image
              accessible accessibilityLabel="Notice attachment"
              source={{ uri: getImageUrl(imageUrl) }}
              className="h-full w-full"
              resizeMode="cover"
            />
            {totalImages > 1 && (
              <View className="absolute bottom-2.5 end-2.5 flex-row items-center gap-1 rounded-full bg-black/70 px-3 py-1">
                <Camera size={12} color={colors.onNavy} />
                <Text className="text-2xs font-bold text-white">
                  {t('photo_count_indicator', '1 of {{count}} photos', { count: totalImages })}
                </Text>
              </View>
            )}
          </View>
        ) : (
          <View className="mx-4 flex-row items-center gap-3 rounded-xl bg-muted p-3">
            <View className="min-w-0 flex-1">
              <View className="mb-1 flex-row items-center gap-2">
                <Icon as={CategoryIcon} size={12} className={catMeta.text} />
                <Text className={`shrink text-micro font-bold uppercase ${catMeta.text}`} numberOfLines={1}>
                  {t('official_category_update', 'Official {{category}} Update', {
                    category: t(category.toLowerCase(), category),
                  })}
                </Text>
              </View>
              <Text className="text-xs font-medium text-muted-foreground" numberOfLines={2}>
                {t('official_notice_issued_to', 'Official notice issued to residents of {{audience}}.', { audience: audienceLabel })}
              </Text>
            </View>
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card">
              <Icon as={CategoryIcon} size={20} className={catMeta.text} />
            </View>
          </View>
        )}
      </TouchableOpacity>

      {/* 4. Context Specifications Row */}
      <View className="flex-row flex-wrap items-center gap-2 px-4 pb-1 pt-3">
        {/* Audience Pill */}
        <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-1">
          <Icon as={Users} size={12} className="text-muted-foreground" />
          <Text className="text-2xs font-medium text-foreground">{audienceLabel}</Text>
        </View>

        {/* Expiry Pill */}
        {expiryCountdown && (
          <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-1">
            <Icon as={Clock} size={12} className="text-muted-foreground" />
            <Text className="text-2xs font-medium text-foreground">
              {expiryCountdown}
            </Text>
          </View>
        )}

        {/* Sign-off Compliance Pill */}
        {requiresAck && (
          <View
            className={`flex-row items-center gap-1 rounded-md px-2 py-1 ${
              hasAcknowledged ? 'bg-success-soft' : 'bg-warning-soft'
            }`}
          >
            {hasAcknowledged ? (
              <>
                <Icon as={CheckCircle2} size={12} className="text-success" />
                <Text className="text-2xs font-bold text-success">
                  {t('signed', 'Signed')}
                </Text>
              </>
            ) : (
              <>
                <Icon as={AlertTriangle} size={12} className="text-warning" />
                <Text className="text-2xs font-bold text-warning">
                  {t('signoff_required', 'Sign-off Required')}
                </Text>
              </>
            )}
          </View>
        )}

        {/* Documents Pill */}
        {notice.attachments?.length > 0 && (
          <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-1">
            <Icon as={FileText} size={12} className="text-muted-foreground" />
            <Text className="text-2xs font-medium text-foreground">
              {t('doc_count', '{{count}} Doc', { count: notice.attachments.length })}
            </Text>
          </View>
        )}
      </View>

      {/* 5. Social Reactions & Share Bar */}
      <View className="flex-row items-center justify-between ps-4 pe-2">
        {/* Reaction & Comments stats */}
        <View className="min-w-0 flex-1 flex-row items-center gap-4">
          <View className="flex-row items-center gap-2">
            <Heart size={16} color={colors.danger} fill={totalReactions > 0 ? colors.danger : 'none'} />
            <Text className="text-xs font-semibold text-muted-foreground">
              {totalReactions > 0 ? totalReactions : t('like', 'Like')}
            </Text>
          </View>

          <View className="min-w-0 shrink flex-row items-center gap-2">
            <Icon as={MessageSquare} size={16} className="text-muted-foreground" />
            <Text className="shrink text-xs font-semibold text-muted-foreground" numberOfLines={2}>
              {commentsCount > 0 ? t('comments_count', '{{count}} comments', { count: commentsCount }) : t('discuss', 'Discuss')}
            </Text>
          </View>
        </View>

        {/* Bookmark & Share Actions */}
        <View className="shrink-0 flex-row items-center">
          {onBookmarkToggle && (
            <TouchableOpacity
              onPress={() => onBookmarkToggle(id, !isBookmarked)}
              className="h-touch w-touch items-center justify-center rounded-full"
              accessibilityRole="button"
              accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Bookmark notice'}
            >
              <Bookmark
                size={18}
                color={isBookmarked ? colors.primary : colors.mutedForeground}
                fill={isBookmarked ? colors.primary : 'none'}
              />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={handleShare}
            className="h-touch w-touch items-center justify-center rounded-full"
            accessibilityRole="button"
            accessibilityLabel="Share notice"
          >
            <Icon as={Share2} size={18} className="text-muted-foreground" />
          </TouchableOpacity>
        </View>
      </View>

      {/* 6. Primary Action CTA Button */}
      <View className="px-4 pb-4 pt-1">
        {requiresAck && !hasAcknowledged ? (
          <Button
            variant="warning-solid"
            size="sm"
            leftIcon={AcknowledgeIcon}
            onPress={() => {
              if (onAcknowledge) {
                onAcknowledge(id);
              } else {
                onPress(notice);
              }
            }}
            className="w-full"
            textClassName="text-xs"
            adjustsFontSizeToFit
            accessibilityLabel="Acknowledge notice"
          >
            {t('acknowledge_and_discuss', 'Acknowledge Notice & Open Discussion')}
          </Button>
        ) : (
          <Button
            variant="default"
            purpose="view"
            size="sm"
            rightIcon={ViewIcon}
            onPress={() => onPress(notice)}
            className="w-full"
            textClassName="text-xs"
            adjustsFontSizeToFit
            accessibilityLabel="View full announcement"
          >
            {t('view_full_announcement_discussion', 'View Full Announcement & Discussion')}
          </Button>
        )}
      </View>
    </View>
  );
};

export default NoticePostCard;
