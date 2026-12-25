import React from 'react';
import { View, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Building2, type LucideIcon } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { BannerArt } from '@/components/dashboard/BannerArt';
import { useResponsive } from '@/lib/theme/responsive';

/**
 * The banner that sits at the top of a feature hub (billing, complaints,
 * notices, directory, staff).
 *
 * Every hub used to ship its own baked-in illustration, each in a different
 * colour world. They now share this one treatment — the ink card surface, a
 * real photograph behind a directional scrim, and live, translatable text —
 * so moving between hubs feels like staying inside the same app, and the
 * titles can be localised.
 */

/** The bundled photography is 1600x732. */
const BANNER_RATIO = 732 / 1600;

/** Matches the hero carousel: one ink + brand-orange world for every banner. */
const BANNER_PALETTE = { from: '#14161A', to: '#1E232B', accent: '#FF8A24' };

export interface FeatureBannerCardProps {
  /** `require()`d banner photograph. */
  image: any;
  /** Already-translated hub name. */
  title: string;
  /** Already-translated supporting line. */
  subtitle?: string;
  /** Module glyph, shown in the corner chip. */
  icon?: LucideIcon;
  /** Stable id, used for the SVG gradient fragment ids. */
  id: string;
  onPress?: () => void;
  className?: string;
}

export const FeatureBannerCard: React.FC<FeatureBannerCardProps> = ({
  image,
  title,
  subtitle,
  icon,
  id,
  onPress,
  className,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const { gutter, isTablet } = useResponsive();
  const [imageFailed, setImageFailed] = React.useState(false);

  const cardWidth = Math.max(
    0,
    isTablet ? windowWidth - gutter * 2 : Math.min(windowWidth - gutter * 2, 560)
  );
  const cardHeight = Math.round(cardWidth * BANNER_RATIO);

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={title}
      style={{ width: cardWidth, alignSelf: 'center' }}
      className={className}>
      <View
        style={{ height: cardHeight }}
        className="w-full overflow-hidden rounded-3xl bg-card-ink shadow-ink">
        {/* Drawn ink art sits under the photo, so a slow or missing image never
            leaves a bare rectangle. */}
        <BannerArt
          id={id}
          palette={BANNER_PALETTE}
          icon={icon ?? Building2}
          width={cardWidth}
          height={cardHeight}
        />
        {!imageFailed ? (
          <Image
            source={image}
            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
            resizeMode="cover"
            fadeDuration={0}
            onError={() => setImageFailed(true)}
            accessible={false}
          />
        ) : null}
        {!imageFailed ? (
          <View
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            pointerEvents="none">
            <BannerArt
              id={id}
              variant="scrim"
              palette={BANNER_PALETTE}
              icon={icon ?? Building2}
              width={cardWidth}
              height={cardHeight}
            />
          </View>
        ) : null}

        <View pointerEvents="none" className="absolute inset-0 justify-between p-5">
          <View className="flex-row items-start justify-between">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-white/20">
              {icon ? <Icon as={icon} size={22} className="text-white" /> : null}
            </View>
            <View className="rounded-full bg-white/20 px-3 py-1">
              <Text className="font-bold text-micro uppercase tracking-widest text-white">
                NAHOM
              </Text>
            </View>
          </View>
          <View className="gap-1">
            <Text numberOfLines={1} className="font-extrabold text-xl tracking-tight text-white">
              {title}
            </Text>
            {subtitle ? (
              <Text numberOfLines={2} className="font-medium text-xs leading-4 text-white/85">
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default FeatureBannerCard;
