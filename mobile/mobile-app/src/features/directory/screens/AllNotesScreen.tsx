import { SubmitStatusButton, type SubmitStatus } from '@/components/ui/SubmitStatusButton';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { brand, sizes } from '@/lib/theme/tokens';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { PressableScale } from '@/lib/theme/motion';
import React, { useState, useEffect, useMemo } from 'react';
import { View, ScrollView, TouchableOpacity, Linking, Alert } from 'react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { getLocalizedPresetNotes } from '../types/communityNoteTypes';
import { useCommunityNote, formatExpirationCountdown } from '../hooks/useCommunityNote';
import { DirectoryQuickMessageSheet } from '../components/DirectoryQuickMessageSheet';
import { ReportNoteModal } from '../components/ReportNoteModal';
import { NoteIcon } from '../components/NoteIcon';
import { getBlockedResidentIds, blockResident } from '../utils/blockStorage';
import { submitContentReport } from '../services/contentReportService';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useTranslation } from '@/src/utils/i18n';
import Animated from 'react-native-reanimated';
import { EnterView, enter, useResponsive, useTheme } from '@/lib/theme';
import { Sparkles, ThumbsUp, Phone, Clock, Flag, ShieldAlert, UserX } from 'lucide-react-native';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export function AllNotesScreen() {
  const [currentTab, setCurrentTab] = useState<'feed' | 'compose'>('feed');
  const { t, tRole } = useTranslation();
  const { user } = useAuth();
  const currentUserId = user?.id || (user as any)?._id;
  const { colors } = useTheme();
  const { isTablet, gutter } = useResponsive();
  const columnStyle = {
    width: '100%' as const,
    alignSelf: 'center' as const,
    paddingHorizontal: gutter,
  };

  const {
    myActiveNote,
    activeNotes,
    noteText,
    setNoteText,
    loading,
    onPublish,
    onDelete,
    onSelectPreset,
  } = useCommunityNote();

  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [selectedMemberForMsg, setSelectedMemberForMsg] = useState<any>(null);
  const [interestedNoteIds, setInterestedNoteIds] = useState<Set<string>>(new Set());

  // Blocked users & reporting management (Apple Review Guideline 1.2 Compliance)
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
  const [reportingNote, setReportingNote] = useState<any | null>(null);

  useEffect(() => {
    getBlockedResidentIds().then(setBlockedUserIds).catch(() => {});
  }, []);

  const visibleNotes = useMemo(() => {
    if (!blockedUserIds || blockedUserIds.length === 0) return activeNotes;
    return activeNotes.filter((note) => {
      const authorId = typeof note.userId === 'string' ? note.userId : (note.userId as any)?._id || note._id;
      return !blockedUserIds.includes(String(authorId));
    });
  }, [activeNotes, blockedUserIds]);

  const charCount = noteText.length;
  const isOverLimit = charCount > 80;

  const localizedPresetOptions = getLocalizedPresetNotes(t);

  const [publishStatus, setPublishStatus] = React.useState<SubmitStatus>('idle');
  const handlePublishNote = async () => {
    setPublishStatus('loading');
    try {
      await onPublish();
      // Show the tick for a moment before leaving the composer.
      setPublishStatus('success');
      await new Promise((resolve) => setTimeout(resolve, 1300));
      setCurrentTab('feed');
    } finally {
      setPublishStatus('idle');
    }
  };

  const handleDeleteNote = async () => {
    await onDelete();
    setCurrentTab('feed');
  };
  // Deleting a note can't be undone, so ask first.
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await handleDeleteNote();
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };


  const handleInterested = (targetMember: any, noteId: string) => {
    setInterestedNoteIds((current) => new Set(current).add(noteId));
    setSelectedMemberForMsg(targetMember);
    setQuickSheetOpen(true);
  };

  const handleCall = (phone: string) => {
    const dialNumber = phone.replace(/[^\d+]/g, '');
    if (dialNumber) Linking.openURL(`tel:${dialNumber}`).catch(() => {});
  };

  const handleReportSubmitted = async (reason: string, shouldBlockAuthor: boolean): Promise<boolean> => {
    if (!reportingNote) return false;
    const authorId = typeof reportingNote.userId === 'string'
      ? reportingNote.userId
      : (reportingNote.userId as any)?._id || '';
    const authorName = reportingNote.userName;

    // Guideline 1.2: the report must actually reach the operator. Do not claim success otherwise.
    try {
      await submitContentReport({
        contentType: 'COMMUNITY_NOTE',
        contentId: String(reportingNote._id || reportingNote.id),
        authorId: authorId ? String(authorId) : undefined,
        authorName,
        excerpt: reportingNote.text,
        reason,
      });
    } catch {
      Alert.alert(
        t('report_failed_title', 'Report Not Sent'),
        t('report_failed_desc', 'We could not send your report. Please check your connection and try again.'),
        [{ text: t('ok', 'OK') }]
      );
      return false;
    }

    if (shouldBlockAuthor && authorId) {
      const updated = await blockResident(String(authorId));
      setBlockedUserIds(updated);
    }

    Alert.alert(
      t('report_submitted_title', 'Report Submitted'),
      t(
        'report_submitted_desc',
        'Thank you. This note has been reported to the Nahom moderation team for review. We enforce a strict zero-tolerance policy for objectionable or abusive content.'
      ),
      [{ text: t('ok', 'OK') }]
    );
    setReportingNote(null);
    return true;
  };

  const handleDirectBlock = (authorName: string, authorId: string) => {
    Alert.alert(
      t('block_neighbor_title', 'Block Neighbor?'),
      t(
        'block_neighbor_confirm',
        `Are you sure you want to block ${authorName}? You will no longer see notes or updates from this resident.`
      ),
      [
        { text: t('cancel', 'Cancel'), style: 'cancel' },
        {
          text: t('block', 'Block'),
          style: 'destructive',
          onPress: async () => {
            const updated = await blockResident(String(authorId));
            setBlockedUserIds(updated);
            Alert.alert(
              t('neighbor_blocked_title', 'Resident Blocked'),
              t('neighbor_blocked_desc', `${authorName} has been blocked.`)
            );
          },
        },
      ]
    );
  };

  return (
    <ScreenShell
      title={t('all_community_notes', 'All Community Notes')}
      subtitle={t('community_notes_sub', 'Discover 24-hour neighbor notes & publish your status')}
      iconName="Sparkles"
      showBackButton={true}
    >
      <View className="flex-1 bg-background pt-2" style={columnStyle}>
        {/* Navigation Segmented Control */}
        <EnterView index={0} className="mb-4">
          <SegmentedControl
            segments={[
              { key: 'feed', label: `${t('all_notes_tab', 'All Notes')} (${visibleNotes.length || 0})` },
              { key: 'compose', label: myActiveNote ? t('my_active_note_tab', 'My Active Note') : t('publish_note_tab', '+ Publish Note') },
            ]}
            activeSegment={currentTab}
            onChange={(tab) => setCurrentTab(tab as any)}
          />
        </EnterView>

        {currentTab === 'compose' ? (
          <KeyboardAwareScrollView {...screenScrollProps}
            className="flex-1"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-4"
            contentContainerStyle={{ paddingBottom: sizes.bottomNavClearance + 16 }}
          >
            {/* Active Note Banner */}
            <EnterView index={1}>
              {myActiveNote ? (
                <View className="gap-2 rounded-3xl bg-primary/10 p-4">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="min-w-0 flex-1 text-micro font-bold uppercase tracking-widest text-primary-ink">
                      {t('active_community_note_banner', 'Active Community Note')}
                    </Text>
                    <View className="flex-row items-center gap-1 rounded-full bg-card px-3 py-1">
                      <Clock size={12} color={colors.mutedForeground} />
                      <Text className="text-2xs font-semibold text-muted-foreground">
                        {formatExpirationCountdown(myActiveNote.expiresAt)}
                      </Text>
                    </View>
                  </View>
                  <View className="flex-row items-start gap-1.5">
                    {myActiveNote.emoji ? (
                      <View className="mt-0.5">
                        <NoteIcon name={myActiveNote.emoji} color={colors.primaryInk} />
                      </View>
                    ) : null}
                    <Text className="min-w-0 flex-1 text-base font-bold leading-snug text-foreground">
                      {myActiveNote.text}
                    </Text>
                  </View>
                </View>
              ) : (
                <View className="flex-row items-center gap-3 rounded-3xl bg-card border border-border p-4 shadow-sm">
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-primary/10">
                    <Sparkles size={20} color={colors.primaryInk} />
                  </View>
                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text className="text-sm font-bold text-foreground">
                      {t('post_24h_note_banner', 'Post a 24-Hour Community Note')}
                    </Text>
                    <Text className="text-xs font-medium leading-snug text-muted-foreground">
                      {t('post_24h_note_sub', 'Let neighbors know what activities, hobbies, or quick events you are hosting or looking for today!')}
                    </Text>
                  </View>
                </View>
              )}
            </EnterView>

            {/* Composer panel: presets + custom input */}
            <EnterView index={2} className="gap-4 rounded-3xl bg-card border border-border p-4 shadow-sm">
              {/* Quick Presets */}
              <View className="gap-3">
                <View className="flex-row items-center gap-2">
                  <Sparkles size={16} color={colors.primaryInk} />
                  <Text className="text-lg font-bold tracking-tight text-foreground">
                    {myActiveNote ? t('replace_note_idea_header', 'Replace Note with Idea') : t('quick_idea_presets_header', 'Quick Idea Presets')}
                  </Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pe-4" className="flex-row">
                  {localizedPresetOptions.map((preset, index) => (
                    <Animated.View key={preset.id} entering={enter.pop(Math.min(index, 8))}>
                      <PressableScale
                        onPress={() => onSelectPreset(preset.id, preset.defaultText)}
                        scaleTo={0.94}
                        accessibilityRole="button"
                        accessibilityLabel={preset.label}
                        className="min-h-touch items-center justify-center rounded-full bg-muted px-4 active:bg-primary/10"
                      >
                        <Text className="text-xs font-semibold text-foreground">{preset.label}</Text>
                      </PressableScale>
                    </Animated.View>
                  ))}
                </ScrollView>
              </View>

              {/* Custom Input */}
              <View className="gap-2">
                <Input
                  value={noteText}
                  onChangeText={setNoteText}
                  placeholder={t('custom_note_placeholder', 'Type your 24-hour note (max 80 chars)...')}
                  multiline
                  numberOfLines={3}
                  className="min-h-[6.25rem] rounded-2xl border-input bg-card p-4 text-sm text-foreground"
                />
                <View className="flex-row justify-end px-1">
                  <Text className={`text-2xs font-semibold ${isOverLimit ? 'text-danger' : 'text-muted-foreground'}`}>
                    {charCount} / 80
                  </Text>
                </View>
              </View>
            </EnterView>

            {/* Safety & Conduct Disclaimer (Apple Review Guideline 1.2 Compliance) */}
            <EnterView index={3} className="flex-row items-start gap-3 rounded-2xl bg-info-soft p-4">
              <ShieldAlert size={18} color={colors.info} />
              <View className="min-w-0 flex-1">
                <Text className="text-xs font-bold text-foreground">
                  {t('community_standards_title', 'Community Conduct Standards')}
                </Text>
                <Text className="mt-0.5 text-2xs font-medium leading-relaxed text-muted-foreground">
                  {t(
                    'community_standards_desc',
                    'By publishing, you agree to our Terms of Service. Harassment, vulgarity, hate speech, defamation, or commercial spam will result in immediate content removal and account suspension.'
                  )}
                </Text>
              </View>
            </EnterView>

            {/* Actions */}
            <EnterView index={4} className="flex-row gap-3 pt-1">
              {myActiveNote ? (
                <Button
                  variant="destructive"
                  size="lg"
                  onPress={() => setConfirmDeleteOpen(true)}
                  disabled={loading}
                  className="min-w-0 flex-1"
                  textClassName="text-xs font-bold"
                >
                  {t('delete_note_btn', 'Delete Note')}
                </Button>
              ) : null}

              <SubmitStatusButton
                status={publishStatus}
                label={myActiveNote ? t('update_note_btn', 'Update Note') : t('publish_note_24h_btn', 'Publish Note')}
                loadingLabel={t('publishing', 'Publishing…')}
                successLabel={t('published', 'Published')}
                onPress={handlePublishNote}
                disabled={loading || charCount === 0 || isOverLimit}
                color={brand.orange}
                textColor={brand.navy}
                className="min-w-0 flex-1"
              />
            </EnterView>
          </KeyboardAwareScrollView>
        ) : (
          /* All Notes Feed */
          <ScrollView {...screenScrollProps} className="flex-1" showsVerticalScrollIndicator={false} contentContainerClassName="gap-3" contentContainerStyle={{ paddingBottom: sizes.bottomNavClearance + 16 }}>
            {visibleNotes.length > 0 ? (
              visibleNotes.map((note, noteIndex) => {
                const authorName = note.userName || t('logged_in_resident', 'Community Resident');
                const authorUnit = note.userUnit || t('active_resident', 'Villa Resident');
                const initial = authorName.charAt(0).toUpperCase();
                const rawRole = note.role || 'RESIDENT';
                const roleLabel = tRole(rawRole, rawRole.toUpperCase());
                const roleVariant: StatusVariant = String(rawRole).toUpperCase().includes('GUARD')
                  ? 'warning'
                  : String(rawRole).toUpperCase().includes('STAFF')
                  ? 'info'
                  : 'success';

                const phoneNum = note.phone || note.memberData?.phone;
                const intercomNum = note.intercomNumber || note.memberData?.intercomNumber;

                const targetUserId = typeof note.userId === 'string' ? note.userId : (note.userId as any)?._id || note._id;
                const noteId = note._id || note.id || targetUserId;
                const isOwnNote = String(targetUserId) === String(currentUserId);

                const targetMember = note.memberData || {
                  id: targetUserId,
                  userId: targetUserId,
                  name: authorName,
                  unitNumber: authorUnit,
                  role: String(rawRole).toLowerCase(),
                  phone: phoneNum,
                  intercomNumber: intercomNum,
                };

                return (
                  <Animated.View
                    key={note._id || note.id}
                    entering={noteIndex <= 8 ? enter.rise(noteIndex + 1) : undefined}
                    className="gap-3 rounded-2xl bg-card border border-border p-4 shadow-xs"
                  >
                    {/* Header Row: Avatar + Author Info + Expiry & Controls */}
                    <View className="flex-row items-start justify-between">
                      <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
                        {/* Avatar initials */}
                        <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
                          <Text skipTranslate className="text-base font-bold text-primary-ink">{initial}</Text>
                        </View>
                        {/* Name + Badge + Unit */}
                        <View className="min-w-0 flex-1 justify-center">
                          <View className="flex-row flex-wrap items-center gap-2">
                            <Text className="text-sm font-bold tracking-tight text-foreground">{authorName}</Text>
                            <StatusBadge label={roleLabel} variant={roleVariant} size="sm" />
                          </View>
                          <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={2}>
                            {authorUnit}{phoneNum ? ` • ${phoneNum}` : ''}
                          </Text>
                        </View>
                      </View>

                      {/* Expiry Pill & Flag Report Button (Guideline 1.2 Compliance) */}
                      <View className="shrink-0 flex-row items-center gap-1">
                        <View className="shrink-0 rounded-full bg-muted px-3 py-1">
                          <Text className="text-2xs font-semibold text-muted-foreground">
                            {formatExpirationCountdown(note.expiresAt)}
                          </Text>
                        </View>

                        {!isOwnNote && (
                          <TouchableOpacity
                            onPress={() => setReportingNote(note)}
                            hitSlop={8}
                            className="h-8 w-8 items-center justify-center rounded-full bg-muted active:bg-danger-soft"
                            accessibilityRole="button"
                            accessibilityLabel={t('report_note', 'Report Note')}
                          >
                            <Flag size={14} color={colors.mutedForeground} />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    {/* Note Content Bubble */}
                    <View className="rounded-2xl bg-muted p-4">
                      <View className="flex-row items-start gap-1.5">
                        {note.emoji ? (
                          <View className="mt-0.5">
                            <NoteIcon name={note.emoji} color={colors.primaryInk} />
                          </View>
                        ) : null}
                        <Text className="min-w-0 flex-1 text-sm font-medium leading-relaxed text-foreground">
                          {note.text}
                        </Text>
                      </View>
                    </View>

                    {/* Action Row */}
                    <View className="w-full flex-row items-center gap-2">
                      <Button
                        variant="default"
                        size="sm"
                        onPress={() => handleInterested(targetMember, noteId)}
                        leftIcon={ThumbsUp}
                        className="min-w-0 flex-1"
                        textClassName="text-xs font-bold text-primary-foreground"
                      >
                        {interestedNoteIds.has(noteId)
                          ? t('btn_interested_selected', 'Interested')
                          : t('btn_interested', 'Interested')}
                      </Button>

                      {phoneNum ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onPress={() => handleCall(phoneNum)}
                          leftIcon={Phone}
                          className="px-4"
                          textClassName="text-xs font-semibold"
                        >
                          {t('btn_call', 'Call')}
                        </Button>
                      ) : null}

                      {!isOwnNote && (
                        <TouchableOpacity
                          onPress={() => handleDirectBlock(authorName, String(targetUserId))}
                          hitSlop={8}
                          className="h-touch w-touch items-center justify-center rounded-full bg-muted active:bg-danger-soft"
                          accessibilityRole="button"
                          accessibilityLabel={t('block_neighbor', 'Block Neighbor')}
                        >
                          <UserX size={16} color={colors.mutedForeground} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </Animated.View>
                );
              })
            ) : (
              <EnterView index={1} className="items-center justify-center gap-2 rounded-3xl bg-card border border-border px-4 py-12 shadow-sm">
                <View className="mb-2 h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <Sparkles size={28} color={colors.primaryInk} />
                </View>
                <Text className="text-center text-lg font-bold tracking-tight text-foreground">
                  {t('no_active_notes_title', 'No active community notes')}
                </Text>
                <Text className="max-w-[260px] text-center text-xs font-medium leading-snug text-muted-foreground">
                  {t('no_active_notes_sub', "Be the first to share what's happening in your community today.")}
                </Text>
                <Button
                  variant="default"
                  size="default"
                  onPress={() => setCurrentTab('compose')}
                  className="mt-3 px-6"
                  textClassName="text-xs font-bold"
                >
                  {t('publish_first_note_btn', 'Publish First Note')}
                </Button>
              </EnterView>
            )}
          </ScrollView>
        )}
      </View>

      {/* Messaging Sheet */}
      <DirectoryQuickMessageSheet
        visible={quickSheetOpen}
        onClose={() => setQuickSheetOpen(false)}
        member={selectedMemberForMsg}
      />

      {/* Report Note BottomSheet Modal (Guideline 1.2 Compliance) */}
      {reportingNote && (
        <ReportNoteModal
          visible={Boolean(reportingNote)}
          noteId={reportingNote._id || reportingNote.id}
          authorName={reportingNote.userName || t('logged_in_resident', 'Community Resident')}
          authorUserId={typeof reportingNote.userId === 'string' ? reportingNote.userId : (reportingNote.userId as any)?._id || ''}
          noteContent={reportingNote.text || ''}
          onClose={() => setReportingNote(null)}
          onReportSubmitted={handleReportSubmitted}
        />
      )}
      <ConfirmationModal
        visible={confirmDeleteOpen}
        title={t('delete_note_confirm_title', 'Delete your note?')}
        message={t('delete_note_confirm_msg', 'Your note will be removed from the community feed. This cannot be undone.')}
        confirmLabel={t('delete', 'Delete')}
        cancelLabel={t('cancel', 'Cancel')}
        variant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </ScreenShell>
  );
}

export default AllNotesScreen;
