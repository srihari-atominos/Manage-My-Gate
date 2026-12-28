import React from 'react';
import { Image, type ImageProps } from 'react-native';
import { getImageUrl } from '@/src/utils/imageUrl';

/**
 * Tracks whether an amenity photo failed to load (deleted file, a device-local path saved by an older
 * build, offline...). Resets when the URL changes, so a corrected photo is tried again.
 */
export function useImageFailed(uri?: string | null): [boolean, () => void] {
  const [failedUri, setFailedUri] = React.useState<string | null>(null);
  return [Boolean(uri) && failedUri === uri, () => setFailedUri(uri || null)];
}

type AmenityImageProps = Omit<ImageProps, 'source'> & {
  uri?: string | null;
  className?: string;
  /** Shown when there is no photo or it cannot be loaded. */
  fallback?: React.ReactNode;
};

export function AmenityImage({ uri, fallback = null, onError: onErrorProp, ...rest }: AmenityImageProps) {
  const [failed, onError] = useImageFailed(uri);
  if (!uri || failed) return <>{fallback}</>;
  return <Image accessible={false} resizeMode="cover" {...rest} source={{ uri: getImageUrl(uri) }} onError={(e) => { onError(); onErrorProp?.(e); }} />;
}

export default AmenityImage;
