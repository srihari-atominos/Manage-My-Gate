import React from 'react';
import FeatureDetailScreen from '@/components/dashboard/FeatureDetailScreen';
import { useTheme } from '@/lib/theme';

// Kid exit approval has no server feature yet, so old links go to the visitor home instead of a placeholder.
export default function KidExitScreen() {
  const { colors } = useTheme();
  return (
    <FeatureDetailScreen
      title="Kid Exit Approval"
      categoryName="Visitor & Gate Security"
      sharedSlice="visitorSlice.js"
      permission="visitor:resident"
      iconName="Baby"
      iconColor={colors.danger}
      noticeBadge="Parental Control Module"
      description="Grant parental gate exit permission and receive instant alerts when children exit the community gate."
    />
  );
}
