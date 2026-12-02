import { useRef, useState } from 'react';
import {
  View,
  Modal,
  TouchableOpacity,
  Pressable,
  useWindowDimensions,
  Dimensions,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
} from 'react-native';
import { Text } from './text';
import { X } from 'lucide-react-native';
import { cva } from 'class-variance-authority';

import { SheetGrabHandle } from './SheetGrabHandle';
import { KeyboardAwareScrollView } from '../layout/KeyboardAwareScrollView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboard } from '../layout/useKeyboard';
import { getTabletLayout, TABLET_SHEET_MAX_WIDTH } from '../../src/hooks/useTabletLayout';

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
  'w-full pb-2.5 border-b border-border/80 items-center justify-between flex-row px-5 py-3.5'
);

const bottomSheetTitleVariants = cva(
  'text-[17px] font-bold font-sans text-foreground tracking-tight'
);

const bottomSheetContentVariants = cva('px-4 pb-6');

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
  const [containerHeight, setContainerHeight] = useState<number | null>(null);
  if (!visible) return null;

  const activeHeight = Platform.OS === 'android' && containerHeight ? containerHeight : windowHeight;

  // On Android with statusBarTranslucent={false}, the <Modal> dialog resizes to end at the top of the keyboard.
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

  // On Android edge-to-edge (SDK 58 / Android 15+), <Modal> may not shrink when the keyboard opens.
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
      animationType="slide"
      onRequestClose={handleClose}
      testID={testID || 'bottom-sheet-modal'}
    >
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
        {/* Backdrop */}
        <Pressable 
          className="absolute inset-0 bg-black/60" 
          style={{ zIndex: 1 }}
          onPress={handleClose} 
        />
        
        {/* Content Box */}
        <View
          style={[
            {
              ...(resolvedHeight !== undefined ? { height: resolvedHeight } : {}),
              maxHeight: effectiveMaxHeight,
              maxWidth: isTablet ? TABLET_SHEET_MAX_WIDTH : '100%',
              alignSelf: 'center',
              zIndex: 10,
              elevation: 10,
            },
          ]}
          className="bg-card border-t border-border/80 rounded-t-3xl sm:rounded-3xl sm:border sm:mb-4 shadow-2xl overflow-hidden flex-col w-full max-w-md mx-auto"
        >
          {/* Top grab handle */}
          <SheetGrabHandle onClose={handleClose} />

          {/* Title Header with Close X */}
          {Boolean(title) && (
            <View className={bottomSheetHeaderVariants()}>
              <Text
                className={`${bottomSheetTitleVariants()} flex-1 min-w-0 me-3`}
                numberOfLines={1}
                minimumFontScale={0.75}
              >
                {title}
              </Text>
              <TouchableOpacity
                onPress={handleClose}
                activeOpacity={0.7}
                className="p-1.5 rounded-full bg-secondary border border-border/60"
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <X size={16} className="text-foreground" />
              </TouchableOpacity>
            </View>
          )}

          {/* Body Content */}
          {scrollable ? (
            <KeyboardAwareScrollView
              style={hasFixedSnap ? { flex: 1 } : { flexGrow: 0, flexShrink: 1 }}
              extraScrollHeight={48}
              contentContainerStyle={[
                {
                  paddingHorizontal: 16,
                  paddingTop: 12,
                  paddingBottom: footer ? 16 : Math.max(insets.bottom + 16, 24),
                  ...(hasFixedSnap ? { flexGrow: 1 } : {}),
                },
                contentContainerStyle,
              ]}
              showsVerticalScrollIndicator={true}
              bounces={true}
              alwaysBounceVertical={false}
              nestedScrollEnabled={true}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            >
              {children}
            </KeyboardAwareScrollView>
          ) : (
            <View
              style={[
                hasFixedSnap ? { flex: 1 } : { flexShrink: 1 },
                { paddingHorizontal: 12, paddingTop: 8, paddingBottom: footer ? 12 : Math.max(insets.bottom + 12, 20) },
                contentContainerStyle,
              ]}
              className="flex-col overflow-hidden w-full"
            >
              {children}
            </View>
          )}
          {footer && (
            <View
              className="pt-3 px-4 border-t border-border/80 bg-card"
              style={{ paddingBottom: keyboardShown ? 8 : Math.max(insets.bottom, 16) }}
            >
              {footer}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export {
  BottomSheet,
  bottomSheetHeaderVariants,
  bottomSheetTitleVariants,
};
