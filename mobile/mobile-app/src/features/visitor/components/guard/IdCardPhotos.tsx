import React, { useState } from 'react';
import { Alert, Image, Platform, Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Images, Trash2 } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import type { CardPhoto } from '@/src/features/visitor/utils/walkInTypes';
import { useTranslation } from '@/src/utils/i18n';
import { prepareImageForUpload } from '@/src/utils/imageUpload';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import { VisitorCameraCaptureModal } from './VisitorCameraCaptureModal';

type Side = 'front' | 'back';

interface IdCardPhotosProps {
  front: CardPhoto | null;
  back: CardPhoto | null;
  onChange: (side: Side, photo: CardPhoto | null) => void;
  disabled?: boolean;
}

/** Both sides of an Aadhaar card, each optional. Tap a side to photograph it; tap again to retake. */
export function IdCardPhotos({ front, back, onChange, disabled }: IdCardPhotosProps) {
  const { t } = useTranslation();
  const [camera, setCamera] = useState<Side | null>(null);

  const fromGallery = async (side: Side) => {
    try {
      if (Platform.OS !== 'web' && !(await confirmPickerDisclosure('photo'))) return;
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (result.canceled || !result.assets?.[0]) return;
      const { uri, name, type } = await prepareImageForUpload(result.assets[0], {
        maxDimension: 1280,
        quality: 0.75,
        prefix: `aadhaar_${side}`,
        base64: false,
      });
      onChange(side, { uri, name, type });
    } catch {
      Alert.alert(t('error', 'Error'), t('photo_process_failed', 'Could not process photo. Please try again.'));
    }
  };

  const tile = (side: Side, photo: CardPhoto | null, label: string) => (
    <View className="flex-1 gap-1">
      <Pressable
        onPress={() => setCamera(side)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${photo ? t('retake', 'Retake') : t('take_photo', 'Take Photo')}`}
        className={cn(
          'h-32 items-center justify-center gap-1 overflow-hidden rounded-2xl border bg-card active:bg-muted',
          photo ? 'border-success' : 'border-dashed border-input'
        )}
      >
        {photo ? (
          <Image accessible={false} source={{ uri: photo.uri }} className="h-full w-full" resizeMode="cover" />
        ) : (
          <Icon as={Camera} size={28} className="text-primary-ink" />
        )}
      </Pressable>
      <Text skipTranslate className="text-center text-sm leading-6 font-semibold text-foreground">{label}</Text>
      <Pressable
        onPress={() => (photo ? onChange(side, null) : fromGallery(side))}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${photo ? t('remove', 'Remove') : t('gate_gallery', 'Gallery')}`}
        className="min-h-12 flex-row items-center justify-center gap-2 rounded-full active:bg-muted"
      >
        <Icon as={photo ? Trash2 : Images} size={18} className="text-muted-foreground" />
        <Text skipTranslate className="text-sm leading-6 font-medium text-muted-foreground">
          {photo ? t('remove', 'Remove') : t('gate_gallery', 'Gallery')}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <View className="gap-2">
      <Text skipTranslate className="text-sm leading-6 font-semibold text-foreground">
        {t('gate_aadhaar_card_optional', 'Aadhaar card (optional)')}
      </Text>
      <View className="flex-row gap-3">
        {tile('front', front, t('gate_card_front', 'Front side'))}
        {tile('back', back, t('gate_card_back', 'Back side'))}
      </View>
      <VisitorCameraCaptureModal
        subject="card"
        visible={camera !== null}
        onClose={() => setCamera(null)}
        onCaptured={(photo) => camera && onChange(camera, photo)}
      />
    </View>
  );
}
