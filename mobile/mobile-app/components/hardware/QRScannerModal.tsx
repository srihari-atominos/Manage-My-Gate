import React, { useEffect, useRef, useState } from 'react';
import { useKeyboard } from '@/components/layout/useKeyboard';
import { View, Modal, Pressable, KeyboardAvoidingView, Platform, useWindowDimensions } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  FadeIn,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Check, CameraOff, X, Zap, ZapOff } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { ActionButton } from '@/components/ui/ActionButton';
import { brand } from '@/lib/theme/tokens';
import { GlassIconButton } from './GlassIconButton';

export type ScannerCodeType =
  | 'qr'
  | 'code128'
  | 'code39'
  | 'ean13'
  | 'ean8'
  | 'pdf417'
  | 'upc_a'
  | 'upc_e';

export interface QRScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onScanCode: (code: string) => void;
  title?: string;
  instruction?: string;
  barcodeTypes?: ScannerCodeType[];
  /** Window shape the scanner opens with. The guard can switch it at any time. */
  initialMode?: 'qr' | 'barcode';
}

const SUCCESS = '#22C55E';
const MASK = 'rgba(4, 8, 18, 0.66)';
const CORNER = 34;
const CORNER_W = 4;

function roundedRectPath(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

/**
 * Full-screen pass scanner: edge-to-edge camera, a cut-out scan window with glowing corner
 * brackets and a sweeping laser, a QR / Barcode window switch, and a manual-code fallback.
 */
export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  visible,
  onClose,
  onScanCode,
  title = 'Scan Pass',
  instruction = 'Hold the code inside the frame',
  barcodeTypes = ['qr'],
  initialMode = 'qr',
}) => {
  const insets = useSafeAreaInsets();
  const { width: sw, height: sh } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const manualInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  // Android: this full-screen modal draws under the status bar, so its window does not shrink
  // when the keyboard opens and the code box would sit behind the keyboard. Measure the modal
  // and lift the panel by the keyboard height only when the window did not resize itself.
  const { keyboardShown, keyboardHeight } = useKeyboard();
  const [modalHeight, setModalHeight] = useState<number | null>(null);
  const androidKeyboardLift =
    Platform.OS === 'android' && keyboardShown && keyboardHeight > 0 && modalHeight !== null && modalHeight >= sh - 40
      ? keyboardHeight
      : 0;

  // autoFocus is unreliable inside an entering animation on Android; focus once the panel is in.
  useEffect(() => {
    if (!manualOpen) return;
    const id = setTimeout(() => manualInputRef.current?.focus(), 250);
    return () => clearTimeout(id);
  }, [manualOpen]);
  // QR-only by default; the QR / Barcode switch appears only when a caller asks for barcodes too.
  const allowsBarcodes = barcodeTypes.some((type) => type !== 'qr');
  const [mode, setMode] = useState<'qr' | 'barcode'>(allowsBarcodes ? initialMode : 'qr');

  useEffect(() => {
    if (visible) {
      setScanned(false);
      setTorchOn(false);
      setManualOpen(false);
      setManualCode('');
      setMode(allowsBarcodes ? initialMode : 'qr');
    }
  }, [visible, initialMode, allowsBarcodes]);

  // Scan window geometry.
  const frameW = mode === 'qr' ? Math.min(sw - 96, 280) : Math.min(sw - 48, 340);
  const frameH = mode === 'qr' ? frameW : 150;
  const frameX = (sw - frameW) / 2;
  const frameY = Math.max(insets.top + 150, (sh - frameH) / 2 - 40);

  // Breathing corners + sweeping laser.
  const breathe = useSharedValue(1);
  const sweep = useSharedValue(0);
  const pop = useSharedValue(1);
  useEffect(() => {
    if (!visible || reduceMotion) {
      breathe.value = 1;
      sweep.value = 0.5;
      return;
    }
    breathe.value = withRepeat(
      withSequence(withTiming(1.035, { duration: 900, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) })),
      -1
    );
    sweep.value = 0;
    sweep.value = withRepeat(withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.cubic) }), -1, true);
  }, [visible, reduceMotion, mode, breathe, sweep]);

  const cornersStyle = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value * pop.value }] }));
  const laserStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sweep.value * (frameH - 48) }] }));

  const finishWith = (code: string) => {
    setScanned(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    pop.value = withSequence(withSpring(1.08, { damping: 8, stiffness: 260 }), withSpring(1));
    // Let the green "scanned" state register before handing the code back.
    setTimeout(() => {
      onScanCode(code);
      onClose();
    }, 450);
  };

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (scanned || !data?.trim()) return;
    finishWith(data.trim());
  };

  const handleManualScan = () => {
    const code = manualCode.trim();
    if (!code) return;
    onScanCode(code);
    setManualCode('');
    onClose();
  };

  const accent = scanned ? SUCCESS : brand.orange;
  const corner = (pos: 'tl' | 'tr' | 'bl' | 'br') => {
    const top = pos[0] === 't';
    const left = pos[1] === 'l';
    return (
      <View
        key={pos}
        style={{
          position: 'absolute',
          width: CORNER,
          height: CORNER,
          [top ? 'top' : 'bottom']: -2,
          [left ? 'left' : 'right']: -2,
          borderColor: accent,
          borderTopWidth: top ? CORNER_W : 0,
          borderBottomWidth: top ? 0 : CORNER_W,
          borderLeftWidth: left ? CORNER_W : 0,
          borderRightWidth: left ? 0 : CORNER_W,
          borderTopLeftRadius: pos === 'tl' ? 22 : 0,
          borderTopRightRadius: pos === 'tr' ? 22 : 0,
          borderBottomLeftRadius: pos === 'bl' ? 22 : 0,
          borderBottomRightRadius: pos === 'br' ? 22 : 0,
          shadowColor: accent,
          shadowOpacity: 0.9,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 0 },
        }}
      />
    );
  };

  const renderCamera = () => {
    if (!permission) {
      return (
        <View className="flex-1 items-center justify-center">
          <Text className="text-xs font-medium text-white/70">Starting camera…</Text>
        </View>
      );
    }
    if (!permission.granted) {
      return (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <View className="mb-1 h-16 w-16 items-center justify-center rounded-full bg-white/10">
            <CameraOff size={28} color={brand.white} />
          </View>
          <Text className="text-center text-lg font-bold text-white">Camera access needed</Text>
          <Text className="text-center text-xs font-medium text-white/70">
            Allow the camera to scan visitor passes, QR codes and barcodes.
          </Text>
          <ActionButton label="Allow Camera" intent="primary" size="md" onPress={requestPermission} className="mt-2 px-8" />
        </View>
      );
    }
    return (
      <>
        <CameraView
          facing="back"
          enableTorch={torchOn}
          barcodeScannerSettings={{ barcodeTypes }}
          onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
        />

        {/* Dimmed surround with a clear, rounded scan window. */}
        <Svg width={sw} height={sh} style={{ position: 'absolute', top: 0, left: 0 }} pointerEvents="none">
          <Path
            d={`M0 0H${sw}V${sh}H0Z ${roundedRectPath(frameX, frameY, frameW, frameH, 22)}`}
            fill={MASK}
            fillRule="evenodd"
          />
        </Svg>

        {/* Scan window: corners, laser, success tick. */}
        <Animated.View
          key={mode}
          entering={reduceMotion ? undefined : ZoomIn.duration(220)}
          pointerEvents="none"
          style={[{ position: 'absolute', left: frameX, top: frameY, width: frameW, height: frameH }, cornersStyle]}
        >
          {(['tl', 'tr', 'bl', 'br'] as const).map(corner)}

          {!scanned ? (
            <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', borderRadius: 22 }}>
              <Animated.View style={[{ position: 'absolute', left: 10, right: 10, top: 0, height: 48 }, laserStyle]}>
                <Svg width="100%" height={48}>
                  <Defs>
                    <LinearGradient id="trail" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={brand.orange} stopOpacity="0" />
                      <Stop offset="1" stopColor={brand.orange} stopOpacity="0.32" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="100%" height="46" fill="url(#trail)" />
                  <Rect x="0" y="45" width="100%" height="2.5" rx="1.25" fill={brand.orange} />
                </Svg>
              </Animated.View>
            </View>
          ) : (
            <Animated.View entering={ZoomIn.springify()} className="flex-1 items-center justify-center">
              <View className="h-16 w-16 items-center justify-center rounded-full" style={{ backgroundColor: SUCCESS }}>
                <Check size={34} color="#FFFFFF" strokeWidth={3.5} />
              </View>
            </Animated.View>
          )}
        </Animated.View>

        {/* Instruction under the window. */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: frameY + frameH + 22 }} className="items-center gap-2 px-8">
          <Text className="text-center text-base font-bold text-white">
            {scanned ? 'Scanned' : instruction}
          </Text>
          {!scanned ? (
            <View className="flex-row items-center gap-2">
              <View className="h-2 w-2 rounded-full" style={{ backgroundColor: SUCCESS }} />
              <Text className="text-xs font-semibold text-white/70">
                {mode === 'qr' ? 'Looking for a QR code' : 'Looking for a barcode'}
              </Text>
            </View>
          ) : null}
        </View>
      </>
    );
  };

  return (
    <Modal
      supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
        onLayout={(e) => setModalHeight(e.nativeEvent.layout.height)}
      >
        {/* Dark-on-camera styling is intentional: the whole screen frames the live feed. */}
        <View className="flex-1 bg-black">
          {renderCamera()}

          {/* Header */}
          <View className="absolute inset-x-0 top-0 px-4" style={{ paddingTop: Math.max(insets.top, 12) + 6 }}>
            <View className="flex-row items-center justify-between gap-3">
              <GlassIconButton onPress={onClose} label="Close scanner">
                <X size={20} color={brand.white} />
              </GlassIconButton>
              <View className="min-w-0 flex-1 items-center">
                <Text numberOfLines={1} className="text-base font-bold tracking-tight text-white">{title}</Text>
                <Text numberOfLines={1} className="text-2xs font-semibold uppercase tracking-widest text-white/60">
                  {allowsBarcodes ? 'Code scanner' : 'QR scanner'}
                </Text>
              </View>
              {permission?.granted ? (
                <GlassIconButton onPress={() => setTorchOn((v) => !v)} label="Toggle flashlight" active={torchOn}>
                  {torchOn ? <Zap size={18} color={brand.navy} fill={brand.navy} /> : <ZapOff size={18} color={brand.white} />}
                </GlassIconButton>
              ) : (
                <View className="h-11 w-11" />
              )}
            </View>

            {/* QR / Barcode window switch (only for scanners that read barcodes) */}
            {permission?.granted && allowsBarcodes ? (
              <View className="mt-4 items-center">
                <View className="flex-row overflow-hidden rounded-full border border-white/15 p-1">
                  <BlurView intensity={40} tint="dark" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
                  {(['qr', 'barcode'] as const).map((m) => {
                    const on = mode === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setMode(m);
                        }}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: on }}
                        className="h-9 min-w-[6.5rem] items-center justify-center rounded-full px-4"
                        style={on ? { backgroundColor: brand.white } : undefined}
                      >
                        <Text className="text-xs font-bold" style={{ color: on ? brand.navy : 'rgba(255,255,255,0.8)' }}>
                          {m === 'qr' ? 'QR Code' : 'Barcode'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>

          {/* Bottom: manual code fallback */}
          {permission?.granted ? (
            <View
              className="absolute inset-x-0 bottom-0 px-4"
              style={{ paddingBottom: androidKeyboardLift ? androidKeyboardLift + 12 : Math.max(insets.bottom, 16) + 8 }}
            >
              {manualOpen ? (
                <Animated.View entering={FadeIn.duration(180)} className="gap-3 overflow-hidden rounded-3xl bg-popover p-4">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-sm font-bold text-foreground">Enter the code</Text>
                    <Pressable onPress={() => setManualOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back to camera">
                      <Text className="text-xs font-bold text-primary-ink">Use Camera</Text>
                    </Pressable>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <View className="min-w-0 flex-1">
                      <TextInput
                        ref={manualInputRef}
                        accessibilityLabel="Pass or reference code"
                        value={manualCode}
                        onChangeText={setManualCode}
                        placeholder="Pass / PIN / reference"
                        autoCapitalize="characters"
                        autoFocus
                        returnKeyType="go"
                        onSubmitEditing={handleManualScan}
                      />
                    </View>
                    <ActionButton label="Verify" intent="primary" size="md" disabled={!manualCode.trim()} onPress={handleManualScan} />
                  </View>
                </Animated.View>
              ) : (
                <View className="items-center">
                  <Pressable
                    onPress={() => setManualOpen(true)}
                    accessibilityRole="button"
                    className="h-12 items-center justify-center overflow-hidden rounded-full border border-white/20 px-6 active:opacity-80"
                  >
                    <BlurView intensity={40} tint="dark" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
                    <Text className="text-sm font-bold text-white">Type code instead</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default QRScannerModal;
