import { useRef, useState } from 'react';
import Animated from 'react-native-reanimated';
import { enter } from '../../lib/theme/motion';
import {
  View,
  Modal,
  ScrollView,
  TouchableOpacity,
  Pressable,
  useWindowDimensions,
  Dimensions,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
} from 'react-native';
import { BottomSheetScrollContext } from './BottomSheetScrollContext';
import { Text } from './text';
import { X } from 'lucide-react-native';
import { cva } from 'class-variance-authority';

import { SheetGrabHandle } from './SheetGrabHandle';
import { KeyboardAwareScrollView, KeyboardLiftContext } from '../layout/KeyboardAwareScrollView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboard } from '../layout/useKeyboard';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';
import { getTabletLayout } from '../../src/hooks/useTabletLayout';

export interface AppBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  snapPoints?: (string | number)[];
  children: React.ReactNode;
  footer?: React.ReactNode;
  enableDynamicSizing?: boolean;
  contentContainerStyle?: any;
  testID?: string;
  scrollable?: boolean;
}

const bottomSheetHeaderVariants = cva(
  'w-full flex-row items-center justify-between border-b border-border px-4 pb-3 pt-1'
);

const bottomSheetTitleVariants = cva(
  'text-lg font-bold tracking-tight text-foreground'
);

function BottomSheet({
  visible,
  onClose,
  title,
  snapPoints,
  children,
  contentContainerStyle,
  footer,
  testID,
  scrollable = true,
}: AppBottomSheetProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { isTablet } = getTabletLayout(windowWidth, windowHeight);
  const screenHeight = Dimensions.get('screen')?.height || windowHeight;
  const insets = useSafeAreaInsets();
  const { keyboardShown, keyboardHeight } = useKeyboard();
  const { colors } = useTheme();
  const { sheetMaxWidth } = useResponsive();
  const [containerHeight, setContainerHeight] = useState<number | null>(null);
  const sheetScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  if (!visible) return null;

  const activeHeight = Platform.OS === 'android' && containerHeight ? containerHeight : windowHeight;

  // Android: when the modal window already ends above the navigation bar, adding the bottom
  // inset again leaves an empty strip under the content. Only pad when the sheet reaches the
  // bottom edge of the screen (edge-to-edge), which the measured height tells us.
  const reachesScreenBottom =
    Platform.OS !== 'android' || containerHeight === null || containerHeight + insets.top >= screenHeight - 8;
  const bottomInset = reachesScreenBottom ? insets.bottom : 0;

  // On Android with statusBarTranslucent={false}, the modal dialog resizes to end at the top of the keyboard.
  // On iOS, KeyboardAvoidingView behavior="padding" handles the keyboard offset.
  // On Web, we apply visualViewport keyboardHeight as paddingBottom.
  const topSafeMargin = Math.max(insets.top, Platform.OS === 'android' ? 8 : 44);
  const maxAvailableHeight = activeHeight - topSafeMargin;

  // Parse snapPoints if supplied (e.g. ['75%'] or [500])
  let customSnapHeight: number | null = null;
  if (snapPoints && snapPoints.length > 0) {
    const firstSnap = snapPoints[0];
    if (typeof firstSnap === 'number') {
      customSnapHeight = firstSnap;
    } else if (typeof firstSnap === 'string' && firstSnap.endsWith('%')) {
      const pct = parseFloat(firstSnap) / 100;
      if (!isNaN(pct)) customSnapHeight = Math.round(activeHeight * pct);
    }
  }

  const defaultMaxHeight = customSnapHeight
    ? Math.min(customSnapHeight, maxAvailableHeight)
    : Platform.OS === 'web'
    ? Math.min(Math.round(activeHeight * 0.85), 680)
    : Math.min(Math.round(activeHeight * 0.88), maxAvailableHeight);

  const webKeyboardPadding =
    Platform.OS === 'web' && keyboardShown && keyboardHeight > 0 ? keyboardHeight : 0;

  // On Android edge-to-edge (SDK 58 / Android 15+), the modal may not shrink when the keyboard opens.
  const androidUnresized =
    Platform.OS === 'android' &&
    keyboardShown &&
    keyboardHeight > 0 &&
    containerHeight !== null &&
    containerHeight >= windowHeight - 40;
  const androidKeyboardPadding = androidUnresized ? keyboardHeight : 0;

  // On Android, activeHeight (from onLayout) reflects the resized area unless edge-to-edge keeps full height.
  // On iOS/Web/unresized Android, subtract keyboardHeight so the sheet never clips under the status bar or keyboard.
  const keyboardDeduction =
    Platform.OS === 'ios'
      ? (keyboardShown ? keyboardHeight : 0)
      : Platform.OS === 'web'
      ? webKeyboardPadding
      : androidKeyboardPadding;
  const availableHeightAboveKeyboard = activeHeight - keyboardDeduction - topSafeMargin - 8;

  const effectiveMaxHeight = keyboardShown
    ? Math.max(Math.min(defaultMaxHeight, availableHeightAboveKeyboard), 220)
    : defaultMaxHeight;

  const hasFixedSnap = customSnapHeight !== null;
  const resolvedHeight = hasFixedSnap
    ? Math.min(customSnapHeight!, effectiveMaxHeight)
    : undefined;

  const handleClose = () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    Keyboard.dismiss();
    onClose();
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      transparent
      statusBarTranslucent={false}
      // The window itself does not animate: `animationType="slide"` dragged the
      // backdrop up with the sheet, so the dimming arrived as a grey rectangle
      // sliding in from the bottom. The backdrop fades and the sheet springs,
      // which is how a sheet behaves everywhere else on the platform.
      animationType="none"
      onRequestClose={handleClose}
      testID={testID || 'bottom-sheet-modal'}
    >
      <KeyboardLiftContext.Provider value>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        onLayout={(e) => {
          const h = e?.nativeEvent?.layout?.height;
          if (h && h > 0) {
            setContainerHeight(h);
          }
        }}
        style={{
          flex: 1,
          width: '100%',
          justifyContent: 'flex-end',
          alignItems: 'center',
          paddingBottom: Platform.OS === 'web' ? webKeyboardPadding : androidKeyboardPadding,
        }}
      >
        {/* Backdrop — fades in behind the sheet */}
        <Animated.View
          entering={enter.fade()}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1 }}
        >
          <Pressable
            className="absolute inset-0"
            style={{ backgroundColor: colors.overlay }}
            onPress={handleClose}
            accessible={false}
          />
        </Animated.View>

        {/* Content Box — springs up from the bottom edge */}
        <Animated.View
          entering={enter.sheet()}
          style={[
            {
              ...(resolvedHeight !== undefined ? { height: resolvedHeight } : {}),
              maxHeight: effectiveMaxHeight,
              minHeight: Math.min(280, effectiveMaxHeight),
              maxWidth: sheetMaxWidth ?? '100%',
              zIndex: 10,
              elevation: 10,
            },
          ]}
          className="mx-auto w-full flex-col overflow-hidden rounded-t-3xl bg-popover shadow-2xl"
        >
          {/* Top grab handle */}
          <SheetGrabHandle onClose={handleClose} />

          {/* Title Header with Close X */}
          {Boolean(title) && (
            <View className={bottomSheetHeaderVariants()}>
              <Text
                className={`${bottomSheetTitleVariants()} me-3 min-w-0 flex-1`}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                accessibilityRole="header"
              >
                {title}
              </Text>
              <TouchableOpacity
                onPress={handleClose}
                activeOpacity={0.7}
                className="h-9 w-9 items-center justify-center rounded-full bg-muted"
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <X size={18} color={colors.foreground} />
              </TouchableOpacity>
            </View>
          )}

          {/* Body Content */}
          {scrollable ? (
            <KeyboardAwareScrollView
              ref={sheetScrollRef}
              style={hasFixedSnap ? { flex: 1 } : { flexGrow: 0, flexShrink: 1 }}
              extraScrollHeight={48}
              contentContainerStyle={[
                { paddingHorizontal: 16, paddingTop: 16, paddingBottom: bottomInset + 24, flexGrow: 1 },
                contentContainerStyle,
              ]}
              showsVerticalScrollIndicator={true}
              bounces={true}
              alwaysBounceVertical={false}
              nestedScrollEnabled={true}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              // The sheet already rides above the keyboard (KeyboardAvoidingView), so a keyboard
              // inset here would reserve the same space twice.
              automaticallyAdjustKeyboardInsets={false}
            >
              <BottomSheetScrollContext.Provider value={sheetScrollRef}>
                {children}
              </BottomSheetScrollContext.Provider>
            </KeyboardAwareScrollView>
          ) : (
            <View
              style={[{ flex: 1, paddingHorizontal: 12, paddingTop: 8 }, contentContainerStyle]}
              className="w-full flex-1 flex-col overflow-hidden"
            >
              {children}
            </View>
          )}
          {footer && (
            <View
              className="border-t border-border bg-popover px-4 pt-3"
              style={{ paddingBottom: Math.max(bottomInset, 16) }}
            >
              {footer}
            </View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
      </KeyboardLiftContext.Provider>
    </Modal>
  );
}

export {
  BottomSheet,
  bottomSheetHeaderVariants,
  bottomSheetTitleVariants,
};
