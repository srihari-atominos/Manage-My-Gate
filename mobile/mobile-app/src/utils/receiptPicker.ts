import { Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';

export type PickedReceipt = {
  uri: string;
  name: string;
  type: string;
  size?: number;
  file?: any;
};

const RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const fromFiles = async (): Promise<PickedReceipt | null> => {
  const r = await DocumentPicker.getDocumentAsync({ type: RECEIPT_TYPES, copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.[0]) return null;
  const a: any = r.assets[0];
  return { uri: a.uri, name: a.name || 'receipt', type: a.mimeType || 'application/octet-stream', size: a.size, file: a.file };
};

const fromGallery = async (): Promise<PickedReceipt | null> => {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.85,
    allowsMultipleSelection: false,
  });
  if (r.canceled || !r.assets?.[0]) return null;
  const a: any = r.assets[0];
  const ext = (a.mimeType || 'image/jpeg').split('/')[1] || 'jpg';
  return {
    uri: a.uri,
    name: a.fileName || `receipt-${Date.now()}.${ext}`,
    type: a.mimeType || 'image/jpeg',
    size: a.fileSize,
    file: a.file,
  };
};

const fromCamera = async (): Promise<PickedReceipt | null> => {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (permission.status !== 'granted') {
    Alert.alert('Camera permission needed', 'Allow camera access to take a photo of the receipt.');
    return null;
  }
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
  if (r.canceled || !r.assets?.[0]) return null;
  const a: any = r.assets[0];
  return {
    uri: a.uri,
    name: a.fileName || `receipt-${Date.now()}.jpg`,
    type: a.mimeType || 'image/jpeg',
    size: a.fileSize,
    file: a.file,
  };
};

export type ReceiptSource = 'camera' | 'gallery' | 'files';

/** The sheet host (components/ui/ReceiptSourceSheet) registers itself here. */
type SheetOpener = (onChoose: (source: ReceiptSource | null) => void) => void;
let sheetOpener: SheetOpener | null = null;
export const registerReceiptSheet = (opener: SheetOpener | null) => {
  sheetOpener = opener;
};

const PICKERS: Record<ReceiptSource, () => Promise<PickedReceipt | null>> = {
  camera: fromCamera,
  gallery: fromGallery,
  files: fromFiles,
};

const chooseSource = (): Promise<ReceiptSource | null> =>
  new Promise((resolve) => {
    if (sheetOpener) return sheetOpener(resolve);
    // Host not mounted (should not happen): fall back to a plain alert.
    Alert.alert('Upload receipt', 'Where is the receipt or payment screenshot?', [
      { text: 'Gallery', onPress: () => resolve('gallery') },
      { text: 'Files', onPress: () => resolve('files') },
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
    ], { cancelable: true, onDismiss: () => resolve(null) });
  });

/**
 * Opens a bottom sheet (Camera / Gallery / Files) on Android and iOS instead of jumping straight to
 * Files. Resolves to null when the user cancels. On web the browser's own file dialog is used.
 */
export const pickReceipt = async (): Promise<PickedReceipt | null> => {
  if (Platform.OS === 'web') return fromFiles();
  const source = await chooseSource();
  if (!source) return null;
  // iOS cannot present a picker while the sheet's modal is still dismissing.
  await new Promise((r) => setTimeout(r, Platform.OS === 'ios' ? 450 : 150));
  try {
    return await PICKERS[source]();
  } catch {
    Alert.alert('Error', 'Unable to select the receipt.');
    return null;
  }
};
