import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, Image, ImageSourcePropType, ViewProps } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '../../lib/utils';
import { User } from 'lucide-react-native';
import { getImageUrl } from '@/src/utils/imageUrl';

export interface AvatarProps extends ViewProps {
  source?: ImageSourcePropType | null;
  fallback?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  imageClassName?: string;
  fallbackClassName?: string;
}

export const Avatar = ({
  source,
  fallback,
  size = 'md',
  className,
  imageClassName,
  fallbackClassName,
  ...props
}: AvatarProps) => {
  const sizeClasses = {
    sm: 'h-8 w-8',
    md: 'h-11 w-11',
    lg: 'h-12 w-12',
    xl: 'h-16 w-16',
  };

  const iconSizes = {
    sm: 16,
    md: 20,
    lg: 24,
    xl: 32,
  };

  const textSizes = {
    sm: 'text-2xs',
    md: 'text-sm',
    lg: 'text-base',
    xl: 'text-xl',
  };

  const [failed, setFailed] = React.useState(false);
  // Server paths such as "uploads/avatars/x.jpg" are relative; make them absolute so iOS
  // does not look for them inside the app bundle.
  const resolvedSource = React.useMemo<ImageSourcePropType | null>(() => {
    if (!source) return null;
    if (typeof source === 'object' && !Array.isArray(source) && 'uri' in source && source.uri) {
      return { ...source, uri: getImageUrl(source.uri) };
    }
    return source;
  }, [source]);
  const sourceKey = resolvedSource && typeof resolvedSource === 'object' && 'uri' in resolvedSource ? resolvedSource.uri : undefined;
  React.useEffect(() => setFailed(false), [sourceKey]);

  return (
    <View
      className={cn(
        'items-center justify-center overflow-hidden rounded-full bg-secondary',
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {resolvedSource && !failed ? (
        <Image
          accessible={false}
          source={resolvedSource}
          onError={() => setFailed(true)}
          className={cn('h-full w-full', imageClassName)}
          accessibilityRole="image"
        />
      ) : fallback ? (
        <Text
          skipTranslate
          className={cn(
            'font-bold uppercase text-secondary-foreground',
            textSizes[size],
            fallbackClassName
          )}
        >
          {fallback.substring(0, 2)}
        </Text>
      ) : (
        <Icon as={User} size={iconSizes[size]} className="text-muted-foreground" />
      )}
    </View>
  );
};
