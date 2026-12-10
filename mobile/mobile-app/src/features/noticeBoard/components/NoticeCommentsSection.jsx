import React, { useCallback, useEffect, useState } from 'react';
import { View, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/common/Button';
import { Avatar } from '@/components/common/Avatar';
import { TextInput } from '@/components/forms/TextInput';
import { Send, Trash2, MessageSquare, ChevronDown, ChevronUp, Flag, UserX } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';
import { ReportNoteModal } from '@/src/features/directory/components/ReportNoteModal';
import { getBlockedResidentIds, blockResident } from '@/src/features/directory/utils/blockStorage';
import { submitContentReport } from '@/src/features/directory/services/contentReportService';

const getCommentAuthorId = (comment) => {
  const author = comment?.createdBy || {};
  const id = author._id || author.id || comment?.userId?._id || comment?.userId;
  return id ? String(id) : '';
};

/**
 * NoticeCommentsSection
 * Renders the notice comments list, empty state, and interactive post input.
 * Supports collapsing/expanding comments on heading touch.
 * Supports deleting comments for admin/creator.
 */
export function NoticeCommentsSection({
  comments = [],
  loading = false,
  addingComment = false,
  allowComments = true,
  onAddComment,
  onDeleteComment,
  currentUserId,
  isAdmin = false,
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [commentText, setCommentText] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  // Guideline 1.2: users can report objectionable comments and block abusive users.
  const [blockedUserIds, setBlockedUserIds] = useState([]);
  const [reportingComment, setReportingComment] = useState(null);

  useEffect(() => {
    let active = true;
    getBlockedResidentIds().then((ids) => {
      if (active) setBlockedUserIds(ids);
    });
    return () => {
      active = false;
    };
  }, []);

  const visibleComments = comments.filter((c) => !blockedUserIds.includes(getCommentAuthorId(c)));

  const handleReportSubmitted = useCallback(
    async (reason, shouldBlockAuthor) => {
      if (!reportingComment) return false;
      const authorId = getCommentAuthorId(reportingComment);
      try {
        await submitContentReport({
          contentType: 'NOTICE_COMMENT',
          contentId: String(reportingComment._id || reportingComment.id),
          authorId,
          authorName: reportingComment.createdBy?.name || reportingComment.authorName,
          excerpt: reportingComment.content,
          reason,
          feature: 'OTHER',
        });
      } catch {
        Alert.alert(
          t('report_failed_title', 'Report Not Sent'),
          t('report_failed_desc', 'We could not send your report. Please check your connection and try again.')
        );
        return false;
      }
      if (shouldBlockAuthor && authorId) {
        setBlockedUserIds(await blockResident(authorId));
      }
      Alert.alert(
        t('report_submitted_title', 'Report Submitted'),
        t(
          'report_submitted_desc',
          'Thank you. This comment has been reported to the Nahom moderation team for review. We enforce a strict zero-tolerance policy for objectionable or abusive content.'
        )
      );
      setReportingComment(null);
      return true;
    },
    [reportingComment, t]
  );

  const handleBlock = (authorId, authorName) => {
    Alert.alert(
      t('block_neighbor_title', 'Block Neighbor?'),
      `${t('block_neighbor_confirm_prefix', 'Are you sure you want to block')} ${authorName}? ${t(
        'block_neighbor_confirm_suffix',
        'You will no longer see their comments or notes.'
      )}`,
      [
        { text: t('cancel', 'Cancel'), style: 'cancel' },
        {
          text: t('block', 'Block'),
          style: 'destructive',
          onPress: async () => setBlockedUserIds(await blockResident(authorId)),
        },
      ]
    );
  };

  const handlePost = async () => {
    if (!allowComments) return;
    const trimmed = commentText.trim();
    if (!trimmed || addingComment) return;
    try {
      await onAddComment(trimmed);
      setCommentText('');
      setIsExpanded(true);
    } catch (e) {
      console.error('Failed to add comment:', e);
    }
  };

  return (
    <View className="mt-4 mb-6">
      {/* Interactive Section Header (Touch heading to expand/hide comments) */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setIsExpanded((prev) => !prev)}
        className="mb-3 min-h-touch flex-row items-center justify-between rounded-xl bg-muted px-4 py-3"
        accessibilityRole="button"
        accessibilityLabel={`${isExpanded ? t('hide', 'Hide') : t('show', 'Show')} ${t('comments', 'comments')}`}
      >
        <View className="me-2 min-w-0 flex-1 flex-row items-center gap-2">
          <MessageSquare size={18} color={colors.mutedForeground} />
          <Text className="min-w-0 flex-1 text-base font-bold text-foreground" numberOfLines={1}>
            {t('comments', 'Comments')} ({visibleComments.length})
          </Text>
          {!allowComments && (
            <View className="shrink-0 rounded-md bg-card px-2 py-0.5">
              <Text className="text-micro font-bold uppercase text-muted-foreground">
                {t('disabled_by_admin', 'Disabled by Admin')}
              </Text>
            </View>
          )}
        </View>

        <View className="flex-row items-center gap-2 shrink-0">
          {loading && <ActivityIndicator size="small" color={colors.mutedForeground} />}
          <Text className="text-xs font-semibold text-muted-foreground">
            {isExpanded ? t('hide', 'Hide') : t('show', 'Show')}
          </Text>
          {isExpanded ? (
            <ChevronUp size={18} color={colors.mutedForeground} />
          ) : (
            <ChevronDown size={18} color={colors.mutedForeground} />
          )}
        </View>
      </TouchableOpacity>

      {/* Collapsible Content */}
      {isExpanded && (
        <View>
          {/* Comment Input Form (only if enabled) */}
          {allowComments ? (
            <View className="mb-4 flex-row items-center gap-2">
              <View className="min-w-0 flex-1">
                <TextInput
                  accessibilityLabel={t('write_a_comment', 'Write a comment...')}
                  placeholder={t('write_a_comment', 'Write a comment...')}
                  value={commentText}
                  onChangeText={setCommentText}
                  returnKeyType="send"
                  onSubmitEditing={handlePost}
                  editable={!addingComment}
                  multiline
                  className="text-foreground py-2 text-sm max-h-24"
                />
              </View>
              <Button
                size="icon"
                variant="default"
                onPress={handlePost}
                disabled={!commentText.trim() || addingComment}
                loading={addingComment}
                accessibilityLabel="Send comment"
              >
                <Send size={18} color={colors.onPrimary} />
              </Button>
            </View>
          ) : (
            <View className="mb-4 items-center rounded-xl bg-muted p-3">
              <Text className="text-center text-xs font-medium text-muted-foreground">
                {t('comments_disabled_notice', 'Comments have been turned off for this announcement.')}
              </Text>
            </View>
          )}

          {/* Comments List */}
          {visibleComments.length === 0 && !loading ? (
            <View className="my-2 items-center justify-center rounded-xl bg-muted p-6">
              <Text className="text-center text-sm font-medium text-muted-foreground">
                No comments yet. Be the first to start the conversation!
              </Text>
            </View>
          ) : (
        <View className="gap-3">
          {visibleComments.map((comment) => {
            const author = comment.createdBy || {};
            const isAuthor =
              currentUserId &&
              (author._id === currentUserId || author.id === currentUserId || comment.userId === currentUserId);

            const isAdminComment =
              comment.isAdminComment === true ||
              author.role === 'Community Admin' ||
              comment.authorRole === 'Community Admin' ||
              comment.authorName === 'Community Admin' ||
              (isAuthor && isAdmin);

            const authorDisplayName = isAdminComment
              ? 'Community Admin'
              : (author.name || comment.authorName || author.username || 'Resident');

            const initials = authorDisplayName
              .split(' ')
              .map((n) => n[0])
              .join('')
              .toUpperCase()
              .slice(0, 2);

            const canDelete = isAdmin || isAuthor;
            const commentAuthorId = getCommentAuthorId(comment);
            const canModerate = !isAuthor && !isAdminComment;

            const timeFormatted = comment.createdAt
              ? new Date(comment.createdAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '';

            return (
              <View
                key={comment._id || comment.id}
                className={`rounded-2xl border p-3 ${
                  isAdminComment
                    ? 'border-primary/20 bg-secondary'
                    : 'border-border/60 bg-card'
                }`}
              >
                <View className="mb-2 flex-row items-center justify-between">
                  <View className="min-w-0 flex-1 flex-row items-center gap-2">
                    <Avatar
                      fallback={initials}
                      size="sm"
                      className={isAdminComment ? 'bg-primary/20' : ''}
                    />
                    <View className="min-w-0 flex-1">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text
                          className={`shrink text-xs ${
                            isAdminComment ? 'font-bold text-primary-ink' : 'font-semibold text-foreground'
                          }`}
                          numberOfLines={1}
                        >
                          {authorDisplayName}
                        </Text>
                        {isAdminComment && (
                          <View className="rounded-full bg-primary/15 px-2 py-0.5">
                            <Text className="text-micro font-bold uppercase tracking-widest text-primary-ink">
                              Admin
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text className="text-2xs font-medium text-muted-foreground">
                        {timeFormatted}
                      </Text>
                    </View>
                  </View>

                  {canModerate && (
                    <View className="flex-row items-center">
                      <TouchableOpacity
                        onPress={() => setReportingComment(comment)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        className="h-9 w-9 items-center justify-center rounded-full"
                        accessibilityLabel="Report comment"
                        accessibilityRole="button"
                      >
                        <Flag size={16} color={colors.mutedForeground} />
                      </TouchableOpacity>
                      {commentAuthorId ? (
                        <TouchableOpacity
                          onPress={() => handleBlock(commentAuthorId, authorDisplayName)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                          className="h-9 w-9 items-center justify-center rounded-full"
                          accessibilityLabel="Block user"
                          accessibilityRole="button"
                        >
                          <UserX size={16} color={colors.mutedForeground} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  )}

                  {canDelete && (
                    <TouchableOpacity
                      onPress={() => onDeleteComment && onDeleteComment(comment._id || comment.id)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      className="h-9 w-9 items-center justify-center rounded-full"
                      accessibilityLabel="Delete comment"
                      accessibilityRole="button"
                    >
                      <Trash2 size={16} color={colors.danger} />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Comment Text Content */}
                <Text className="ps-10 text-start text-sm font-medium leading-snug text-foreground">
                  {comment.content}
                </Text>
              </View>
            );
          })}
        </View>
      )}
        </View>
      )}

      {reportingComment ? (
        <ReportNoteModal
          visible
          noteId={String(reportingComment._id || reportingComment.id)}
          authorName={reportingComment.createdBy?.name || reportingComment.authorName || 'Resident'}
          authorUserId={getCommentAuthorId(reportingComment)}
          noteContent={reportingComment.content || ''}
          contentNoun="comment"
          onClose={() => setReportingComment(null)}
          onReportSubmitted={handleReportSubmitted}
        />
      ) : null}
    </View>
  );
}

export default NoticeCommentsSection;
