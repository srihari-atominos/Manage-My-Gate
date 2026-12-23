import { Text } from '@/components/ui/text';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { vars } from 'nativewind';
import { ArrowLeft } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import {
  Mail,
  Lock,
  Smartphone,
  User,
  Eye,
  EyeOff,
  Check,
  Shield,
  Sparkles,
  X,
} from 'lucide-react-native';
import * as React from 'react';
import {
  View,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  TextInput as RNTextInput,
  Platform,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Image,
  Keyboard,
  LayoutAnimation,
  AccessibilityInfo,
  Text as RNText,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useTabletLayout } from '@/src/hooks/useTabletLayout';
import { useGoogleAuthSession } from '@/src/features/auth/hooks/useGoogleAuthSession';
import { useAppleAuthSession } from '@/src/features/auth/hooks/useAppleAuthSession';
import {
  NahomEmblem,
  NahomWordmark,
  NahomHouseH,
  NahomThemedTitle,
} from '@/components/auth/NahomBrandLogo';
import { AppleIcon, GoogleIcon } from '@/components/auth/SocialAuthButton';
import { PressableScale } from '@/lib/theme/motion';
import { TextInput } from '@/components/forms/TextInput';
import { PasswordInput } from '@/components/forms/PasswordInput';
import { OtpInputField } from '@/components/auth/OtpInputField';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { Checkbox } from '@/components/forms/Checkbox';
import { parseBackendError } from '@/src/utils/validation';
import Svg, { Defs, LinearGradient, Stop, Rect, Path } from 'react-native-svg';
import { storage } from '@/src/utils/storage';
import { setPendingInviteToken, getPendingInviteToken, clearPendingInviteToken } from '@/src/features/auth/utils/inviteContext';
import { hasActiveCommunity, resolveHomeRoute } from '@/src/features/auth/utils/landing';
import { useDispatch, useSelector } from 'react-redux';
import { clearPendingRoute } from '@/src/features/notification/store/notificationSlice';
import { useTranslation } from '@/src/utils/i18n';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { useKeyboard } from '@/components/layout/useKeyboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { isConnectivityErrorMessage } from '@/src/services/networkStatus';
import { useNetworkStatus } from '@/src/features/network/NetworkRecoveryProvider';
import { useTheme } from '@/lib/theme/useTheme';
import { useResponsive } from '@/lib/theme/responsive';
import { brand, fontFamily, radius, sizes } from '@/lib/theme/tokens';

// 1. Basic Auth Validation Schema
const emailAuthSchema = yup.object().shape({
  login: yup.string().required('Email is required').email('Must be a valid email'),
});

// 2. Phone OTP Validation Schema
const phoneSchema = yup.object().shape({
  phone: yup
    .string()
    .required('Phone number is required')
    .test('valid-phone', 'Please enter a valid mobile number with country code', (value) => {
      if (!value) return false;
      return /^\+[1-9]\d{10,14}$/.test(value.trim());
    }),
});

interface EmailFormValues {
  login: string;
}

interface PhoneFormValues {
  phone: string;
}

// The sign-in screen always sits on the navy photo hero, so its text and fields use the dark tokens
// (the same values as `.dark:root` in global.css). Scoped to this subtree; the app theme is unchanged.
const AUTH_DARK_VARS = vars({
  '--background': '222 47% 11%',
  '--foreground': '210 40% 96%',
  '--card': '220 38% 15%',
  '--card-foreground': '210 40% 96%',
  '--primary': '28 100% 60%',
  '--primary-foreground': '219 54% 14%',
  '--primary-ink': '28 100% 68%',
  '--secondary': '221 36% 20%',
  '--secondary-foreground': '214 32% 91%',
  '--muted': '221 36% 20%',
  '--muted-foreground': '216 18% 68%',
  '--border': '221 32% 24%',
  '--input': '221 28% 30%',
  '--ring': '28 100% 60%',
  '--navy-foreground': '0 0% 100%',
});

const AUTH_PLACEHOLDER = '#8A95A8';

/** One style for every sign-in option, so mobile, email, Google and Apple read as a single set. */
const AUTH_PILL_STYLE = {
  width: '100%' as const,
  height: 56,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  gap: 12,
  paddingHorizontal: 20,
  borderRadius: 28,
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.22)',
  backgroundColor: 'rgba(255, 255, 255, 0.08)',
} as const;

/** Full-width pill button with spring press feedback. Used for every sign-in option. */
const AuthPillButton = ({
  label,
  icon,
  onPress,
  disabled = false,
  loading = false,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) => (
  <PressableScale
    scaleTo={0.96}
    onPress={onPress}
    disabled={disabled || loading}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled: disabled || loading, busy: loading }}
    style={[AUTH_PILL_STYLE, { opacity: disabled && !loading ? 0.6 : 1 }]}
  >
    {loading ? <ActivityIndicator color="#FFFFFF" size="small" /> : icon}
    <RNText numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>
      {label}
    </RNText>
  </PressableScale>
);

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { formMaxWidth: tabletFormMaxWidth } = useTabletLayout();
  const isCompact = windowHeight < 780;
  const isVeryCompact = windowHeight < 680;
  const { t } = useTranslation();
  const dispatch = useDispatch();
  
  const { user, requestOtp, verifyOtp, error, isAuthenticated, otpSent, clearStatus, acceptInvitation, invitationSelection } = useAuth();
  const network = useNetworkStatus();
  const deviceOffline = !network.isOnline;
  // Connectivity feedback is already presented once by the global, non-destructive status banner.
  // Keep this card for account and validation errors only.
  const showAuthError = Boolean(error) && !isConnectivityErrorMessage(error);
  const { handleGoogleSignIn, loading: googleLoading } = useGoogleAuthSession();
  const { handleAppleSignIn, loading: appleLoading } = useAppleAuthSession();
  const params = useLocalSearchParams<{
    intent?: string;
    email?: string;
    inviteToken?: string;
    token?: string;
    switchType?: 'community' | 'villa' | 'role';
    targetName?: string;
    targetCommunity?: string;
    targetRole?: string;
  }>();
  // An invitation link brought the person here: remember exactly which invitation
  // they are answering, so it can be accepted after OTP/SSO verification
  React.useEffect(() => {
    setPendingInviteToken(params.inviteToken || params.token);
  }, [params.inviteToken, params.token]);
  const hasPendingInvite = !!(params.inviteToken || params.token || getPendingInviteToken());

  const [authMode, setAuthMode] = React.useState<'basic' | 'phone'>('basic');
  // Welcome screen first, with the sign-in method chosen from it. Invitations and context switches
  // go straight to the form, where their banners are shown.
  const [entryStage, setEntryStage] = React.useState<'welcome' | 'form'>(() =>
    params.switchType || hasPendingInvite ? 'form' : 'welcome'
  );
  const chooseMethod = (mode: 'basic' | 'phone') => {
    Keyboard.dismiss();
    setAuthMode(mode);
    setEntryStage('form');
  };
  const [keepSignedIn, setKeepSignedIn] = React.useState(true);
  const handleKeepSignedInChange = React.useCallback((checked: boolean) => {
    setKeepSignedIn(checked);
    storage.setItem('keep_signed_in', checked ? 'true' : 'false').catch(() => {});
  }, []);
  const [submitted, setSubmitted] = React.useState<{value: string, isEmail: boolean} | null>(null);
  const [submittedPhone, setSubmittedPhone] = React.useState('');
  const [phoneOtpCode, setPhoneOtpCode] = React.useState('');
  const [emailOtpCode, setEmailOtpCode] = React.useState('');
  const [resendCooldown, setResendCooldown] = React.useState(0);
  const [showPassword, setShowPassword] = React.useState(false);
  // The verification code is hidden by default, like a password, so it cannot be read
  // over the shoulder or caught by a screen recording. The eye reveals it on demand.
  const [showOtpCode, setShowOtpCode] = React.useState(false);
  const [isSubmittingBasic, setIsSubmittingBasic] = React.useState(false);
  const [isSubmittingPhone, setIsSubmittingPhone] = React.useState(false);
  const hasNavigatedRef = React.useRef(false);
  const [switchDismissed, setSwitchDismissed] = React.useState(false);
  const passwordInputRef = React.useRef<RNTextInput>(null);

  // Resend cooldown timer
  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  React.useEffect(() => {
    const loadSavedPreferences = async () => {
      try {
        const savedKeep = await storage.getItem('keep_signed_in');
        if (savedKeep !== null) {
          setKeepSignedIn(savedKeep === 'true');
        }
      } catch (e) {
        console.warn('Failed to load saved login preferences', e);
      }
    };
    loadSavedPreferences();
  }, []);

  // Accessibility: Reduced Motion Support
  const [reduceMotion, setReduceMotion] = React.useState(false);
  React.useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub?.remove?.();
  }, []);

  // Keyboard state & scroll ref
  const { keyboardShown } = useKeyboard();
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Once a code is sent, bring the number field and the code boxes into view together.
  React.useEffect(() => {
    if (!otpSent) return;
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 350);
    return () => clearTimeout(timer);
  }, [otpSent]);

  // Every fresh code starts hidden again: leaving the previous one revealed would defeat the
  // point after the person taps Change, or moves between the email and phone tabs.
  React.useEffect(() => {
    setShowOtpCode(false);
  }, [otpSent, authMode]);



  // 1. Background Cinematic Parallax Drivers (Subtle slow breathing drift)
  const bgTranslateX = React.useRef(new Animated.Value(0)).current;
  const bgScale = React.useRef(new Animated.Value(1.04)).current;

  // 2. Nahom Logo Luxury Entrance Drivers (Initial: opacity 0, scale 0.95, translateY 8)
  const logoOpacity = React.useRef(new Animated.Value(0)).current;
  const logoScale = React.useRef(new Animated.Value(0.95)).current;
  const logoTranslateY = React.useRef(new Animated.Value(8)).current;

  // 3. NAHOM Wordmark Entrance Drivers
  const wordmarkOpacity = React.useRef(new Animated.Value(0)).current;
  const wordmarkTranslateY = React.useRef(new Animated.Value(6)).current;

  // 4. Emblem Weightless Float Driver (0 -> -4px -> 0, calm 3800ms cycle)
  const emblemFloat = React.useRef(new Animated.Value(0)).current;

  // 5. Logo Light Sweep Active State (revealed after entrance)
  const [enableLogoSweep, setEnableLogoSweep] = React.useState(false);

  // 6. Login Card Floating Entrance Drivers (Initial: opacity 0, scale 0.97, translateY 20)
  const cardOpacity = React.useRef(new Animated.Value(0)).current;
  const cardScale = React.useRef(new Animated.Value(0.97)).current;
  const cardTranslateY = React.useRef(new Animated.Value(20)).current;

  // 7. Sign In Button Reflection Sweep Drivers (4.8s cycle)
  const buttonSweepX = React.useRef(new Animated.Value(-120)).current;
  const buttonSweepOpacity = React.useRef(new Animated.Value(0)).current;

  // 8. Tactile Micro-Interaction Drivers
  const buttonPressScale = React.useRef(new Animated.Value(1)).current;
  const arrowShiftX = React.useRef(new Animated.Value(0)).current;
  // Submit button glow: a slow ambient pulse plus a burst on every tap.
  const buttonGlowPulse = React.useRef(new Animated.Value(0)).current;
  const buttonTapBurst = React.useRef(new Animated.Value(0)).current;

  // 9. Input Focus Micro-Interaction Drivers
  const [isLoginFocused, setIsLoginFocused] = React.useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = React.useState(false);
  const [isPhoneFocused, setIsPhoneFocused] = React.useState(false);
  const loginIconScale = React.useRef(new Animated.Value(1)).current;
  const passwordIconScale = React.useRef(new Animated.Value(1)).current;

  // Coordinated Luxury Entrance & Ambient Sequence
  React.useEffect(() => {
    if (reduceMotion) {
      // Immediate calm static state for accessibility
      logoOpacity.setValue(1);
      logoScale.setValue(1);
      logoTranslateY.setValue(0);
      wordmarkOpacity.setValue(1);
      wordmarkTranslateY.setValue(0);
      cardOpacity.setValue(1);
      cardScale.setValue(1);
      cardTranslateY.setValue(0);
      return;
    }

    let isMounted = true;
    let bgDriftLoop: Animated.CompositeAnimation | null = null;
    let emblemFloatLoop: Animated.CompositeAnimation | null = null;
    let buttonSweepLoop: Animated.CompositeAnimation | null = null;

    // Background slow cinematic breathing drift (16s cycle)
    bgDriftLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bgTranslateX, {
          toValue: 5,
          duration: 8000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bgTranslateX, {
          toValue: -5,
          duration: 8000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    bgDriftLoop.start();

    // Coordinated Staged Entrance Sequence:
    // 0.1s - 1.1s: Nahom logo gently revealed (900-1200ms duration, cubic ease-out)
    // 0.35s - 0.95s: Wordmark unfurls gracefully
    // 0.55s - 1.25s: Login card floats into position (650ms duration, cubic ease-out)
    Animated.parallel([
      // Logo Entrance
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 1050,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(logoScale, {
        toValue: 1,
        duration: 1050,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(logoTranslateY, {
        toValue: 0,
        duration: 1050,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),

      // Stage 2: Wordmark Reveal
      Animated.sequence([
        Animated.delay(250),
        Animated.parallel([
          Animated.timing(wordmarkOpacity, {
            toValue: 1,
            duration: 450,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(wordmarkTranslateY, {
            toValue: 0,
            duration: 450,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),

      // Login Card Floating Entrance
      Animated.sequence([
        Animated.delay(550),
        Animated.parallel([
          Animated.timing(cardOpacity, {
            toValue: 1,
            duration: 680,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(cardScale, {
            toValue: 1,
            duration: 680,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(cardTranslateY, {
            toValue: 0,
            duration: 680,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start(() => {
      if (!isMounted) return;

      // 1.5s+: Ambient subtle animations begin
      setEnableLogoSweep(true);

      // Section 3: Orange orb / emblem subtle floating effect (3800ms cycle, 0 -> -4px -> 0, weightless)
      emblemFloatLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(emblemFloat, {
            toValue: -4,
            duration: 1900,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(emblemFloat, {
            toValue: 0,
            duration: 1900,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );
      emblemFloatLoop.start();

      // Section 9: Sign In button subtle light sweep (repeats every ~4.8 seconds)
      buttonSweepLoop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(buttonSweepX, {
              toValue: 360,
              duration: 950,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.sequence([
              Animated.timing(buttonSweepOpacity, {
                toValue: 0.22,
                duration: 250,
                easing: Easing.out(Easing.quad),
                useNativeDriver: true,
              }),
              Animated.delay(450),
              Animated.timing(buttonSweepOpacity, {
                toValue: 0,
                duration: 250,
                easing: Easing.in(Easing.quad),
                useNativeDriver: true,
              }),
            ]),
          ]),
          Animated.timing(buttonSweepX, {
            toValue: -120,
            duration: 0,
            useNativeDriver: true,
          }),
          Animated.delay(3800),
        ])
      );
      buttonSweepLoop.start();
    });

    return () => {
      isMounted = false;
      bgDriftLoop?.stop();
      emblemFloatLoop?.stop();
      buttonSweepLoop?.stop();
    };
  }, [reduceMotion]);

  // Submit button: ambient glow breathing (static glow when reduce motion is on).
  React.useEffect(() => {
    if (reduceMotion) {
      buttonGlowPulse.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(buttonGlowPulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(buttonGlowPulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion]);

  // Submit button tap: glow ring bursts outward and a light streak sweeps across.
  const playSubmitTapEffect = () => {
    if (reduceMotion) return;
    buttonTapBurst.setValue(0);
    Animated.timing(buttonTapBurst, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    buttonSweepX.setValue(-120);
    buttonSweepOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(buttonSweepX, { toValue: 420, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(buttonSweepOpacity, { toValue: 0.45, duration: 150, useNativeDriver: true }),
        Animated.delay(300),
        Animated.timing(buttonSweepOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]),
    ]).start();
  };

  // Tactile Micro-Interactions: Sign In CTA
  const handleBasicSignIn = () => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(buttonPressScale, {
          toValue: 0.98,
          duration: 80,
          useNativeDriver: true,
        }),
        Animated.timing(arrowShiftX, {
          toValue: 4,
          duration: 80,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(buttonPressScale, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(arrowShiftX, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    basicForm.handleSubmit(onBasicSubmit)();
  };

  const handlePhoneSignIn = () => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(buttonPressScale, {
          toValue: 0.98,
          duration: 80,
          useNativeDriver: true,
        }),
        Animated.timing(arrowShiftX, {
          toValue: 4,
          duration: 80,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(buttonPressScale, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(arrowShiftX, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    phoneForm.handleSubmit(onPhoneSubmit)();
  };

  // Tactile Micro-Interactions: Input Focus
  const handleLoginFieldFocus = () => {
    setIsLoginFocused(true);
    Animated.sequence([
      Animated.timing(loginIconScale, { toValue: 1.08, duration: 90, useNativeDriver: true }),
      Animated.timing(loginIconScale, { toValue: 1, duration: 90, useNativeDriver: true }),
    ]).start();
  };

  const handlePasswordFieldFocus = () => {
    setIsPasswordFocused(true);
    Animated.sequence([
      Animated.timing(passwordIconScale, { toValue: 1.08, duration: 90, useNativeDriver: true }),
      Animated.timing(passwordIconScale, { toValue: 1, duration: 90, useNativeDriver: true }),
    ]).start();
  };

  // Basic Auth Form Hook
  const basicForm = useForm<EmailFormValues>({
    resolver: yupResolver(emailAuthSchema),
    mode: 'onTouched',
    defaultValues: {
      login: params.email ? decodeURIComponent(params.email) : '',
    },
  });

  // Phone Form Hook
  const phoneForm = useForm<PhoneFormValues>({
    resolver: yupResolver(phoneSchema),
    mode: 'onTouched',
    defaultValues: {
      phone: '',
    },
  });

  React.useEffect(() => {
    if (params.email) {
      basicForm.setValue('login', decodeURIComponent(params.email));
    }
  }, [params.email, basicForm]);

  React.useEffect(() => {
    clearStatus();
    setEmailOtpCode('');
    setPhoneOtpCode('');
    setResendCooldown(0);
    return () => {
      clearStatus();
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      Keyboard.dismiss();
    };
  }, [authMode]);

  React.useEffect(() => {
    if (!isAuthenticated && invitationSelection?.pendingInvitations) {
      router.replace('/(auth)/pending-invitations');
    }
  }, [isAuthenticated, invitationSelection]);

  React.useEffect(() => {
    let isCancelled = false;
    const handleRedirect = async () => {
      if (isAuthenticated && !hasNavigatedRef.current) {
        if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        Keyboard.dismiss();

        const activeInviteToken = (params.inviteToken || params.token || (params as any).invite_token || getPendingInviteToken()) as string | undefined;
        clearPendingInviteToken();
        let resolvedUser = user;
        if (activeInviteToken && !hasActiveCommunity(user)) {
          try {
            const acceptResult: any = await acceptInvitation(activeInviteToken);
            if (acceptResult?.payload?.user) {
              resolvedUser = acceptResult.payload.user;
            }
          } catch (e) {
            console.warn('Failed to accept invitation during login redirect:', e);
          }
        }

        if (!isCancelled) {
          hasNavigatedRef.current = true;
          dispatch(clearPendingRoute());
          storage.removeItem('mobile_auth_intent');
          router.replace(resolveHomeRoute(resolvedUser) as any);
        }
      } else if (!isAuthenticated) {
        hasNavigatedRef.current = false;
      }
    };

    handleRedirect();
    return () => {
      isCancelled = true;
    };
  }, [isAuthenticated, user, dispatch, params.inviteToken, params.token, (params as any).invite_token, acceptInvitation]);

  // Handle Changing Email or Phone (Reset OTP state to allow re-entering)
  const handleChangeEmailOrPhone = () => {
    clearStatus();
    setEmailOtpCode('');
    setPhoneOtpCode('');
    setResendCooldown(0);
  };

  // Handle Resending OTP for either Email or Phone
  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    if (authMode === 'basic') {
      const emailVal = basicForm.getValues('login')?.trim();
      if (!emailVal) return;
      setIsSubmittingBasic(true);
      try {
        await requestOtp(emailVal, true);
        setEmailOtpCode('');
        setResendCooldown(25);
      } finally {
        setIsSubmittingBasic(false);
      }
    } else {
      const phoneVal = phoneForm.getValues('phone');
      if (!phoneVal) return;
      setIsSubmittingPhone(true);
      try {
        await requestOtp(phoneVal, false);
        setPhoneOtpCode('');
        setResendCooldown(25);
      } finally {
        setIsSubmittingPhone(false);
      }
    }
  };

  // Universal Keyboard Dismiss Helper (React Native + Web)
  const dismissKeyboard = React.useCallback(() => {
    Keyboard.dismiss();
    if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  // Handle Basic (Email) Auth Submit: request code or verify code inline
  const onBasicSubmit = async (data: EmailFormValues) => {
    const trimmedEmail = data.login.trim();
    setSubmitted({ value: trimmedEmail, isEmail: true });
    setIsSubmittingBasic(true);
    try {
      if (otpSent) {
        dismissKeyboard();
        const tokenToPass = String(params.inviteToken || params.token || (params as any).invite_token || getPendingInviteToken() || '');
        await verifyOtp(trimmedEmail, emailOtpCode, true, tokenToPass);
        clearPendingInviteToken();
        return;
      }
      await requestOtp(trimmedEmail, true);
      setResendCooldown(25);
    } finally {
      setIsSubmittingBasic(false);
    }
  };

  // Phone + OTP: send a code by SMS or verify code inline
  const onPhoneSubmit = async (data: PhoneFormValues) => {
    setSubmitted({ value: data.phone, isEmail: false });
    setIsSubmittingPhone(true);
    try {
      if (otpSent) {
        dismissKeyboard();
        const tokenToPass = String(params.inviteToken || params.token || (params as any).invite_token || getPendingInviteToken() || '');
        await verifyOtp(data.phone, phoneOtpCode, false, tokenToPass);
        clearPendingInviteToken();
        return;
      }
      await requestOtp(data.phone, false);
      setResendCooldown(25);
    } finally {
      setIsSubmittingPhone(false);
    }
  };

  // Auto-Submit OTP when 6 digits are fully typed
  const lastAttemptedCodeRef = React.useRef<string>('');

  React.useEffect(() => {
    if (!otpSent) {
      lastAttemptedCodeRef.current = '';
      return;
    }

    if (authMode === 'basic') {
      const trimmed = emailOtpCode.trim();
      if (trimmed.length === 6 && trimmed !== lastAttemptedCodeRef.current && !isSubmittingBasic) {
        lastAttemptedCodeRef.current = trimmed;
        dismissKeyboard();
        const emailVal = basicForm.getValues('login')?.trim() || submitted?.value?.trim();
        if (emailVal) {
          const tokenToPass = String(params.inviteToken || params.token || (params as any).invite_token || getPendingInviteToken() || '');
          setIsSubmittingBasic(true);
          verifyOtp(emailVal, trimmed, true, tokenToPass)
            .finally(() => setIsSubmittingBasic(false));
        }
      }
    } else {
      const trimmed = phoneOtpCode.trim();
      if (trimmed.length === 4 && trimmed !== lastAttemptedCodeRef.current && !isSubmittingPhone) {
        lastAttemptedCodeRef.current = trimmed;
        dismissKeyboard();
        const phoneVal = phoneForm.getValues('phone')?.trim() || submitted?.value?.trim();
        if (phoneVal) {
          const tokenToPass = String(params.inviteToken || params.token || (params as any).invite_token || getPendingInviteToken() || '');
          setIsSubmittingPhone(true);
          verifyOtp(phoneVal, trimmed, false, tokenToPass)
            .finally(() => setIsSubmittingPhone(false));
        }
      }
    }
  }, [emailOtpCode, phoneOtpCode, otpSent, authMode, isSubmittingBasic, isSubmittingPhone, basicForm, phoneForm, submitted, params, verifyOtp, dismissKeyboard]);

  // ---------------------------------------------------------------------------
  // Presentation
  // Layout: a navy architectural hero (brand) with the form on a sheet that
  // rises over it. Tablets in landscape place hero and form side by side.
  // ---------------------------------------------------------------------------
  const { colors } = useTheme();
  const responsive = useResponsive();
  const splitLayout = responsive.isTablet && responsive.isLandscape;
  const anySubmitting = isSubmittingBasic || isSubmittingPhone;
  const inputWrapperStyle = (focused: boolean) => ({
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderColor: focused ? brand.orange : 'rgba(255, 255, 255, 0.16)',
    borderWidth: focused ? 1.5 : 1,
    borderRadius: radius.xl,
    minHeight: sizes.input,
  });
  const inputTextStyle = { fontSize: 16, fontWeight: '500' as const, color: '#F1F5F9', backgroundColor: 'transparent' };
  const feedbackContainerClassName = 'flex-row items-center gap-1 mt-2 ms-1';
  const errorClassName = 'text-2xs font-semibold text-danger';

  const renderFieldHeader = (label: string, changeDisabled: boolean) => (
    <View className="flex-row items-center justify-between mb-2">
      <Text className="text-xs font-semibold text-foreground">
        {label} <Text className="text-xs font-bold text-primary-ink">*</Text>
      </Text>
      {otpSent && (
        <TouchableOpacity
          className="min-h-[2.75rem] justify-center"
          onPress={handleChangeEmailOrPhone}
          disabled={changeDisabled}
          activeOpacity={0.7}
          accessibilityRole="button"
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text className="text-xs font-bold text-primary-ink">{t('change', 'Change')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderOtpSection = (
    length: number,
    code: string,
    onCodeChange: (value: string) => void,
    resendDisabled: boolean,
  ) => (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-1.5 flex-shrink mr-2">
          <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>
            {t('enter_verification_code', 'Enter verification code')}
          </Text>
          <TouchableOpacity
            className="min-h-[2.75rem] justify-center"
            onPress={() => setShowOtpCode((prev) => !prev)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ expanded: showOtpCode }}
            accessibilityLabel={
              showOtpCode
                ? t('hide_verification_code', 'Hide verification code')
                : t('show_verification_code', 'Show verification code')
            }
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            {showOtpCode ? (
              <EyeOff size={16} color="rgba(241, 245, 249, 0.75)" />
            ) : (
              <Eye size={16} color="rgba(241, 245, 249, 0.75)" />
            )}
          </TouchableOpacity>
        </View>
        {resendCooldown > 0 ? (
          <Text className="text-2xs font-medium text-muted-foreground">
            {t('resend_in', 'Resend in')} {resendCooldown}s
          </Text>
        ) : (
          <TouchableOpacity
            className="min-h-[2.75rem] justify-center"
            onPress={handleResendOtp}
            disabled={resendDisabled}
            activeOpacity={0.7}
            accessibilityRole="button"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text className="text-xs font-bold text-primary-ink">{t('resend_code', 'Resend Code')}</Text>
          </TouchableOpacity>
        )}
      </View>
      <OtpInputField
        length={length}
        value={code}
        onValueChange={onCodeChange}
        variant="navy"
        error={Boolean(error)}
        autoFocus
        masked={!showOtpCode}
      />
    </View>
  );

  const renderStaySignedIn = () => (
    <View className="flex-row items-center min-h-touch">
      <Checkbox
        checked={keepSignedIn}
        onCheckedChange={handleKeepSignedInChange}
        label={t('stay_signed_in', 'Stay signed in')}
        labelStyle={{ color: '#F1F5F9', fontSize: 14, fontWeight: '500' }}
        className="items-center"
      />
    </View>
  );

  const renderAuthError = () =>
    showAuthError ? (
      <View accessibilityRole="alert" className="flex-row items-center gap-2 bg-danger-soft border border-danger/20 rounded-xl px-3 py-3">
        <Shield size={16} color={colors.danger} />
        <Text className="text-danger text-xs font-semibold flex-1">{error}</Text>
      </View>
    ) : null;

  const renderSubmitButton = (onPress: () => void, disabled: boolean, submitting: boolean) => (
    <Animated.View style={{ transform: [{ scale: buttonPressScale }] }}>
      {/* Ambient glow: a soft orange-to-navy halo that breathes behind the pill. */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -6,
          bottom: -6,
          left: -6,
          right: -6,
          borderRadius: 999,
          opacity: buttonGlowPulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.9] }),
          transform: [{ scaleX: buttonGlowPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.02] }) }],
        }}
      >
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id="sendOtpGlow" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FF8A24" stopOpacity="0.55" />
              <Stop offset="1" stopColor="#3A5A9A" stopOpacity="0.55" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" rx="30" fill="url(#sendOtpGlow)" />
        </Svg>
      </Animated.View>
      {/* Tap burst: a glowing ring that expands and fades out on each press. */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          borderRadius: 999,
          borderWidth: 2,
          borderColor: brand.orange,
          opacity: buttonTapBurst.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.9, 0] }),
          transform: [
            { scaleX: buttonTapBurst.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
            { scaleY: buttonTapBurst.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) },
          ],
        }}
      />
      <TouchableOpacity
        onPress={() => {
          playSubmitTapEffect();
          onPress();
        }}
        disabled={disabled}
        activeOpacity={0.9}
        accessibilityRole="button"
        accessibilityState={{ disabled, busy: submitting }}
        style={{
          height: sizes.buttonLg,
          borderRadius: 999,
          // Base colour shows until the gradient below has drawn.
          backgroundColor: brand.navy,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.18)',
          opacity: deviceOffline ? 0.55 : 1,
          shadowColor: brand.orange,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.35,
          shadowRadius: 12,
        }}
        className="flex-row items-center justify-center gap-2 overflow-hidden relative"
      >
        {/* Half orange, half dark navy, blended softly through the centre, with a top gloss. */}
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id="sendOtpFill" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FF8A24" />
              <Stop offset="0.38" stopColor="#FF7A3D" />
              <Stop offset="0.62" stopColor="#1E3560" />
              <Stop offset="1" stopColor="#101D35" />
            </LinearGradient>
            <LinearGradient id="sendOtpGloss" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.22" />
              <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#sendOtpFill)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#sendOtpGloss)" />
        </Svg>
        {/* Light streak that sweeps across on tap (and periodically). */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -10,
            bottom: -10,
            width: 70,
            left: 0,
            opacity: buttonSweepOpacity,
            transform: [{ translateX: buttonSweepX }, { skewX: '-20deg' }],
          }}
        >
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
            <Defs>
              <LinearGradient id="sendOtpStreak" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="1" />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#sendOtpStreak)" />
          </Svg>
        </Animated.View>
        {submitting ? (
          <View className="flex-row items-center gap-2 z-10">
            <ActivityIndicator color="#FFFFFF" size="small" />
            <Text style={{ color: '#FFFFFF' }} className="text-base font-bold">
              {otpSent ? t('verifying_code', 'Verifying...') : t('sending_otp', 'Sending OTP Code...')}
            </Text>
          </View>
        ) : (
          <View className="flex-row items-center justify-center gap-3 z-10">
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={{ color: '#FFFFFF', includeFontPadding: false, textAlign: 'center' }}
              className="text-base font-bold"
            >
              {otpSent ? t('verify_and_sign_in', 'Verify & Sign In') : t('send_otp', 'Send OTP')}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );

  // While the keyboard is open on a phone the hero shrinks to a compact brand strip,
  // so the field being typed in and the submit button stay above the keyboard.
  const keyboardCompact = keyboardShown && !splitLayout && Platform.OS !== 'web';
  React.useEffect(() => {
    if (Platform.OS === 'ios' && !splitLayout) {
      LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
    }
  }, [keyboardCompact, splitLayout]);

  const emblemSize = responsive.isTablet ? (keyboardCompact ? 96 : 180) : keyboardCompact ? 40 : isVeryCompact ? 56 : isCompact ? 68 : 84;

  // Tablets (portrait) centre the brand and the sign-in inputs together, with a larger brand.
  const tabletStack = responsive.isTablet && !splitLayout;
  // iPad portrait welcome screen only: a narrower column with more room between brand, heading and buttons.
  const padWelcome = Platform.OS === 'ios' && Platform.isPad && tabletStack && entryStage === 'welcome';

  const hero = (
    <View
      className="items-center justify-center px-6"
      style={
        splitLayout
          ? { flex: 1 }
          : {
              paddingTop: Math.max(insets.top, 16) + (keyboardCompact ? 2 : isCompact ? 8 : 20),
              paddingBottom: padWelcome ? 48 : keyboardCompact ? 12 : isCompact ? 20 : 30,
            }
      }
    >
      {/* Emblem: reveal + weightless float */}
      <Animated.View
        style={{
          opacity: logoOpacity,
          transform: [{ scale: logoScale }, { translateY: Animated.add(logoTranslateY, emblemFloat) }],
          alignItems: 'center',
          justifyContent: 'center',
        }}
        pointerEvents="none"
      >
        <NahomEmblem size={emblemSize} />
      </Animated.View>

      {/* Wordmark + tagline */}
      <Animated.View
        style={{
          opacity: wordmarkOpacity,
          transform: [{ translateY: wordmarkTranslateY }],
          alignItems: 'center',
          marginTop: keyboardCompact ? 2 : isCompact ? 6 : 10,
        }}
        pointerEvents="none"
      >
        <NahomThemedTitle
          fontSize={responsive.isTablet ? (keyboardCompact ? 36 : 60) : keyboardCompact ? 18 : isCompact ? 24 : 28}
          variant="house"
          textColor={brand.white}
          orangeColor={brand.orange}
        />
        <View className="flex-row items-center gap-3 mt-2" style={keyboardCompact ? { display: 'none' } : undefined}>
          <View style={{ height: 1.5, width: 18, backgroundColor: brand.orange, borderRadius: 1 }} />
          <RNText
            style={{
              fontFamily: fontFamily.semibold,
              fontSize: responsive.isTablet ? 20 : 13,
              lineHeight: responsive.isTablet ? 28 : 18,
              letterSpacing: 1.2,
              includeFontPadding: false,
              color: 'rgba(255, 255, 255, 0.92)',
            }}
          >
            <RNText style={{ color: brand.orange }}>Connect</RNText> Harmony
          </RNText>
          <View style={{ height: 1.5, width: 18, backgroundColor: brand.orange, borderRadius: 1 }} />
        </View>
      </Animated.View>
    </View>
  );

  const renderWelcome = () => (
    <View className="w-full self-center gap-3" style={{ maxWidth: padWelcome ? 440 : responsive.formMaxWidth ?? 480 }}>
      <Text
        accessibilityRole="header"
        className="text-center text-2xl font-extrabold tracking-tight text-foreground"
        style={padWelcome ? { fontSize: 30, lineHeight: 38 } : undefined}
      >
        {t('welcome_to_nahom', 'Welcome to NAHOM')}
      </Text>
      <Text
        className="text-center text-sm font-medium text-muted-foreground"
        style={padWelcome ? { fontSize: 17, lineHeight: 24, marginBottom: 20 } : undefined}
      >
        {t('welcome_tagline', 'Your gated community, now in your hands')}
      </Text>

      <AuthPillButton
        label={t('continue_with_email', 'Continue with Email')}
        icon={<Mail size={18} color={brand.orange} strokeWidth={2.2} />}
        onPress={() => chooseMethod('basic')}
        disabled={anySubmitting}
      />
      <AuthPillButton
        label={t('continue_with_mobile', 'Continue with Mobile')}
        icon={<Smartphone size={18} color={brand.orange} strokeWidth={2.2} />}
        onPress={() => chooseMethod('phone')}
        disabled={anySubmitting}
      />

      <View className="flex-row items-center gap-3">
        <View className="h-px flex-1 bg-border" />
        <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
          {t('or_continue_with', 'Or Continue With')}
        </Text>
        <View className="h-px flex-1 bg-border" />
      </View>

      <AuthPillButton
        label={t('continue_with_google', 'Continue with Google')}
        icon={<GoogleIcon size={18} />}
        onPress={() => { void handleGoogleSignIn(); }}
        loading={googleLoading}
        disabled={anySubmitting}
      />
      <AuthPillButton
        label={t('continue_with_apple', 'Continue with Apple')}
        icon={<AppleIcon size={18} color="#FFFFFF" />}
        onPress={() => { void handleAppleSignIn(); }}
        loading={appleLoading}
        disabled={anySubmitting || googleLoading}
      />
    </View>
  );

  const form = (
    <View
      className="w-full self-center"
      style={{ maxWidth: responsive.formMaxWidth ?? 480 }}
    >
      {/* Back to the sign-in options */}
      <TouchableOpacity
        onPress={() => { Keyboard.dismiss(); setEntryStage('welcome'); }}
        disabled={isSubmittingBasic || isSubmittingPhone || googleLoading}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('back_to_all_options', 'Back to all options')}
        className="mb-4 flex-row items-center gap-3 self-start pe-3"
        hitSlop={8}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255, 255, 255, 0.12)',
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.22)',
          }}
        >
          <ArrowLeft size={20} color="#FFFFFF" strokeWidth={2.4} />
        </View>
        <RNText style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>{t('back_to_all_options', 'Back to all options')}</RNText>
      </TouchableOpacity>

      {/* Title */}
      <View className="mb-5">
        <Text accessibilityRole="header" className="text-2xl font-bold tracking-tight text-foreground">
          {authMode === 'phone'
            ? t('sign_in_with_mobile', 'Sign in with Mobile')
            : t('sign_in_with_email', 'Sign in with Email')}
        </Text>
        <Text className="mt-1 text-sm font-medium text-muted-foreground">
          {t('sign_in_to_continue', 'Sign in to continue')}
        </Text>
      </View>

      <View className="gap-4">
        {/* Context Switch Auth Requirement Banner */}
        {params.switchType && params.targetName && !switchDismissed && (
          <View className="bg-card border border-border/60 rounded-xl p-4 gap-3 shadow-xs">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2 flex-1 min-w-0">
                <View className="w-8 h-8 rounded-lg bg-primary/10 items-center justify-center">
                  <Lock size={15} color={colors.primary} strokeWidth={2.4} />
                </View>
                <Text className="text-xs font-bold text-foreground tracking-tight flex-1">
                  {t('authentication_required', 'Authentication Required')}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setSwitchDismissed(true)}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                className="w-7 h-7 rounded-full bg-muted items-center justify-center"
                accessibilityRole="button"
                accessibilityLabel={t('dismiss_notice', 'Dismiss notice')}
              >
                <X size={13} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <View className="flex-row items-center bg-muted rounded-lg px-3 py-2 gap-2">
              <View className="bg-primary/15 px-2 py-0.5 rounded-md shrink-0">
                <Text className="text-micro font-bold text-primary-ink uppercase">
                  {params.switchType === 'villa' ? t('unit', 'Unit') : params.switchType === 'community' ? t('community', 'Community') : t('role', 'Role')}
                </Text>
              </View>
              <Text numberOfLines={1} ellipsizeMode="tail" className="text-xs font-bold text-foreground flex-1">
                {params.targetName}
              </Text>
            </View>
          </View>
        )}

        {/* Invitation context hint banner */}
        {hasPendingInvite && (
          <View className="bg-warning-soft border border-warning/20 rounded-xl p-3 flex-row items-center gap-3">
            <Sparkles size={16} color={colors.warning} />
            <Text className="text-xs font-medium text-foreground flex-1">
              {t('invite_sign_in_hint', 'Sign in with the email or phone your invitation was sent to, to join your community.')}
            </Text>
          </View>
        )}

        {authMode === 'basic' ? (
          /* Email + OTP Form */
          <View className="gap-4">
            <View>
              {renderFieldHeader(t('email_id', 'Email ID'), isSubmittingBasic)}
              <Controller
                control={basicForm.control}
                name="login"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    accessibilityLabel={t('enter_email', 'Enter your email')}
                    required
                    value={value}
                    onChangeText={onChange}
                    onFocus={handleLoginFieldFocus}
                    onBlur={() => {
                      setIsLoginFocused(false);
                      onBlur();
                    }}
                    placeholder={t('enter_email', 'Enter your email')}
                    placeholderTextColor={AUTH_PLACEHOLDER}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    editable={!otpSent}
                    wrapperStyle={inputWrapperStyle(isLoginFocused)}
                    inputClassName="text-foreground text-[1rem] font-medium"
                    style={inputTextStyle}
                    selectionColor={colors.primary}
                    cursorColor={colors.primary}
                    leftIcon={
                      <Animated.View style={{ transform: [{ scale: loginIconScale }] }}>
                        <Mail size={18} color={isLoginFocused ? colors.primary : colors.subtle} />
                      </Animated.View>
                    }
                    error={basicForm.formState.errors.login?.message}
                    feedbackContainerClassName={feedbackContainerClassName}
                    errorClassName={errorClassName}
                    returnKeyType={otpSent ? 'done' : 'next'}
                    blurOnSubmit={false}
                  />
                )}
              />
            </View>

            {otpSent && renderOtpSection(6, emailOtpCode, setEmailOtpCode, isSubmittingBasic)}
            {renderStaySignedIn()}
            {renderAuthError()}
            {renderSubmitButton(
              handleBasicSignIn,
              deviceOffline || isSubmittingBasic || isSubmittingPhone || googleLoading || (otpSent && emailOtpCode.length < 6),
              isSubmittingBasic,
            )}
          </View>
        ) : (
          /* Phone OTP Form */
          <View className="gap-4">
            <View>
              {renderFieldHeader(t('phone_number', 'Mobile Number'), isSubmittingPhone)}
              <Controller
                control={phoneForm.control}
                name="phone"
                render={({ field: { onChange, value } }) => (
                  <PhoneInput
                    variant="form"
                    defaultCountry="IN"
                    label=""
                    placeholder="Enter your phone number"
                    placeholderTextColor={AUTH_PLACEHOLDER}
                    wrapperStyle={inputWrapperStyle(isPhoneFocused)}
                    inputClassName="text-foreground text-[1rem] font-medium"
                    codeClassName="text-foreground font-bold"
                    dividerClassName="border-input"
                    chevronColor={colors.mutedForeground}
                    showCount={false}
                    helperContainerClassName="bg-muted px-3 py-1 rounded-lg self-start mt-2"
                    helperClassName="text-2xs font-semibold text-muted-foreground"
                    style={inputTextStyle}
                    value={value}
                    onChangeText={onChange}
                    editable={!otpSent}
                    onFocus={() => setIsPhoneFocused(true)}
                    onBlur={() => setIsPhoneFocused(false)}
                    error={phoneForm.formState.errors.phone?.message}
                    feedbackContainerClassName={feedbackContainerClassName}
                    errorClassName={errorClassName}
                  />
                )}
              />
            </View>

            {otpSent && renderOtpSection(4, phoneOtpCode, setPhoneOtpCode, isSubmittingPhone)}
            {renderStaySignedIn()}
            {renderAuthError()}
            {renderSubmitButton(
              handlePhoneSignIn,
              deviceOffline || isSubmittingBasic || isSubmittingPhone || googleLoading || (otpSent && phoneOtpCode.length < 4),
              isSubmittingPhone,
            )}
          </View>
        )}
      </View>

      {/* Legal Links: Privacy Policy & Terms of Service (App Store Review Guideline 5.1.1) */}
      <View className="flex-row items-center justify-center gap-2 mt-5">
        <TouchableOpacity
          className="min-h-[2.75rem] justify-center"
          accessibilityRole="link"
          accessibilityLabel={t('privacy_policy', 'Privacy Policy')}
          onPress={() => {
            const legalBase = 'https://nahom.e3esg.com';
            void WebBrowser.openBrowserAsync(`${legalBase}/privacy-policy`);
          }}
          hitSlop={12}
        >
          <Text className="text-2xs font-medium text-muted-foreground underline">
            {t('privacy_policy', 'Privacy Policy')}
          </Text>
        </TouchableOpacity>
        <Text className="text-2xs text-muted-foreground">•</Text>
        <TouchableOpacity
          className="min-h-[2.75rem] justify-center"
          accessibilityRole="link"
          accessibilityLabel={t('terms_conditions', 'Terms of Service')}
          onPress={() => {
            const legalBase = 'https://nahom.e3esg.com';
            void WebBrowser.openBrowserAsync(`${legalBase}/terms`);
          }}
          hitSlop={12}
        >
          <Text className="text-2xs font-medium text-muted-foreground underline">
            {t('terms_conditions', 'Terms of Service')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const heroBackdrop = (
    <>
      <Animated.View
        style={{
          position: 'absolute',
          top: -12,
          left: -24,
          right: -24,
          height: splitLayout ? undefined : windowHeight + 24,
          bottom: splitLayout ? -12 : undefined,
          // Phones: the photo runs the full height so the lower half is not a flat colour.
          transform: [{ scale: bgScale }, { translateX: bgTranslateX }],
        }}
        pointerEvents="none"
      >
        <Image
          accessible={false}
          source={require('../../assets/images/auth-bg.jpg')}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
      </Animated.View>
      {/* Navy scrim: keeps the brand mark legible and blends the photo into the hero */}
      <View className="absolute inset-0" pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="authHeroScrim" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={brand.navy} stopOpacity="0.62" />
              <Stop offset="38%" stopColor={brand.navy} stopOpacity="0.8" />
              <Stop offset={splitLayout ? '100%' : '62%'} stopColor={brand.navy} stopOpacity={splitLayout ? '0.92' : '0.96'} />
              <Stop offset="100%" stopColor={brand.navy} stopOpacity={splitLayout ? '0.92' : '1'} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#authHeroScrim)" />
        </Svg>
      </View>
    </>
  );

  if (splitLayout) {
    return (
      <View className="flex-1 flex-row" style={{ backgroundColor: brand.navy }}>
        <View className="flex-1 overflow-hidden">
          {heroBackdrop}
          {hero}
        </View>
        {/* The form is styled for the dark auth palette, so the side panel must provide it too
            (otherwise white inputs/labels render on a white background on laptop/tablet widths). */}
        <View className="flex-1" style={[{ backgroundColor: brand.navy }, AUTH_DARK_VARS]}>
          <KeyboardAwareScrollView
            ref={scrollRef}
            extraScrollHeight={56}
            enableAutoScroll={Platform.OS !== 'ios'}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              paddingTop: Math.max(insets.top, 24) + 16,
              paddingBottom: Math.max(insets.bottom, 24) + 24,
              paddingHorizontal: 40,
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            <Animated.View style={{ opacity: cardOpacity, transform: [{ translateY: cardTranslateY }] }}>
              {form}
            </Animated.View>
          </KeyboardAwareScrollView>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 overflow-hidden relative" style={[{ backgroundColor: brand.navy }, AUTH_DARK_VARS]}>
      {heroBackdrop}

      <KeyboardAwareScrollView
        ref={scrollRef}
        extraScrollHeight={56}
        enableAutoScroll={Platform.OS !== 'ios'}
        scrollEnabled={true}
        bounces={true}
        alwaysBounceVertical={false}
        overScrollMode="always"
        contentContainerStyle={{ flexGrow: 1, justifyContent: tabletStack ? 'center' : undefined, paddingBottom: padWelcome ? 56 : 0 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {hero}

        {/* Sign-in sheet */}
        <Animated.View
          style={{
            flexGrow: tabletStack ? 0 : 1,
            opacity: cardOpacity,
            transform: [{ translateY: cardTranslateY }],
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingTop: keyboardCompact ? 16 : isCompact ? 22 : 28,
            paddingHorizontal: responsive.isTablet ? 32 : responsive.isCompact ? 16 : 22,
            paddingBottom: Math.max(insets.bottom, 16) + 20,
            // Set through style: className is not applied to RN Animated views on web.
            // The sheet is transparent so the navy photo hero carries through to the sign-in content.
            backgroundColor: 'transparent',
          }}
        >
          {entryStage === 'welcome' ? (
            // Options sit at the bottom, nearest the thumb; the photo hero carries the space above.
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>{renderWelcome()}</View>
          ) : form}
        </Animated.View>
      </KeyboardAwareScrollView>
    </View>
  );
}

// Utility helper for classnames
function cnText(...classes: (string | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}
