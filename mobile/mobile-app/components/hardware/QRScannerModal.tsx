import React, { useState, useEffect } from 'react';
import { View, Modal, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/common/Button';
import { TextInput } from '@/components/forms/TextInput';
import { QRScannerOverlay } from './QRScannerOverlay';
import { FlashlightToggle } from './FlashlightToggle';
import { ScanLine, X, CameraOff } from 'lucide-react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand } from '@/lib/theme/tokens';

export interface QRScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onScanCode: (code: string) => void;
  title?: string;
  instruction?: string;
  barcodeTypes?: ('qr' | 'code128' | 'code39')[];
}

/**
 * Standard Hardware QR Scanner Modal Component.
 * Unified camera scanner dialog with viewfinder overlay, torch toggle, and manual input fallback.
 */
export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  visible,
  onClose,
  onScanCode,
  title = 'QR Code Scanner',
  instruction = 'Align QR Code inside Frame',
  barcodeTypes = ['qr', 'code128', 'code39'],
}) => {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (visible) {
      setScanned(false);
      setTorchOn(false);
      setManualCode('');
    }
  }, [visible]);

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (scanned || !data) return;
    setScanned(true);
    onScanCode(data.trim());
    onClose();
  };

  const handleManualScan = () => {
    if (manualCode.trim()) {
      onScanCode(manualCode.trim());
      setManualCode('');
      onClose();
    }
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} animationType="fade" transparent={false} statusBarTranslucent={true} onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* White-on-black is intentional: the whole screen frames the live camera feed. */}
        <View className="flex-1 bg-black" style={{ paddingTop: Math.max(insets.top, 12) + 8 }}>
          {/* Camera-first header */}
          <View className="flex-row items-center justify-between gap-3 px-4 pb-4">
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary">
                <ScanLine size={20} color={brand.navy} />
              </View>
              <View className="min-w-0 flex-1">
                <Text numberOfLines={1} className="text-lg font-bold tracking-tight text-white">{title}</Text>
                <Text numberOfLines={1} className="text-xs font-medium text-white/70">Point camera at the facility pass</Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              className="h-touch w-touch shrink-0 items-center justify-center rounded-full bg-white/15 active:bg-white/25"
              accessibilityRole="button"
              accessibilityLabel="Close scanner"
            >
              <X size={20} color={brand.white} />
            </Pressable>
          </View>

          {/* Full-width live viewfinder */}
          <View className="relative mx-4 mb-4 flex-1 items-center justify-center overflow-hidden rounded-3xl bg-white/5">
            {!permission ? (
              <Text className="text-xs font-medium text-white">Checking camera status...</Text>
            ) : !permission.granted ? (
              <View className="items-center justify-center gap-2 p-6">
                <View className="mb-1 h-14 w-14 items-center justify-center rounded-full bg-white/10">
                  <CameraOff size={28} color={brand.white} />
                </View>
                <Text className="text-center text-base font-bold text-white">Camera Access Needed</Text>
                <Text className="px-4 text-center text-xs font-medium text-white/70">
                  Camera access is needed to scan and verify QR codes or barcodes.
                </Text>
                <Button variant="default" size="sm" onPress={requestPermission} className="mt-2">
                  Continue
                </Button>
              </View>
            ) : (
              <>
                <CameraView
                  facing="back"
                  enableTorch={torchOn}
                  barcodeScannerSettings={{
                    barcodeTypes,
                  }}
                  onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
                  style={{ width: '100%', height: '100%' }}
                />

                {/* Reusable Viewfinder Overlay */}
                <QRScannerOverlay instruction={instruction} />

                {/* Torch Control Button */}
                <View className="absolute top-3 end-3 z-10">
                  <FlashlightToggle isOn={torchOn} onToggle={() => setTorchOn(!torchOn)} />
                </View>
              </>
            )}
          </View>

          {/* Manual fallback stays outside the camera frame and above the keyboard. */}
          <View
            className="gap-2 rounded-t-3xl bg-popover px-4 pt-4"
            style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
          >
            <Text className="text-xs font-semibold text-muted-foreground">Having trouble scanning?</Text>
            <View className="flex-row items-center gap-2">
              <View className="min-w-0 flex-1">
                <TextInput
                  accessibilityLabel={"Pass or reference code"}
                  value={manualCode}
                  onChangeText={setManualCode}
                  placeholder="Or enter pass/ref code..."
                  autoCapitalize="characters"
                />
              </View>
              <Button
                variant="default"
                onPress={handleManualScan}
                disabled={!manualCode.trim()}
                className="px-4"
                accessibilityRole="button"
                accessibilityLabel="Verify code manually"
              >
                Verify
              </Button>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default QRScannerModal;
