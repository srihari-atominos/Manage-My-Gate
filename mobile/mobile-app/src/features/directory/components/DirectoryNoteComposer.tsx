import { SubmitStatusButton, type SubmitStatus } from '@/components/ui/SubmitStatusButton';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { brand } from '@/lib/theme/tokens';
import { PressableScale } from '@/lib/theme/motion';
import React, { useState, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { NoteIcon } from './NoteIcon';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { getLocalizedPresetNotes } from '../types/communityNoteTypes';
import { useCommunityNote, formatExpirationCountdown } from '../hooks/useCommunityNote';
import { useDirectoryMessaging } from '../hooks/useDirectoryMessaging';
import { DirectoryQuickMessageSheet } from './DirectoryQuickMessageSheet';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';
import { Sparkles, ThumbsUp, Phone } from 'lucide-react-native';

export interface DirectoryNoteComposerProps {
  visible: boolean;
  onClose: () => void;
  initialTab?: 'compose' | 'feed';
}

export const DirectoryNoteComposer = ({
  visible,
  onClose,
  initialTab = 'compose',
}: DirectoryNoteComposerProps) => {
  const [currentTab, setCurrentTab] = useState<'compose' | 'feed'>(initialTab);
  const {
    quickSheetOpen,
    setQuickSheetOpen,
    selectedMember,
    onOpenQuickMessage: onInterestedInNote,
  } = useDirectoryMessaging();
  const { t, tRole } = useTranslation();
  const { colors } = useTheme();

  const {
    myActiveNote,
    activeNotes,
    totalActiveNotesCount,
    noteText,
    setNoteText,
    loading,
    onPublish,
    onDelete,
    onSelectPreset,
  } = useCommunityNote();

  useEffect(() => {
    if (visible) {
      setCurrentTab(initialTab);
    }
  }, [visible, initialTab]);

  const charCount = noteText.length;
  const isOverLimit = charCount > 80;
  const localizedPresetOptions = getLocalizedPresetNotes(t);

  const [publishStatus, setPublishStatus] = React.useState<SubmitStatus>('idle');
  const handlePublish = async () => {
    setPublishStatus('loading');
    try {
      await onPublish();
      // Show the tick for a moment before leaving the composer.
      setPublishStatus('success');
      await new Promise((resolve) => setTimeout(resolve, 1300));
      onClose();
    } finally {
      setPublishStatus('idle');
    }
  };

  const handleDelete = async () => {
    await onDelete();
    onClose();
  };
  // Deleting a note can't be undone, so ask first.
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await handleDelete();
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };


  return (
    <>
      <BottomSheet
      visible={visible}
      onClose={onClose}
      title={currentTab === 'compose' ? (myActiveNote ? t('manage_active_note', 'Manage Active Note') : t('whats_happening', "What's happening?")) : t('community_notes_feed', 'Community Notes Feed')}
    >
      <View className="gap-4 px-4 pb-6">
        {/* Navigation Segmented Control */}
        <SegmentedControl
          segments={[
            { key: 'compose', label: myActiveNote ? t('my_note_tab', 'My Note') : t('add_note_tab', 'Add Note') },
            { key: 'feed', label: `${t('all_notes_tab', 'All Notes')} (${totalActiveNotesCount || activeNotes.length || 0})` },
          ]}
          activeSegment={currentTab}
          onChange={(tab) => setCurrentTab(tab as any)}
        />

        {currentTab === 'compose' ? (
          <View className="gap-4">
            {/* Active Note Banner inside Composer */}
            {myActiveNote ? (
              <View className="flex-row items-center justify-between rounded-2xl bg-primary/10 p-4">
                <View className="min-w-0 flex-1 pe-2">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-micro font-bold uppercase tracking-widest text-primary-ink">
                      {t('active_community_note', 'Active Community Note')}
                    </Text>
                    <Text className="text-2xs font-semibold text-muted-foreground">
                      {formatExpirationCountdown(myActiveNote.expiresAt)}
                    </Text>
                  </View>
                  <View className="mt-1 flex-row items-start gap-1.5">
                    {myActiveNote.emoji ? (
                      <View className="mt-0.5">
                        <NoteIcon name={myActiveNote.emoji} color={colors.primaryInk} />
                      </View>
                    ) : null}
                    <Text className="min-w-0 flex-1 text-sm font-bold text-foreground" numberOfLines={2}>
                      {myActiveNote.text}
                    </Text>
                  </View>
                </View>
                <Button
                  variant="destructive"
                  size="sm"
                  onPress={() => setConfirmDeleteOpen(true)}
                  disabled={loading}
                  className="px-3"
                  textClassName="text-xs font-bold"
                >
                  {t('delete_btn', 'Delete')}
                </Button>
              </View>
            ) : (
              <Text className="text-xs font-medium leading-snug text-muted-foreground">
                {t('post_temporary_note_sub', 'Post a temporary 24-hour note to your community. Let neighbors know what you are up to!')}
              </Text>
            )}

            {/* Quick Ideas Presets */}
            <View className="gap-2">
              <View className="flex-row items-center gap-2 mb-1">
                <Sparkles size={16} color={colors.primaryInk} />
                <Text className="text-sm font-bold text-foreground">
                  {myActiveNote ? t('change_note', 'Change Note') : t('quick_ideas', 'Quick Ideas')}
                </Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="pe-4 gap-2" className="flex-row" keyboardShouldPersistTaps="handled">
                {localizedPresetOptions.map((preset) => (
                  <PressableScale
                    key={preset.id}
                    onPress={() => onSelectPreset(preset.id, preset.defaultText)}
                    scaleTo={0.94}
                    accessibilityRole="button"
                    accessibilityLabel={preset.label}
                    className="min-h-touch items-center justify-center rounded-full bg-muted px-4 active:bg-primary/10"
                  >
                    <Text className="text-xs font-semibold text-foreground">{preset.label}</Text>
                  </PressableScale>
                ))}
              </ScrollView>
            </View>

            {/* Text Input with Character Counter */}
            <View className="gap-1">
              <Input
                value={noteText}
                onChangeText={setNoteText}
                placeholder={t('custom_note_placeholder', 'Type your note (max 80 chars)...')}
                multiline
                numberOfLines={3}
                className="min-h-[5rem] rounded-2xl border-input bg-card p-3 text-sm text-foreground"
              />
              <View className="flex-row justify-end px-1">
                <Text
                  className={`text-2xs font-semibold ${
                    isOverLimit ? 'text-danger' : 'text-muted-foreground'
                  }`}
                >
                  {charCount} / 80
                </Text>
              </View>
            </View>

            {/* Action Buttons */}
            <View className="flex-row gap-2">
              {myActiveNote ? (
                <Button
                  variant="destructive"
                  size="lg"
                  onPress={() => setConfirmDeleteOpen(true)}
                  disabled={loading}
                  className="min-w-0 flex-1"
                  textClassName="font-bold"
                >
                  {t('delete_note', 'Delete Note')}
                </Button>
              ) : null}

              <SubmitStatusButton
                status={publishStatus}
                label={myActiveNote ? t('update_note', 'Update Note') : t('publish_note_24h', 'Publish Note')}
                loadingLabel={t('publishing', 'Publishing…')}
                successLabel={t('published', 'Published')}
                onPress={handlePublish}
                disabled={loading || charCount === 0 || isOverLimit}
                color={brand.orange}
                textColor={brand.navy}
                className="min-w-0 flex-1"
              />
            </View>
          </View>
        ) : (
          /* All Community Notes Feed Tab */
          <View>
            {activeNotes.length > 0 ? (
              <View className="gap-4">
                {activeNotes.map((note) => {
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
                  const interests = note.interests || note.memberData?.interests || [];

                  const targetUserId = typeof note.userId === 'string' ? note.userId : note.userId?._id || note._id;

                  const targetMember = note.memberData || {
                    id: targetUserId,
                    userId: targetUserId,
                    name: authorName,
                    unitNumber: authorUnit,
                    role: String(rawRole).toLowerCase(),
                    phone: phoneNum,
                  };

                  return (
                    <View key={note._id || note.id} className="gap-3 rounded-2xl bg-muted p-4">
                      {/* Top Header Row */}
                      <View className="flex-row items-center justify-between">
                        <View className="min-w-0 flex-1 flex-row items-center gap-3 pe-2">
                          <View className="h-9 w-9 items-center justify-center rounded-full bg-primary/15">
                            <Text skipTranslate className="text-xs font-bold text-primary-ink">{initial}</Text>
                          </View>
                          <View className="min-w-0 flex-1">
                            <View className="flex-row flex-wrap items-center gap-2">
                              <Text className="text-xs font-bold text-foreground">{authorName}</Text>
                              <StatusBadge label={roleLabel} variant={roleVariant} size="sm" />
                            </View>
                            <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={2}>
                              {authorUnit}{phoneNum ? ` • ${phoneNum}` : ''}
                            </Text>
                          </View>
                        </View>

                        <Text className="text-2xs font-semibold text-muted-foreground">
                          {formatExpirationCountdown(note.expiresAt)}
                        </Text>
                      </View>

                      {/* Interest Tags */}
                      {interests && interests.length > 0 ? (
                        <View className="flex-row flex-wrap gap-1">
                          {interests.map((interest: string, idx: number) => (
                            <View key={idx} className="rounded-md bg-card px-2 py-0.5">
                              <Text className="text-2xs font-semibold text-muted-foreground">{interest}</Text>
                            </View>
                          ))}
                        </View>
                      ) : null}

                      {/* Note Content Bubble */}
                      <View className="rounded-xl bg-card p-3">
                        <View className="flex-row items-start gap-1.5">
                          {note.emoji ? (
                            <View className="mt-0.5">
                              <NoteIcon name={note.emoji} color={colors.primaryInk} />
                            </View>
                          ) : null}
                          <Text className="min-w-0 flex-1 text-xs font-semibold leading-snug text-foreground">
                            {note.text}
                          </Text>
                        </View>
                      </View>

                      {/* Compact Action Buttons Row */}
                      <View className="flex-row flex-wrap items-center justify-end gap-2">
                        <Button
                          variant="default"
                          size="sm"
                          onPress={() => {
                            onInterestedInNote(targetMember as any);
                          }}
                          leftIcon={ThumbsUp}
                          className="px-4"
                          textClassName="text-2xs font-bold text-primary-foreground"
                        >
                          {t('btn_interested', 'Interested')}
                        </Button>

                        {phoneNum ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onPress={() => Linking.openURL(`tel:${phoneNum.replace(/[^\d+]/g, '')}`).catch(() => {})}
                            leftIcon={Phone}
                            className="px-4"
                            textClassName="text-2xs font-semibold text-foreground"
                          >
                            {t('btn_call', 'Call')}
                          </Button>
                        ) : null}

                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View className="items-center justify-center py-8 px-4 gap-2">
                <Sparkles size={28} color={colors.primaryInk} />
                <Text className="text-center text-sm font-bold text-foreground">
                  {t('no_active_notes_title', 'No active community notes')}
                </Text>
                <Text className="max-w-[240px] text-center text-xs font-medium text-muted-foreground">
                  {t('no_active_notes_sub', "Be the first to share what's happening in your community.")}
                </Text>
                <Button
                  variant="outline"
                  size="sm"
                  onPress={() => setCurrentTab('compose')}
                  leftIcon={Sparkles}
                  className="mt-2 px-4"
                  textClassName="font-bold"
                >
                  {t('add_note_btn', 'Add Note')}
                </Button>
              </View>
            )}
          </View>
        )}
      </View>
      </BottomSheet>
      <DirectoryQuickMessageSheet
        visible={quickSheetOpen}
        onClose={() => setQuickSheetOpen(false)}
        member={selectedMember}
      />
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
    </>
  );
};

export default DirectoryNoteComposer;
