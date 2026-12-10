import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { ScanLine, Barcode, QrCode } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { cn } from '../../lib/utils';
import { brand } from '@/lib/theme/tokens';

export interface QRScannerOverlayProps {
  instruction?: string;
  mode?: 'barcode' | 'qr';
  frameWidth?: number;
  frameHeight?: number;
  className?: string;
}

export const QRScannerOverlay: React.FC<QRScannerOverlayProps> = ({
  instruction = 'Align QR Code / Pass within frame',
  mode = 'qr',
  frameWidth: customWidth,
  frameHeight: customHeight,
  className,
}) => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  // Barcode dimensions fit wide 1D barcodes and 2D QR passes cleanly
  const maxSquare = Math.min(screenWidth - 48, screenHeight * 0.42, 300);
  const frameWidth = customWidth || (mode === 'barcode' ? Math.min(screenWidth - 48, 320) : maxSquare);
  const frameHeight = customHeight || (mode === 'barcode' ? 160 : maxSquare);

  const reduceMotion = useReducedMotion();
  const scanLineOffset = useSharedValue(0);

  React.useEffect(() => {
    if (reduceMotion) {
      // Park the guide line mid-frame instead of sweeping.
      scanLineOffset.value = frameHeight / 2;
      return;
    }
    scanLineOffset.value = withRepeat(
      withSequence(
        withTiming(frameHeight - 12, { duration: 1600 }),
        withTiming(6, { duration: 1600 })
      ),
      -1
    );
  }, [frameHeight, reduceMotion]);

  const scanLineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanLineOffset.value }],
  }));

  // White-on-dark is intentional here: this HUD sits over the live camera feed.
  return (
    <View className={cn('absolute inset-0 flex-col', className)} style={{ pointerEvents: 'box-none' }}>
      {/* Top Dimmed Letterbox */}
      <View className="flex-1 items-center justify-end bg-black/60 px-6 pb-5">
        <View className="flex-row items-center gap-2 rounded-full bg-black/70 px-4 py-2">
          {mode === 'barcode' ? (
            <Barcode size={16} color={brand.orange} />
          ) : (
            <QrCode size={16} color={brand.orange} />
          )}
          <Text className="text-micro font-bold uppercase tracking-widest text-white">
            {mode === 'barcode' ? 'Barcode Scanner Active' : 'QR Scanner Active'}
          </Text>
        </View>
      </View>

      {/* Center Row: Left Dimmed Mask | clear aperture | Right Dimmed Mask */}
      <View className="shrink-0 flex-row items-center justify-center" style={{ height: frameHeight }}>
        <View className="h-full flex-1 bg-black/60" />

        {/* Clear scanner window (no tint over the camera feed) */}
        <View
          style={{ width: frameWidth, height: frameHeight }}
          className="relative overflow-hidden rounded-2xl border border-white/20 bg-transparent"
        >
          {/* Corner guides */}
          <View className="absolute left-0 top-0 h-7 w-7 rounded-tl-2xl border-l-4 border-t-4 border-primary" />
          <View className="absolute right-0 top-0 h-7 w-7 rounded-tr-2xl border-r-4 border-t-4 border-primary" />
          <View className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-2xl border-b-4 border-l-4 border-primary" />
          <View className="absolute bottom-0 right-0 h-7 w-7 rounded-br-2xl border-b-4 border-r-4 border-primary" />

          {/* Centre alignment crosshair */}
          <View className="pointer-events-none absolute inset-0 items-center justify-center opacity-50">
            <View className="h-0.5 w-6 bg-white" />
            <View className="absolute h-6 w-0.5 bg-white" />
          </View>

          {/* Scan line */}
          <Animated.View
            style={scanLineStyle}
            className="absolute left-2 right-2 h-0.5 rounded-full bg-primary"
          />
        </View>

        <View className="h-full flex-1 bg-black/60" />
      </View>

      {/* Bottom Dimmed Letterbox with Instructions */}
      <View className="flex-1 items-center justify-start gap-3 bg-black/60 px-6 pt-5">
        <Text className="text-center text-xs font-semibold text-white">
          {instruction}
        </Text>

        <View className="flex-row items-center gap-2 rounded-full bg-black/70 px-4 py-2">
          <ScanLine size={14} color={brand.orange} />
          <Text className="text-micro font-bold uppercase tracking-widest text-white">
            Auto-Detect QR / Barcode
          </Text>
        </View>
      </View>
    </View>
  );
};
