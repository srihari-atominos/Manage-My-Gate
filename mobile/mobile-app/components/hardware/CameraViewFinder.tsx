import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Camera, CameraOff, Zap, ZapOff } from 'lucide-react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { QRScannerOverlay } from './QRScannerOverlay';
import { cn } from '@/lib/utils';
import { brand } from '@/lib/theme/tokens';

export interface CameraViewFinderProps {
  onScan: (data: string) => void;
  instruction?: string;
  isScanning?: boolean;
  enableTorch?: boolean;
  fullscreen?: boolean;
  className?: string;
}

export const CameraViewFinder: React.FC<CameraViewFinderProps> = ({
  onScan,
  instruction = 'Position QR Code within Frame',
  isScanning = true,
  enableTorch,
  fullscreen = false,
  className,
}) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [internalTorchOn, setInternalTorchOn] = useState(false);

  const torchActive = enableTorch !== undefined ? enableTorch : internalTorchOn;

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (scanned || !isScanning || !data) return;
    setScanned(true);
    onScan(data.trim());
    // Cool down for 2.5s before allowing next scan
    setTimeout(() => {
      setScanned(false);
    }, 2500);
  };

  const containerClasses = fullscreen
    ? cn('absolute inset-0 w-full h-full bg-black relative justify-center items-center overflow-hidden', className)
    : cn('h-64 w-full rounded-2xl overflow-hidden bg-black relative justify-center items-center', className);

  // 1. Permission loading state
  if (!permission) {
    return (
      <View className={containerClasses}>
        <Text className="text-xs font-semibold text-white">Initializing camera...</Text>
      </View>
    );
  }

  // 2. Permission not granted state
  if (!permission.granted) {
    return (
      <View className={cn(containerClasses, 'p-4')}>
        <View className="mb-3 h-12 w-12 items-center justify-center rounded-full bg-white/10">
          <CameraOff size={24} color={brand.white} />
        </View>
        <Text className="mb-1 text-center text-base font-bold text-white">
          Camera Permission Needed
        </Text>
        <Text className="mb-4 px-4 text-center text-xs font-medium text-white/70">
          Camera access is needed to scan facility entry QR passes.
        </Text>
        <Button size="sm" variant="default" leftIcon={Camera} onPress={requestPermission}>
          Continue
        </Button>
      </View>
    );
  }

  // 3. Live Native Camera View
  return (
    <View className={containerClasses}>
      <CameraView
        facing="back"
        enableTorch={torchActive}
        barcodeScannerSettings={{
          barcodeTypes: ['qr'],
        }}
        onBarcodeScanned={isScanning && !scanned ? handleBarcodeScanned : undefined}
        style={{ width: '100%', height: '100%' }}
      />
      <QRScannerOverlay instruction={instruction} />

      {/* Compact Flashlight Torch Toggle Overlay (rendered if parent does not pass enableTorch) */}
      {enableTorch === undefined && (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setInternalTorchOn(!internalTorchOn)}
          hitSlop={8}
          accessibilityRole="switch"
          accessibilityState={{ checked: internalTorchOn }}
          className={cn(
            'absolute right-3 top-3 z-30 min-h-9 flex-row items-center gap-1.5 rounded-full px-3',
            internalTorchOn ? 'bg-primary' : 'bg-black/70'
          )}
        >
          {internalTorchOn ? (
            <>
              <Zap size={14} color={brand.navy} fill={brand.navy} strokeWidth={2.5} />
              <Text className="text-micro font-bold uppercase tracking-widest text-primary-foreground">Flash ON</Text>
            </>
          ) : (
            <>
              <ZapOff size={14} color={brand.white} strokeWidth={2.5} />
              <Text className="text-micro font-bold uppercase tracking-widest text-white">Flash OFF</Text>
            </>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

export default CameraViewFinder;

