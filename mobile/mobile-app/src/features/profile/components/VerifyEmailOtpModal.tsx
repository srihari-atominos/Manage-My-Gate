import { Icon } from '@/components/ui/icon';
import React, { useState, useEffect } from 'react';
import { View, Modal, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { OtpInputField } from '@/components/auth/OtpInputField';
import { SheetGrabHandle } from '@/components/ui/SheetGrabHandle';
import { useTranslation } from '@/src/utils/i18n';
import { Mail, Check, RotateCw } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';

interface VerifyEmailOtpModalProps {
  visible: boolean;
  email: string;
  onClose: () => void;
  onVerify: (otp: string) => void;
  onResend: () => void;
  loading?: boolean;
  resending?: boolean;
  errorMessage?: string | null;
  devCode?: string | null;
}

export const VerifyEmailOtpModal: React.FC<VerifyEmailOtpModalProps> = ({
  visible,
  email,
  onClose,
  onVerify,
  onResend,
  loading = false,
  resending = false,
  errorMessage = null,
  devCode = null,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(60);

  useEffect(() => {
    if (visible) {
      setOtp('');
      setCountdown(60);
      if (devCode) {
        setOtp(devCode);
      }
    }
  }, [visible, devCode]);

  useEffect(() => {
    let timer: any;
    if (visible && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [visible, countdown]);

  const handleResend = () => {
    if (countdown === 0 && !resending) {
      setCountdown(60);
      onResend();
    }
  };

  const handleVerify = () => {
    if (otp.length === 6 && !loading) {
      onVerify(otp);
    }
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      transparent={true}
      statusBarTranslucent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingContainer
        style={{ flex: 1 }}
      >
        <View className="flex-1 justify-end" style={{ backgroundColor: colors.overlay }}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Close'} className="flex-1" onPress={onClose} />
          <View className="w-full max-w-[640px] self-center overflow-hidden rounded-t-3xl bg-popover px-5 pt-2 shadow-2xl" style={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}>
            <SheetGrabHandle onClose={onClose} />

            {/* Header Icon & Title */}
            <View className="items-center mt-2 mb-4">
              <View className="mb-3 size-14 items-center justify-center rounded-2xl bg-primary/10">
                <Icon as={Mail} size={26} className="text-primary" />
              </View>
              <Text className="text-center text-lg font-bold tracking-tight text-foreground" accessibilityRole="header">
                {t('verify_new_email', 'Verify New Email')}
              </Text>
              <Text className="text-xs text-muted-foreground text-center mt-1 px-4">
                {t('otp_sent_description', 'We sent a 6-digit verification code to:')}
              </Text>
              <View className="mt-2 rounded-full bg-muted px-3 py-1">
                <Text className="text-xs font-semibold text-foreground">
                  {email}
                </Text>
              </View>
            </View>

            {/* Developer Test Helper */}
            {devCode ? (
              <View className="mb-3 items-center rounded-xl border border-warning/20 bg-warning-soft px-3 py-2">
                <Text className="text-xs font-semibold text-warning">
                  Dev Code: {devCode}
                </Text>
              </View>
            ) : null}

            {/* OTP Input Boxes */}
            <View className="my-2 items-center">
              <OtpInputField
                length={6}
                value={otp}
                onValueChange={setOtp}
                error={!!errorMessage}
              />
            </View>

            {/* Error Message */}
            {errorMessage ? (
              <View accessibilityRole="alert" className="mt-2 items-center rounded-xl border border-danger/20 bg-danger-soft px-3 py-2">
                <Text className="text-center text-xs font-medium text-danger">
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Resend Section */}
            <View className="flex-row items-center justify-center gap-2 mt-4 mb-3">
              <Text className="text-xs text-muted-foreground">
                {t('did_not_receive_code', "Didn't receive code?")}
              </Text>
              {countdown > 0 ? (
                <Text className="text-xs font-bold text-primary-ink">
                  {t('resend_in', 'Resend in')} {countdown}s
                </Text>
              ) : (
                <Pressable
                  onPress={handleResend}
                  disabled={resending}
                  hitSlop={14}
                  accessibilityRole="button"
                  className="flex-row items-center gap-1 active:opacity-70"
                >
                  <Icon as={RotateCw} size={12} className="text-primary" />
                  <Text className="text-xs font-bold text-primary-ink">
                    {resending ? t('sending', 'Sending...') : t('resend_code', 'Resend Code')}
                  </Text>
                </Pressable>
              )}
            </View>

            {/* Actions */}
            <View className="gap-3 mt-2">
              <Button
                variant="default"
                size="default"
                loading={loading}
                disabled={otp.length !== 6 || loading}
                leftIcon={Check}
                onPress={handleVerify}
                textClassName="font-bold text-sm"
              >
                {t('verify_and_save_profile', 'Verify & Save Profile')}
              </Button>

              <Button
                variant="outline"
                size="default"
                disabled={loading}
                onPress={onClose}
                textClassName="font-semibold text-sm"
              >
                {t('cancel', 'Cancel')}
              </Button>
            </View>
          </View>
        </View>
      </KeyboardAvoidingContainer>
    </Modal>
  );
};

export default VerifyEmailOtpModal;
