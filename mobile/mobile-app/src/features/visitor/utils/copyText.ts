import { Clipboard, Platform } from 'react-native';

export function copyText(text: string) {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
    navigator.clipboard.writeText(text).catch(() => {});
  } else {
    Clipboard?.setString?.(text);
  }
}
