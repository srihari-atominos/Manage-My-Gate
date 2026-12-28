import React from 'react';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import { View, TouchableOpacity, Image, Alert, Platform, ActivityIndicator } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { UploadCloud, X } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { SECONDARY_CATEGORIES, STATUS_OPTIONS } from '../../../constants/amenityCatalogPresets';
import { generateFacilityCode, amenityManagementService } from '../../../services/amenityManagementService';
import { getImageUrl } from '@/src/utils/imageUrl';
import { prepareImageForUpload } from '@/src/utils/imageUpload';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
import { useFormErrorFocus } from '@/src/hooks/useFormErrorFocus';
export interface BasicFacilityInfoData {
  name: string;
  code: string;
  category: string;
  location: string;
  status: 'active' | 'inactive' | 'draft';
  imageUrl?: string;
  description?: string;
}

export interface BasicFacilityInfoStepProps {
  data: BasicFacilityInfoData;
  onChange: (data: BasicFacilityInfoData) => void;
  errors?: Partial<Record<keyof BasicFacilityInfoData, string>>;
  errorFocusTrigger?: number;
}

export const BasicFacilityInfoStep: React.FC<BasicFacilityInfoStepProps> = ({
  data,
  onChange,
  errors = {},
  errorFocusTrigger = 0,
}) => {
  const { scrollViewRef, setFieldRef, setInputRef, focusFirstError } = useFormErrorFocus();

  React.useEffect(() => {
    if (errorFocusTrigger > 0) {
      focusFirstError(errors as Record<string, unknown>, ['name', 'category', 'location']);
    }
  }, [errorFocusTrigger]);
  // A photo is uploaded as soon as it is picked; only the returned server URL is stored in the form.
  // Saving the picker's own uri (file://, content://, blob:) would show the photo on this device only.
  const [previewUri, setPreviewUri] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const dataRef = React.useRef(data);
  dataRef.current = data;

  const uploadPickedImage = async (image: { uri: string; name?: string; type?: string; file?: any }) => {
    setPreviewUri(image.uri);
    setUploading(true);
    try {
      const url = await amenityManagementService.uploadFacilityImage(image);
      onChange({ ...dataRef.current, imageUrl: url });
      setPreviewUri(null);
    } catch (err: any) {
      setPreviewUri(null);
      Alert.alert(
        'Photo upload failed',
        err?.response?.data?.message || err?.message || 'Could not upload the photo. Check your connection and try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  const updateField = (field: keyof BasicFacilityInfoData, val: any) => {
    onChange({
      ...data,
      [field]: val,
    });
  };

  const handleNameChange = (nameText: string) => {
    const isAutoCode =
      !data.code ||
      data.code.startsWith('FAC-') ||
      data.code.startsWith('FACILITY-') ||
      data.code.startsWith('SHARED-') ||
      data.code.startsWith('EXCLUSIVE-') ||
      data.code.startsWith('EVENT-') ||
      data.code.startsWith('ROOM-') ||
      data.code.startsWith('INVENTORY-');
    onChange({
      ...data,
      name: nameText,
      code: isAutoCode ? generateFacilityCode(nameText || 'FACILITY') : data.code,
    });
  };

  const pickFromWeb = () => {
    if (typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,image/jpg';
    input.onchange = async (e: any) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      await uploadPickedImage({ uri: URL.createObjectURL(file), name: file.name, type: file.type, file });
    };
    input.click();
  };

  const handlePickImage = async () => {
    if (Platform.OS === 'web') {
      pickFromWeb();
      return;
    }

    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert(
          'Permission Denied',
          'Permission to access media library is required to select images.'
        );
        return;
      }

      if (!(await confirmPickerDisclosure('photo'))) return;

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions?.Images || ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const image = await prepareImageForUpload(result.assets[0], { maxDimension: 1440, quality: 0.72, prefix: 'facility' });
        await uploadPickedImage({ uri: image.uri, name: image.name, type: image.type });
      }
    } catch (err: any) {
      console.warn('[BasicFacilityInfoStep] launchImageLibraryAsync failed, falling back to document picker:', err);
      // Fallback to DocumentPicker if ImagePicker fails on device/web
      try {
        const docResult = await DocumentPicker.getDocumentAsync({
          type: ['image/*'],
          copyToCacheDirectory: true,
        });
        if (!docResult.canceled && docResult.assets && docResult.assets.length > 0) {
          const picked = docResult.assets[0];
          await uploadPickedImage({ uri: picked.uri, name: picked.name, type: picked.mimeType || 'image/jpeg' });
          return;
        }
      } catch (fallbackErr: any) {
        Alert.alert('Image Picker Error', err?.message || 'Failed to select image.');
      }
    }
  };

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      ref={scrollViewRef}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 gap-4 pb-8"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View className="gap-1">
        <Text variant="large" className="text-lg font-bold tracking-tight text-foreground">
          Facility Details & Location
        </Text>
        <Text variant="muted" className="text-xs">
          Enter facility identification, zone location, and upload a cover photo.
        </Text>
      </View>

      {/* 1. TOP: General Facility Information */}
      <View className="rounded-3xl bg-card border border-border/60 p-4 shadow-sm gap-4">
        <Text className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          General Specifications
        </Text>

        <View ref={setFieldRef('name')} collapsable={false} className="gap-1">
          <TextInput
            ref={setInputRef('name')}
            label="Amenity Facility Name *"
            placeholder="e.g. Olympic Swimming Pool, Tennis Court #1"
            value={data.name}
            onChangeText={handleNameChange}
            error={errors.name}
          />
        </View>

        <View className="flex-row gap-3">
          <View ref={setFieldRef('category')} collapsable={false} className="flex-1">
            <DropdownSelect
              label="Category Tag"
              options={SECONDARY_CATEGORIES}
              value={data.category}
              onValueChange={(val) => updateField('category', val)}
            />
          </View>
          <View className="flex-1">
            <DropdownSelect
              label="Status *"
              options={STATUS_OPTIONS}
              value={data.status}
              onValueChange={(val) => updateField('status', val)}
            />
          </View>
        </View>

        <View ref={setFieldRef('location')} collapsable={false}>
          <TextInput
            ref={setInputRef('location')}
            label="Location / Zone *"
            placeholder="e.g. Clubhouse West Wing, Block B"
            value={data.location}
            onChangeText={(val) => updateField('location', val)}
            error={errors.location}
          />
        </View>

        <TextInput
          label="Description & House Rules (Optional)"
          placeholder="Specify operating guidelines, attire requirements, age restrictions..."
          multiline
          numberOfLines={3}
          value={data.description || ''}
          onChangeText={(val) => updateField('description', val)}
        />
      </View>

      {/* 2. BOTTOM: Facility Cover Photo Dropzone */}
      <View className="rounded-3xl bg-card border border-border/60 p-4 shadow-sm gap-3">
        <Text className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Facility Cover Photo (Optional)
        </Text>

        {data.imageUrl || previewUri ? (
          <View className="h-40 w-full rounded-xl bg-muted relative overflow-hidden">
            <Image
              accessible accessibilityLabel="Facility photo preview"
              source={{ uri: previewUri || getImageUrl(data.imageUrl) }}
              className="w-full h-full"
              resizeMode="cover"
            />
            <View className="absolute inset-0 bg-navy/20 items-center justify-center">
              {uploading ? (
                <View className="bg-navy/70 px-4 min-h-touch rounded-full flex-row items-center gap-2" accessibilityLiveRegion="polite">
                  <ActivityIndicator color="#FFFFFF" size="small" />
                  <Text className="text-white text-xs font-bold">Uploading...</Text>
                </View>
              ) : (
              <TouchableOpacity
                onPress={handlePickImage}
                activeOpacity={0.8}
                className="bg-navy/70 px-4 min-h-touch rounded-full flex-row items-center gap-2"
                accessibilityRole="button"
                accessibilityLabel="Change photo"
              >
                <Icon as={UploadCloud} size={14} className="text-white" />
                <Text className="text-white text-xs font-bold">Change Photo</Text>
              </TouchableOpacity>
              )}
            </View>

            <Button
              variant="destructive"
              size="icon"
              onPress={() => { setPreviewUri(null); updateField('imageUrl', ''); }}
              disabled={uploading}
              className="absolute top-2 end-2 w-9 rounded-full z-10"
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Remove photo"
            >
              <Icon as={X} size={14} className="text-destructive-foreground" />
            </Button>
          </View>
        ) : (
          <TouchableOpacity
            onPress={handlePickImage}
            activeOpacity={0.7}
            className="h-40 w-full rounded-xl border border-dashed border-primary/40 bg-primary/5 items-center justify-center p-3 overflow-hidden active:bg-primary/10"
            accessibilityRole="button"
            accessibilityLabel="Upload facility cover photo"
          >
            <View className="items-center justify-center">
              <View className="w-11 h-11 rounded-full bg-primary/10 items-center justify-center mb-2">
                <Icon as={UploadCloud} size={22} className="text-primary" />
              </View>
              <Text className="text-sm font-semibold text-foreground text-center">
                Tap to upload photo or <Text className="text-primary-ink font-bold">browse</Text>
              </Text>
              <Text className="text-2xs text-muted-foreground mt-0.5">
                JPG, PNG supported (Displayed on resident card)
              </Text>
            </View>
          </TouchableOpacity>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
};

export default BasicFacilityInfoStep;
