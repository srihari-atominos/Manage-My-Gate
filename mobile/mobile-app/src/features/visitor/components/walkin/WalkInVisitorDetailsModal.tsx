import { useTranslation } from '@/src/utils/i18n';
import { localeFor } from '@/src/utils/i18n/locale';
import React, { useState } from 'react';
import { getImageUrl } from '@/src/utils/imageUrl';
import { View, ScrollView, Image } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { ActionBar } from '@/components/ui/ActionBar';
import { WalkInApprovalItem } from '../../mocks/visitorMocks';
import { Check, X, ShieldAlert, Camera } from 'lucide-react-native';
import { governmentIdName } from '../../utils/governmentId';
import { PASS_TYPE_LABELS, travelLabel, walkInRows } from '../../utils/walkInTypes';

export interface WalkInVisitorDetailsModalProps {
  visible: boolean;
  item: WalkInApprovalItem | null;
  onClose: () => void;
  onApprove: (id: string) => void;
  onReject: (id: string, reason?: string) => void;
}

export const WalkInVisitorDetailsModal: React.FC<WalkInVisitorDetailsModalProps> = ({
  visible,
  item,
  onClose,
  onApprove,
  onReject,
}) => {
  const { translateText, language } = useTranslation();
  const [rejectConfirmOpen, setRejectConfirmOpen] = useState(false);

  if (!item) return null;

  const handleConfirmReject = () => {
    onReject(item.id);
    setRejectConfirmOpen(false);
    onClose();
  };

  const handleConfirmApprove = () => {
    onApprove(item.id);
    onClose();
  };

  return (
    <>
      <BottomSheet visible={visible} onClose={onClose} title="Walk-In Entry Verification">
        <ScrollView className="max-h-[520px] p-2">
          <View className="gap-4 pb-6">
            {/* Canonical Header Alert Banner */}
            <View className="bg-warning-soft border border-warning/20 p-4 rounded-xl gap-2">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2 flex-1 me-2">
                  <Icon as={ShieldAlert} size={18} className="text-warning shrink-0" />
                  <Text className="font-bold text-foreground text-sm flex-1" numberOfLines={1}>
                    Visitor Waiting at Gate
                  </Text>
                </View>
                <StatusBadge
                  label={`${item.waitingDurationMinutes}m waiting`}
                  variant="warning"
                  dot
                  size="sm"
                />
              </View>
              <Text className="text-xs font-medium text-muted-foreground">
                Guard at {item.gateName} initiated entry verification for your villa.
              </Text>
            </View>

            {/* Live Captured Gate Photo */}
            {item.photoUrl ? (
              <View className="bg-card border border-border rounded-2xl p-4 gap-3 shadow-xs">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <Icon as={Camera} size={15} className="text-primary" />
                    <Text className="text-xs font-semibold text-foreground">
                      Live Gate Photo
                    </Text>
                  </View>
                  <StatusBadge label="Gate Capture" variant="success" size="sm" dot />
                </View>

                <View className="w-full h-52 rounded-xl overflow-hidden bg-muted items-center justify-center">
                  <Image
                    accessible accessibilityLabel="Visitor photo"
                    source={{ uri: getImageUrl(item.photoUrl) }}
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                </View>
              </View>
            ) : null}

            {/* Canonical Visitor Details Section */}
            <DetailSection title="Visitor Information" iconName="User">
              <DetailRow label="Visitor Full Name" value={item.visitorName} iconName="User" />
              {item.phone ? <DetailRow label="Phone Number" value={item.phone} iconName="Phone" copyable /> : null}
              <DetailRow
                label="Pass Category"
                value={<StatusBadge label={item.walkIn ? PASS_TYPE_LABELS[item.passType] : item.passType} variant="info" size="sm" />}
                iconName="Tag"
              />
              {item.purpose ? (
                <DetailRow label="Purpose of Visit" value={translateText(item.purpose)} iconName="FileText" />
              ) : null}
              {walkInRows(item.walkIn, localeFor(language)).map((row) => (
                <DetailRow key={row.label} label={row.label} value={translateText(row.value)} iconName={row.iconName} />
              ))}
              {item.idProofMasked ? (
                <DetailRow
                  label={governmentIdName(item.idProofType)}
                  value={item.idProofMasked}
                  iconName="ShieldCheck"
                />
              ) : null}
              {item.vehicleType ? (
                <DetailRow label="Travel by" value={translateText(travelLabel(item.vehicleType))} iconName="Car" />
              ) : null}
              {item.vehicleNo ? (
                <DetailRow label="Vehicle Plate No" value={item.vehicleNo} iconName="Car" copyable />
              ) : null}
              {item.notes ? (
                <DetailRow label="Guard Notes" value={item.notes} iconName="ShieldAlert" />
              ) : null}
              <DetailRow label="Gate Location" value={item.gateName} iconName="Shield" isLast />
            </DetailSection>

            {/* Canonical Bottom Action Bar */}
            <ActionBar className="border-t border-border px-0 pt-3 bg-transparent">
              <Button
                variant="destructive"
                onPress={() => setRejectConfirmOpen(true)}
                className="flex-1 px-3"
                accessibilityRole="button"
                accessibilityLabel={`Reject Entry for ${item.visitorName}`}
              >
                <Icon as={X} size={18} className="text-destructive-foreground" />
                <Text className="font-bold text-destructive-foreground">Reject Entry</Text>
              </Button>

              <Button
                variant="success"
                onPress={handleConfirmApprove}
                className="flex-1 px-3"
                accessibilityRole="button"
                accessibilityLabel={`Approve Entry for ${item.visitorName}`}
              >
                <Icon as={Check} size={18} className="text-success-foreground" />
                <Text className="font-bold text-success-foreground">Approve Entry</Text>
              </Button>
            </ActionBar>
          </View>
        </ScrollView>
      </BottomSheet>

      {/* Confirmation Modal for Rejection */}
      <ConfirmationModal
        visible={rejectConfirmOpen}
        title="Reject Walk-In Visitor Entry?"
        message={`Are you sure you want to deny gate entry for ${item.visitorName}? The security guard will be notified immediately.`}
        variant="danger"
        confirmLabel="Reject Entry"
        onConfirm={handleConfirmReject}
        onCancel={() => setRejectConfirmOpen(false)}
      />
    </>
  );
};

export default WalkInVisitorDetailsModal;
