import * as React from 'react';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform, TouchableOpacity, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { AppleIcon } from '@/components/auth/SocialAuthButton';
import { useAppleAuthSession } from '../hooks/useAppleAuthSession';
import { AppLoader } from '@/components/ui/AppLoader';
import { useTheme } from '@/lib/theme/useTheme';
import { radius } from '@/lib/theme/tokens';

export interface AppleSignInButtonProps {
  inviteToken?: string;
  onSuccess?: (data: any) => void;
  onError?: (error: string) => void;
  disabled?: boolean;
  variant?: 'full' | 'compact' | 'glass' | 'navy';
  className?: string;
  style?: any;
}

export function AppleSignInButton(props: AppleSignInButtonProps = {}) {
  const { disabled = false, variant = 'glass', className = '', style, ...authOptions } = props;
  const { handleAppleSignIn, loading, isAvailable } = useAppleAuthSession(authOptions);
  const { colors } = useTheme();
  const isNavy = variant === 'navy';
  // Matches the Google button so the two social options read as a pair.
  const buttonHeight = 52;
  const isDisabled = disabled || loading;

  // Keep the entry point visible on every platform. Only supported iOS
  // devices render Apple's native control; other devices receive a notice.
  if (Platform.OS !== 'ios' || !isAvailable) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Sign in with Apple"
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        onPress={() => void handleAppleSignIn()}
        style={[
          isNavy
            ? {
                height: 52,
                backgroundColor: 'rgba(0, 0, 0, 0.45)',
                borderColor: 'rgba(255, 255, 255, 0.22)',
                borderWidth: 1.2,
                borderRadius: 28,
              }
            : {
                height: 52,
                backgroundColor: colors.card,
                borderColor: colors.input,
                borderWidth: 1,
                borderRadius: radius.xl,
              },
          style,
        ]}
        className={`flex-1 flex-row items-center justify-center gap-2 px-3 ${isDisabled ? 'opacity-60' : ''} ${className}`}
      >
        <AppleIcon size={20} color={isNavy ? '#FFFFFF' : colors.foreground} />
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit={!isNavy}
          minimumFontScale={0.8}
          style={{
            color: isNavy ? '#FFFFFF' : colors.foreground,
            fontSize: 15.5,
            fontWeight: '600',
            flexShrink: 1,
            lineHeight: 20,
            includeFontPadding: false,
            textAlignVertical: 'center',
          }}
          className="text-sm font-semibold text-center"
        >
          {variant === 'full' ? 'Sign in with Apple' : 'Apple'}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <View
      pointerEvents={isDisabled ? 'none' : 'auto'}
      style={[
        {
          height: buttonHeight,
          borderRadius: isNavy ? 28 : radius.xl,
          // Same hairline as the Google button; Apple's own black outline style is not used.
          borderColor: isNavy ? 'rgba(255, 255, 255, 0.22)' : colors.input,
          borderWidth: isNavy ? 1.2 : 1,
          backgroundColor: isNavy ? 'rgba(0, 0, 0, 0.45)' : colors.card,
        },
        style,
      ]}
      className={`w-full flex-1 overflow-hidden ${isDisabled ? 'opacity-60' : ''} ${className}`}
    >
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
        buttonStyle={isNavy ? AppleAuthentication.AppleAuthenticationButtonStyle.BLACK : AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
        cornerRadius={isNavy ? 28 : radius.xl}
        style={{ width: '100%', height: buttonHeight, opacity: loading ? 0.6 : 1 }}
        onPress={() => {
          if (!isDisabled) void handleAppleSignIn();
        }}
      />
      {loading ? (
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          <AppLoader variant="inline" />
        </View>
      ) : null}
    </View>
  );
}

export default AppleSignInButton;
