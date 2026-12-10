import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';

export type UploadableImage = { uri: string; name: string; type: string; size?: number; base64?: string };
type ImageAsset = { uri: string; fileName?: string | null; mimeType?: string | null; fileSize?: number | null; width?: number; height?: number; base64?: string | null };

/** Keeps selected images compact and avoids Base64 allocations on the JS thread unless requested. */
export async function prepareImageForUpload(asset: ImageAsset, options: { maxDimension?: number; quality?: number; prefix?: string; base64?: boolean } = {}): Promise<UploadableImage> {
  const maxDimension = options.maxDimension ?? 1600;
  const quality = options.quality ?? 0.75;
  const safeName = asset.fileName?.replace(/\.[^.]+$/, '') || `${options.prefix ?? 'image'}_${Date.now()}`;
  const width = asset.width || maxDimension;
  const height = asset.height || maxDimension;
  const actions: ImageManipulator.Action[] = Math.max(width, height) > maxDimension ? [{ resize: width >= height ? { width: maxDimension } : { height: maxDimension } }] : [];
  if (Platform.OS === 'web') {
    try {
      const result = await ImageManipulator.manipulateAsync(asset.uri, actions, { compress: quality, format: ImageManipulator.SaveFormat.JPEG, base64: options.base64 ?? false });
      return { uri: result.uri, name: `${safeName}.jpg`, type: 'image/jpeg', base64: result.base64 };
    } catch {
      return { uri: asset.uri, name: asset.fileName || `${safeName}.jpg`, type: asset.mimeType || 'image/jpeg', size: asset.fileSize ?? undefined, base64: asset.base64 || undefined };
    }
  }
  const result = await ImageManipulator.manipulateAsync(asset.uri, actions, { compress: quality, format: ImageManipulator.SaveFormat.JPEG, base64: options.base64 ?? true });
  return { uri: result.uri, name: `${safeName}.jpg`, type: 'image/jpeg', base64: result.base64 };
}
