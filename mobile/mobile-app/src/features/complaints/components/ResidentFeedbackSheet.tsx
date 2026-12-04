import React from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Rating } from '@/components/common/Rating';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Star } from 'lucide-react-native';
import { Complaint } from '../types';

interface ResidentFeedbackSheetProps {
  visible: boolean;
  complaints: Complaint[];
  onClose: () => void;
}

export const ResidentFeedbackSheet: React.FC<ResidentFeedbackSheetProps> = ({
  visible,
  complaints,
  onClose,
}) => {
  const ratedComplaints = complaints.filter(
    (c) => c.feedback?.overallRating || (c.feedback as any)?.rating || c.feedback?.remarks
  );

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Resident Service Feedback">
      <View className="pb-2">
        {ratedComplaints.length === 0 ? (
          <View className="py-6">
            <EmptyState
              icon={Star}
              title="No Feedback Submitted Yet"
              description="Residents will leave star ratings and service reviews upon work completion."
            />
          </View>
        ) : (
          ratedComplaints.map((c) => (
            <View key={c._id} className="mb-3 gap-2.5 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
              <View className="flex-row items-center justify-between gap-2">
                <View className="rounded-md bg-primary/10 px-2 py-1">
                  <Text className="text-2xs font-bold text-primary-ink">{c.complaintNumber}</Text>
                </View>
                <Rating rating={c.feedback?.overallRating || (c.feedback as any)?.rating || 5} size={18} />
              </View>

              <Text className="text-base font-semibold text-foreground">{c.title}</Text>

              <View className="h-px bg-border" />

              <View className="flex-row items-center justify-between gap-2">
                <Text numberOfLines={1} className="min-w-0 flex-1 text-xs font-medium text-muted-foreground">
                  By {c.residentName || 'Resident'}{c.location?.flat ? ` (Flat ${c.location.flat})` : ''}
                </Text>
                <Text className="text-2xs font-medium text-muted-foreground">
                  {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : ''}
                </Text>
              </View>

              {c.feedback?.remarks ? (
                <View className="rounded-xl bg-muted p-3">
                  <Text className="text-xs font-medium italic leading-snug text-foreground">
                    "{c.feedback.remarks}"
                  </Text>
                </View>
              ) : null}
            </View>
          ))
        )}
      </View>
    </BottomSheet>
  );
};

export default ResidentFeedbackSheet;
