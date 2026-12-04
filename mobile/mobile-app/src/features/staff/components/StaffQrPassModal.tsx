import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { LoadingState } from '@/components/ds/LoadingState';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { QRCodeView } from '@/components/ui/QRCodeView';
import { StaffMember, StaffQrData, staffService } from '../services/staffService';
import { ShieldCheck, QrCode, AlertCircle, RefreshCw } from 'lucide-react-native';
import { StaffAvatar } from './StaffAvatar';

export interface StaffQrPassModalProps {
  visible: boolean;
  onClose: () => void;
  staffMember: StaffMember;
}

export const StaffQrPassModal: React.FC<StaffQrPassModalProps> = ({
  visible,
  onClose,
  staffMember,
}) => {
  const [qrData, setQrData] = useState<StaffQrData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchQr = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await staffService.getMyQr();
      setQrData(data);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to load your digital staff pass. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      fetchQr();
    }
  }, [visible]);

  const barcodePayload =
    qrData?.barcodePayload ||
    `MMG:SERVICE:${staffMember.staffCode || staffMember._id}:${staffMember._id}:${(staffMember.name || 'Staff').replace(/\s+/g, '_')}`;

  return (
    <BottomSheet visible={visible} onClose={onClose} snapPoints={['75%']}>
      <ResponsiveContainer size="form" noGutter className="items-center p-4">
        {/* Header Title */}
        <View className="mb-1 flex-row items-center justify-center gap-2">
          <Icon as={QrCode} size={20} className="text-primary" />
          <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">
            Staff Digital Pass
          </Text>
        </View>
        <Text className="mb-4 text-center text-xs font-medium text-muted-foreground">
          Present this official QR code at community security gates for attendance
        </Text>

        {/* Loading / Error / QR State */}
        {loading ? (
          <LoadingState variant="spinner" label="Generating secure attendance token..." />
        ) : error ? (
          <View accessibilityRole="alert" className="items-center px-4 py-8">
            <View className="mb-3 h-14 w-14 items-center justify-center rounded-full bg-danger-soft">
              <Icon as={AlertCircle} size={26} className="text-danger" />
            </View>
            <Text className="mb-1.5 text-center text-base font-semibold text-foreground">
              Failed to Load Pass
            </Text>
            <Text className="mb-4 text-center text-xs font-medium text-muted-foreground">
              {error}
            </Text>
            <Button variant="outline" size="sm" leftIcon={RefreshCw} onPress={fetchQr}>
              Retry
            </Button>
          </View>
        ) : (
          <View className="items-center w-full">
            {/* Visual QR Code Display */}
            {/* QR codes must stay black on white to scan reliably in both themes. */}
            <View className="mb-4 items-center justify-center rounded-3xl border border-border/60 bg-white p-4 shadow-sm">
              <QRCodeView
                value={barcodePayload}
                size={210}
                caption="Scan for Gate Check-In / Check-Out"
              />
            </View>

            {/* Staff Pass Details */}
            <View className="mb-4 w-full rounded-2xl bg-muted p-4">
              <View className="mb-3 flex-row items-center justify-between gap-3">
                <View className="min-w-0 flex-1 flex-row items-center gap-3">
                  <StaffAvatar name={staffMember.name} photoUrl={staffMember.photoUrl} size={44} />
                  <Text className="min-w-0 flex-1 text-base font-semibold text-foreground" numberOfLines={1}>
                    {staffMember.name}
                  </Text>
                </View>
                <StatusBadge
                  label={staffMember.status}
                  variant={staffMember.status === 'Active' ? 'success' : 'neutral'}
                  size="sm"
                  className="shrink-0"
                />
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="min-w-0 flex-1 text-xs font-medium text-muted-foreground" numberOfLines={1}>
                  Department: <Text className="text-xs font-semibold text-foreground">{staffMember.department}</Text>
                </Text>
                {staffMember.staffCode ? (
                  <View className="shrink-0 flex-row items-center gap-1">
                    <Icon as={ShieldCheck} size={14} className="text-primary" />
                    <Text className="text-xs font-bold text-primary-ink">
                      {staffMember.staffCode}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Gate Instructions */}
            <View className="mb-3 w-full rounded-xl border border-info/20 bg-info-soft p-3">
              <Text className="text-center text-xs font-medium leading-snug text-foreground">
                Security guards will record your entry and exit automatically. Multiple daily sessions are supported.
              </Text>
            </View>
          </View>
        )}

        <Button variant="outline" className="mt-2 w-full" onPress={onClose}>
          Done
        </Button>
      </ResponsiveContainer>
    </BottomSheet>
  );
};

export default StaffQrPassModal;
