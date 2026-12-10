import React, { useState } from 'react';
import { View, Image, Pressable, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import dayjs from 'dayjs';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Icon } from '@/components/ui/icon';
import {
  FileText,
  Paperclip,
  CheckCircle2,
  X,
} from 'lucide-react-native';
import { IssueReportItem } from '../types/issueReport.types';
import { useAttachmentSource } from '../hooks/useAttachmentSource';
import { REPORT_TYPES, FEATURE_MODULES } from '../constants/issueReport.constants';
import { AppLoader } from '@/components/ui/AppLoader';
import { PressableScale } from '@/lib/theme';

export interface CommunityIssueReportDetailSheetProps {
  visible: boolean;
  report: IssueReportItem | null;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
}

function AttachmentImage({ url, className, resizeMode }: { url: string; className: string; resizeMode: 'cover' | 'contain' }) {
  const source = useAttachmentSource(url);
  if (!source) {
    return (
      <View className={`${className} items-center justify-center`}>
        <AppLoader variant="inline" />
      </View>
    );
  }
  return <Image accessible accessibilityLabel="Issue screenshot" source={source} className={className} resizeMode={resizeMode} />;
}

export function CommunityIssueReportDetailSheet({
  visible,
  report,
  loading = false,
  error = null,
  onClose,
}: CommunityIssueReportDetailSheetProps) {
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  if (!visible) return null;

  const reportNumber = report?.reportNumber || 'NAH-000000';
  const title = report?.title || 'Untitled Issue Report';
  const description = report?.description || 'No description provided.';
  const reporterName = report?.reporter?.name || report?.reporter?.email || 'Resident';
  const reporterEmail = report?.reporter?.email || '';
  const reporterPhone = report?.reporter?.phone || '';
  const featureLabel = report?.feature
    ? FEATURE_MODULES[report.feature] || report.feature
    : 'General';
  const formattedDate = report?.createdAt
    ? dayjs(report.createdAt).format('MMMM DD, YYYY • hh:mm A')
    : '—';

  const typeConfig = report?.reportType && REPORT_TYPES[report.reportType]
    ? REPORT_TYPES[report.reportType]
    : { label: report?.reportType || 'Other', color: 'neutral' as const };

  const hasAttachments = Array.isArray(report?.attachments) && report.attachments.length > 0;

  return (
    <>
      <BottomSheet visible={visible} onClose={onClose} title={`Report ${reportNumber}`}>
        <View className="flex-1 bg-background pb-6">
          {error ? (
            <View className="p-4">
              <ErrorBanner message={error} />
            </View>
          ) : loading && !report ? (
            <View className="py-12 items-center justify-center">
              <AppLoader variant="block" />
              <Text className="mt-3 text-xs font-medium text-muted-foreground">
                Loading issue report details...
              </Text>
            </View>
          ) : report ? (
            <View className="flex-1 px-4 pt-2">
              {/* HEADER BADGES */}
              <View className="mb-3 flex-row flex-wrap items-center gap-2">
                <StatusBadge variant={typeConfig.color} label={typeConfig.label} size="md" />
                <StatusBadge variant="neutral" label="Source: Contact Support" size="md" />
              </View>

              {/* TITLE */}
              <Text accessibilityRole="header" className="mb-4 text-xl font-bold tracking-tight text-foreground">{title}</Text>

              {/* REPORT DETAILS SECTION */}
              <DetailSection title="Report Metadata" iconName="Layers">
                <DetailRow label="Report Number" value={reportNumber} copyable />
                <DetailRow label="Feature Module" value={featureLabel} />
                <DetailRow label="Submitted Date" value={formattedDate} />
              </DetailSection>

              {/* DESCRIPTION SECTION */}
              <View className="mb-4 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
                <View className="mb-2 flex-row items-center gap-2">
                  <Icon as={FileText} size={16} className="text-primary" />
                  <Text className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                    Description
                  </Text>
                </View>
                <Text className="text-sm font-medium leading-relaxed text-foreground">{description}</Text>
              </View>

              {/* REPORTER INFORMATION */}
              <DetailSection title="Resident Information" iconName="User">
                <DetailRow label="Name / Identifier" value={reporterName} />
                {reporterEmail ? <DetailRow label="Email Address" value={reporterEmail} copyable /> : null}
                {reporterPhone ? <DetailRow label="Phone Number" value={reporterPhone} copyable /> : null}
              </DetailSection>

              {/* TECHNICAL CONTEXT (If present) */}
              {report.technicalContext ? (
                <DetailSection title="Technical Context" iconName="Smartphone">
                  <DetailRow label="Platform" value={report.technicalContext.platform?.toUpperCase() || 'N/A'} />
                  <DetailRow label="App Version" value={report.technicalContext.appVersion || 'N/A'} />
                  <DetailRow label="Device Model" value={report.technicalContext.deviceModel || 'N/A'} />
                  <DetailRow label="OS Version" value={report.technicalContext.osVersion || 'N/A'} />
                </DetailSection>
              ) : null}

              {/* ATTACHMENTS VIEW */}
              {hasAttachments ? (
                <View className="mb-4 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
                  <View className="mb-3 flex-row items-center gap-2">
                    <Icon as={Paperclip} size={16} className="text-primary" />
                    <Text className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                      Attachments & Screenshots
                    </Text>
                  </View>

                  <View className="flex-row flex-wrap gap-3">
                    {report.attachments!.map((attachment, idx) => (
                      <PressableScale
                        key={attachment.url || idx}
                        onPress={() => setPreviewImage(attachment.url)}
                        accessibilityRole="imagebutton"
                        accessibilityLabel={`View attachment ${idx + 1}`}
                        className="relative h-24 w-24 items-center justify-center overflow-hidden rounded-2xl bg-muted"
                      >
                        <AttachmentImage url={attachment.url} className="w-full h-full" resizeMode="cover" />
                      </PressableScale>
                    ))}
                  </View>
                </View>
              ) : null}

              {/* READ-ONLY DISCLAIMER */}
              <View className="mb-6 flex-row items-center justify-center gap-2 rounded-2xl bg-muted p-3">
                <Icon as={CheckCircle2} size={14} className="shrink-0 text-muted-foreground" />
                <Text className="shrink text-center text-xs font-medium text-muted-foreground">
                  Read-Only Inspection Mode. Issue reports cannot be altered.
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      </BottomSheet>

      {/* FULL SCREEN IMAGE PREVIEW MODAL */}
      {previewImage ? (
        <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={true} transparent animationType="fade" onRequestClose={() => setPreviewImage(null)}>
          <View className="flex-1 bg-black/90 items-center justify-center relative p-4">
            <Pressable
              onPress={() => setPreviewImage(null)}
              accessibilityRole="button"
              accessibilityLabel="Close preview"
              style={{ top: Math.max(insets.top, 16) + 8 }}
              className="absolute right-4 z-10 h-touch w-touch items-center justify-center rounded-full bg-white/20 active:opacity-70"
            >
              <Icon as={X} size={24} className="text-white" />
            </Pressable>

            <AttachmentImage url={previewImage} className="w-full h-4/5 rounded-2xl" resizeMode="contain" />
          </View>
        </Modal>
      ) : null}
    </>
  );
}

export default CommunityIssueReportDetailSheet;
