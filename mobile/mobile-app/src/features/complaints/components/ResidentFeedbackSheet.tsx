import React, { useMemo } from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Text } from '@/components/ui/text';
import { Rating } from '@/components/common/Rating';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Star } from 'lucide-react-native';
import { Complaint } from '../types';
import {
  getFeedbackItems,
  getFeedbackTimestamp,
  hasTicketRating,
  isGeneralFeedbackTicket,
} from '../utils/complaintFeedback';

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
  const feedbackItems = useMemo(() => getFeedbackItems(complaints), [complaints]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Resident Ratings & Feedback">
      <View className="pb-2">
        {feedbackItems.length === 0 ? (
          <View className="py-6">
            <EmptyState
              icon={Star}
              title="No Feedback Submitted Yet"
              description="Service ratings from completed tickets and general resident feedback will appear here."
            />
          </View>
        ) : (
          feedbackItems.map((c) => {
            const rated = hasTicketRating(c);
            const general = isGeneralFeedbackTicket(c);
            const ratingValue = c.feedback?.overallRating || (c.feedback as any)?.rating || 0;
            const message = c.feedback?.remarks || (general ? c.description : '');
            const timestamp = getFeedbackTimestamp(c);

            return (
              <View key={c._id} className="mb-3 gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-row flex-wrap items-center gap-2">
                    <View className="rounded-md bg-primary/10 px-2 py-1">
                      <Text className="text-2xs font-bold text-primary-ink">{c.complaintNumber}</Text>
                    </View>
                    <StatusBadge
                      label={general && !rated ? 'General Feedback' : 'Service Rating'}
                      variant={general && !rated ? 'info' : 'success'}
                      size="sm"
                    />
                  </View>
                  {rated && ratingValue > 0 ? <Rating rating={ratingValue} size={18} /> : null}
                </View>

                <Text className="text-base font-semibold text-foreground text-start">{c.title}</Text>

                <View className="h-px bg-border" />

                <View className="flex-row items-center justify-between gap-2">
                  <Text numberOfLines={1} className="min-w-0 flex-1 text-xs font-medium text-muted-foreground text-start">
                    By {c.residentName || 'Resident'}{c.location?.flat ? ` (Flat ${c.location.flat})` : ''}
                  </Text>
                  <Text className="text-2xs font-medium text-muted-foreground">
                    {timestamp ? new Date(timestamp).toLocaleDateString() : ''}
                  </Text>
                </View>

                {message ? (
                  <View className="rounded-xl bg-muted p-3">
                    <Text className="text-xs font-medium italic leading-snug text-foreground text-start">
                      "{message}"
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </View>
    </BottomSheet>
  );
};

export default ResidentFeedbackSheet;
