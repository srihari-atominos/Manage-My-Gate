import React from 'react';
import { Image, Platform, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { EnterView } from '@/lib/theme/motion';
import { useResponsive } from '@/lib/theme/responsive';
import { brand } from '@/lib/theme/tokens';
import { NahomEmblem, NahomThemedTitle } from './NahomBrandLogo';

export interface AuthHeroShellProps {
  children: React.ReactNode;
  /**
   * Set when the route shows the navy stack header above this screen: the
   * header already covers the status-bar inset, so the hero must not add it again.
   */
  hasHeader?: boolean;
}

/**
 * Shared frame for the auth / entry screens that follow sign-in (code entry,
 * invitation choice, no-community). Matches the sign-in screen: a deep-navy
 * brand hero with the content on an ivory sheet rising over it. Tablets in
 * landscape place hero and content side by side; content is centred at the
 * form max width.
 */
export function AuthHeroShell({ children, hasHeader = false }: AuthHeroShellProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const responsive = useResponsive();
  const splitLayout = responsive.isTablet && responsive.isLandscape;
  const isCompact = windowHeight < 780;
  const topInset = hasHeader ? 0 : Math.max(insets.top, 16);
  const emblemSize = splitLayout ? 132 : isCompact ? 56 : 72;

  const backdrop = (
    <>
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: splitLayout ? undefined : Math.round(windowHeight * 0.56),
          bottom: splitLayout ? 0 : undefined,
        }}
        pointerEvents="none"
      >
        <Image
          accessible={false}
          source={require('../../assets/images/auth-bg.jpg')}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      </View>
      {/* Navy scrim: keeps the brand mark legible and blends the photo into the hero */}
      <View className="absolute inset-0" pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="authShellScrim" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={brand.navy} stopOpacity="0.7" />
              <Stop offset="30%" stopColor={brand.navy} stopOpacity="0.86" />
              <Stop offset={splitLayout ? '100%' : '50%'} stopColor={brand.navy} stopOpacity={splitLayout ? '0.92' : '1'} />
              <Stop offset="100%" stopColor={brand.navy} stopOpacity={splitLayout ? '0.92' : '1'} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#authShellScrim)" />
        </Svg>
      </View>
    </>
  );

  const hero = (
    <View
      className="items-center justify-center px-6"
      style={
        splitLayout
          ? { flex: 1 }
          : { paddingTop: topInset + (hasHeader ? 4 : isCompact ? 8 : 16), paddingBottom: isCompact ? 20 : 28 }
      }
      pointerEvents="none"
    >
      <NahomEmblem size={emblemSize} />
      <View style={{ marginTop: isCompact ? 6 : 10 }}>
        <NahomThemedTitle
          fontSize={splitLayout ? 40 : isCompact ? 22 : 26}
          variant="house"
          textColor={brand.white}
          orangeColor={brand.orange}
        />
      </View>
    </View>
  );

  const content = (
    <EnterView className="w-full self-center" style={{ maxWidth: responsive.formMaxWidth ?? 480 }}>
      {children}
    </EnterView>
  );

  if (splitLayout) {
    return (
      <View className="flex-1 flex-row" style={{ backgroundColor: brand.navy }}>
        <View className="flex-1 overflow-hidden">
          {backdrop}
          {hero}
        </View>
        <View className="flex-1 bg-background">
          <KeyboardAwareScrollView
            extraScrollHeight={56}
            enableAutoScroll={Platform.OS !== 'ios'}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              paddingTop: Math.max(topInset, 24) + 16,
              paddingBottom: Math.max(insets.bottom, 24) + 24,
              paddingHorizontal: 40,
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {content}
          </KeyboardAwareScrollView>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 overflow-hidden" style={{ backgroundColor: brand.navy }}>
      {backdrop}
      {/* Keeps the area revealed by a bottom over-scroll the same colour as the sheet */}
      <View className="absolute bottom-0 left-0 right-0 bg-background" style={{ height: '30%' }} pointerEvents="none" />

      <KeyboardAwareScrollView
        extraScrollHeight={56}
        enableAutoScroll={Platform.OS !== 'ios'}
        alwaysBounceVertical={false}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {hero}

        <View
          className="bg-background"
          style={{
            flexGrow: 1,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingTop: isCompact ? 22 : 28,
            paddingHorizontal: responsive.isTablet ? 32 : responsive.isCompact ? 16 : 22,
            paddingBottom: Math.max(insets.bottom, 16) + 20,
          }}
        >
          {content}
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

export default AuthHeroShell;
