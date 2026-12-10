import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Stack, useLocalSearchParams, router } from 'expo-router';
import { KeyRoundIcon, Shield } from 'lucide-react-native';
import * as React from 'react';
import { View, TextInput } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useTranslation } from '@/src/utils/i18n';
import { AuthHeroShell } from '@/components/auth/AuthHeroShell';
import { useTheme } from '@/lib/theme/useTheme';
import { fontFamily, fontSize, radius } from '@/lib/theme/tokens';
import { getPendingInviteToken, clearPendingInviteToken } from '@/src/features/auth/utils/inviteContext';
import { resolveHomeRoute } from '@/src/features/auth/utils/landing';

/** Matches the server's per-identifier resend cooldown. */
export const RESEND_COOLDOWN_SECONDS = 25;

/** Codes after which the current code can no longer be used. */
const CODE_IS_DEAD = new Set(['OTP_EXHAUSTED', 'OTP_EXPIRED']);

const otpSchema = yup.object().shape({
  code: yup
    .string()
    .required('Verification code is required')
    .matches(/^(\d{4}|\d{6})$/, 'Code must be exactly 4 or 6 digits'),
});

interface OtpFormValues {
  code: string;
}

export default function OtpScreen() {
  const { t } = useTranslation();
  const { phone, email, inviteToken } = useLocalSearchParams<{ phone?: string; email?: string; inviteToken?: string }>();
  const { verifyOtp, requestOtp, loading, error, errorDetail, clearStatus } = useAuth();
  const [codeIsDead, setCodeIsDead] = React.useState(false);
  const [resendIn, setResendIn] = React.useState(RESEND_COOLDOWN_SECONDS);
  const [codeFocused, setCodeFocused] = React.useState(false);
  const { colors } = useTheme();

  // Fix URL decoding issue where '+' might have been converted to a space
  const fixedPhone = phone ? phone.replace(/\s/g, '+') : undefined;
  const fixedEmail = email ? email.replace(/\s/g, '+') : undefined;
  const identifier = fixedEmail || fixedPhone || '';
  const isEmail = !!fixedEmail;

  const { control, handleSubmit, reset, formState: { errors } } = useForm<OtpFormValues>({
    resolver: yupResolver(otpSchema),
    defaultValues: { code: '' },
  });

  React.useEffect(() => () => clearStatus(), []);

  // Server-driven state: a used-up/expired code, or a cooldown/lock on requests
  React.useEffect(() => {
    if (!errorDetail?.code) return;
    if (CODE_IS_DEAD.has(errorDetail.code)) setCodeIsDead(true);
    if (typeof errorDetail.retryAfterSeconds === 'number') setResendIn(errorDetail.retryAfterSeconds);
  }, [errorDetail]);

  React.useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setInterval(() => setResendIn((s: number) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [resendIn > 0]);

  const onSubmit = async (data: OtpFormValues) => {
    if (!identifier || codeIsDead) return;
    const tokenToUse = inviteToken || getPendingInviteToken() || undefined;
    const result: any = await verifyOtp(identifier, data.code, isEmail, tokenToUse);

    if (result?.meta?.requestStatus !== 'fulfilled') return;

    const payload = result.payload || {};
    if (payload.selection || payload.requiresInvitationSelection) {
      router.replace('/(auth)/pending-invitations');
      return;
    }

    clearPendingInviteToken();
    router.replace(resolveHomeRoute(payload?.user) as any);
  };

  const handleResend = async () => {
    if (!identifier || resendIn > 0) return;
    const result: any = await requestOtp(identifier, isEmail);
    if (result?.meta?.requestStatus === 'fulfilled') {
      setCodeIsDead(false);
      reset({ code: '' });
      setResendIn(RESEND_COOLDOWN_SECONDS);
    }
  };

  const hasFieldError = Boolean(errors.code) || Boolean(error);

  return (
    <>
      <Stack.Screen options={{ title: t('verify_identity', 'Verify Identity') }} />
      <AuthHeroShell hasHeader>
        <View className="mb-5 flex-row items-start gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
            <KeyRoundIcon size={20} color={colors.primary} />
          </View>
          <View className="min-w-0 flex-1">
            <Text accessibilityRole="header" className="text-2xl font-bold tracking-tight text-foreground">
              {t('enter_verification_code', 'Enter Verification Code')}
            </Text>
            <Text className="mt-1 text-sm font-medium text-muted-foreground">
              {isEmail
                ? t('sent_code_email', 'If an account exists, we sent a verification code to:')
                : t('sent_code_phone', 'If an account exists, we sent a verification code to:')}
              {'\n'}
              <Text className="text-sm font-semibold text-foreground">{identifier}</Text>
            </Text>
          </View>
        </View>

        <View className="gap-4">
          <View>
            <Text className="mb-2 text-xs font-semibold text-foreground">{t('security_code', 'Security Code')}</Text>
            <Controller
              control={control}
              name="code"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  testID="otp-code-input"
                  placeholder="123456"
                  placeholderTextColor={colors.mutedForeground}
                  onFocus={() => setCodeFocused(true)}
                  onBlur={() => {
                    setCodeFocused(false);
                    onBlur();
                  }}
                  onChangeText={onChange}
                  value={value}
                  editable={!codeIsDead}
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  maxLength={isEmail ? 6 : 4}
                  accessibilityLabel={t('security_code', 'Security Code')}
                  className={hasFieldError ? 'bg-danger-soft px-4 text-center' : 'bg-card px-4 text-center'}
                  style={{
                    minHeight: 56,
                    borderRadius: radius.xl,
                    borderWidth: codeFocused ? 1.5 : 1,
                    borderColor: hasFieldError ? colors.danger : codeFocused ? colors.primary : colors.input,
                    color: colors.foreground,
                    fontFamily: fontFamily.bold,
                    fontSize: fontSize.xl,
                    letterSpacing: 6,
                    opacity: codeIsDead ? 0.6 : 1,
                  }}
                  selectionColor={colors.primary}
                  cursorColor={colors.primary}
                />
              )}
            />
            {errors.code && (
              <Text className="ms-1 mt-2 text-2xs font-semibold text-danger">{errors.code.message}</Text>
            )}
          </View>

          {error ? (
            <View
              testID="otp-error"
              accessibilityRole="alert"
              className="flex-row items-center gap-2 rounded-xl border border-danger/20 bg-danger-soft px-3 py-3"
            >
              <Shield size={16} color={colors.danger} />
              <Text className="flex-1 text-xs font-semibold text-danger">{error}</Text>
            </View>
          ) : null}

          {codeIsDead ? (
            <Button testID="otp-request-new" size="lg" onPress={handleResend} disabled={loading || resendIn > 0}>
              {resendIn > 0
                ? `${t('request_new_otp', 'Request New OTP')} (${resendIn}s)`
                : t('request_new_otp', 'Request New OTP')}
            </Button>
          ) : (
            <Button
              testID="otp-verify"
              size="lg"
              onPress={() => void handleSubmit(onSubmit)()}
              disabled={loading}
              loading={loading}
            >
              {t('verify_and_sign_in', 'Verify & Sign In')}
            </Button>
          )}

          {!codeIsDead && (
            <View className="items-center gap-1">
              <Text className="text-xs font-medium text-muted-foreground">
                {t('didnt_receive_otp', "Didn't receive the OTP?")}
              </Text>
              {resendIn > 0 ? (
                <Text testID="otp-resend-countdown" className="text-xs font-medium text-muted-foreground">
                  {`${t('resend_available_in', 'Resend available in')} ${resendIn} ${t('seconds', 'seconds')}`}
                </Text>
              ) : (
                <Button testID="otp-resend" onPress={handleResend} variant="link" size="sm">
                  {t('resend_verification_code', 'Resend verification code')}
                </Button>
              )}
            </View>
          )}
        </View>
      </AuthHeroShell>
    </>
  );
}
