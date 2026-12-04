import React, { useState } from 'react';
import { View, Platform } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/forms/TextInput';
import { AttachmentPicker, Attachment } from '@/components/ui/AttachmentPicker';
import { CheckCircle2 } from 'lucide-react-native';
import { Complaint } from '../types';
import { complaintService } from '../services/complaintService';
import { errorText } from '../utils/complaintStatus';

interface CompleteWorkSheetProps {
  visible: boolean;
  complaint: Complaint | null;
  onClose: () => void;
  onComplete: (id: string, data: { notes?: string; attachments?: string[] }) => Promise<any>;
}

export const CompleteWorkSheet: React.FC<CompleteWorkSheetProps> = ({
  visible,
  complaint,
  onClose,
  onComplete,
}) => {
  const [workNotes, setWorkNotes] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!complaint) return null;

  const handleSubmit = async () => {
    const notes = workNotes.trim();
    // The resident decides whether it is fixed based on this, so a note or a photo is required.
    if (!notes && attachments.length === 0) {
      setFormError('Add a short note or a photo of the finished work.');
      return;
    }
    try {
      setIsSubmitting(true);
      setFormError(null);

      // Photos must be uploaded first: a phone file path means nothing to the resident or the server.
      let photoUrls: string[] = [];
      const picked = attachments.filter((a) => a.uri);
      if (picked.length > 0) {
        const formData = new FormData();
        picked.forEach((item, i) => {
          if (Platform.OS === 'web' && item.file) {
            formData.append('attachments', item.file);
          } else {
            formData.append('attachments', {
              uri: item.uri,
              name: item.name || `work_proof_${Date.now()}_${i}.jpg`,
              type: item.type || 'image/jpeg',
            } as any);
          }
        });
        const uploadRes: any = await complaintService.uploadAttachments(formData);
        const uploaded = uploadRes?.data || uploadRes || [];
        photoUrls = Array.isArray(uploaded) ? uploaded : [];
        if (photoUrls.length === 0) throw new Error('The photos could not be uploaded. Please try again.');
      }

      await onComplete(complaint._id, { notes: notes || undefined, attachments: photoUrls });
      setWorkNotes('');
      setAttachments([]);
      onClose();
    } catch (err: any) {
      setFormError(errorText(err, 'Could not mark the work as completed. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={`Mark Work Completed #${complaint.complaintNumber}`}>
      <View className="gap-4 pb-2">
        <Text className="text-xs font-medium text-muted-foreground">
          Tell the resident what you did. They will check it and confirm the ticket is fixed.
        </Text>

        <TextInput
          label="What was done?"
          placeholder="e.g. Replaced the tap washer and tested for leaks"
          value={workNotes}
          onChangeText={(v) => {
            setWorkNotes(v);
            setFormError(null);
          }}
          multiline
          numberOfLines={3}
        />

        <View className="gap-2">
          <Text className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            Photos of the finished work (recommended)
          </Text>
          <AttachmentPicker
            attachments={attachments}
            onAdd={(files) => setAttachments((prev) => [...prev, ...files])}
            onRemove={(index) => setAttachments((prev) => prev.filter((_, i) => i !== index))}
            maxFiles={3}
          />
        </View>

        {formError ? (
          <Text accessibilityRole="alert" className="text-xs font-semibold text-danger">{formError}</Text>
        ) : null}

        <Button variant="success" leftIcon={CheckCircle2} onPress={handleSubmit} disabled={isSubmitting}>
          {isSubmitting ? 'Sending...' : 'Mark as completed'}
        </Button>
      </View>
    </BottomSheet>
  );
};

export default CompleteWorkSheet;
