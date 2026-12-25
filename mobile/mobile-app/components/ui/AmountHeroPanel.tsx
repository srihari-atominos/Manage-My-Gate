import React from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { type LucideIcon, Wallet } from 'lucide-react-native';
import { Text } from './text';
import { Icon } from './icon';
import { BannerArt, type BannerPalette } from '../dashboard/BannerArt';
import { cn } from '@/lib/utils';

/**
 * The panel that carries a screen's headline money figure.
 *
 * It used to be a flat `bg-navy` rectangle, which on a plain white canvas read
 * as a hole punched in the page rather than as an object sitting on it. It now
 * takes the same ink-to-ember wash as the hero banners, so the app's two big
 * dark surfaces speak the same language and both carry the brand accent.
 *
 * The wash is a backdrop — absolutely positioned behind the content, never a
 * sibling in the flow, which would push the figure past the clipped edge.
 */
const PALETTE: BannerPalette = { from: '#171C26', to: '#8A3F0B', accent: '#FFB056' };

export interface AmountHeroPanelProps {
  /** Small uppercase line above the figure, e.g. "Total outstanding dues". */
  label: string;
  /** The figure itself, already formatted. */
  amount: string;
  /** Optional chip in the top-right corner. */
  chipLabel?: string;
  chipIcon?: LucideIcon;
  /** Watermark glyph behind the wash. */
  icon?: LucideIcon;
  /** Anything that belongs under the figure, such as action buttons. */
  children?: React.ReactNode;
  className?: string;
  testID?: string;
}

export const AmountHeroPanel: React.FC<AmountHeroPanelProps> = ({
  label,
  amount,
  chipLabel,
  chipIcon,
  icon = Wallet,
  children,
  className,
  testID,
}) => {
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0 && (width !== size.width || height !== size.height)) {
      setSize({ width, height });
    }
  };

  return (
    <View
      testID={testID}
      onLayout={onLayout}
      className={cn('overflow-hidden rounded-3xl bg-card-ink p-5 shadow-ink', className)}
    >
      {size.width > 0 ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        >
          <BannerArt
            id={`amount-${label}`}
            palette={PALETTE}
            icon={icon}
            width={size.width}
            height={size.height}
          />
        </View>
      ) : null}

      <View className="mb-2 flex-row items-center justify-between gap-2">
        <Text
          numberOfLines={1}
          className="min-w-0 flex-1 text-micro font-bold uppercase tracking-widest text-navy-foreground/75"
        >
          {label}
        </Text>
        {/* The chip takes a pinned dark fill, not a translucent one: the wash
            runs from near-black to ember, and a 15% white pill vanished
            against the bright end of it. */}
        {chipLabel ? (
          <View
            className="shrink-0 flex-row items-center rounded-full px-3 py-1"
            style={{ backgroundColor: 'rgba(14, 15, 17, 0.55)' }}
          >
            {chipIcon ? <Icon as={chipIcon} size={12} className="me-1 shrink-0 text-navy-foreground" /> : null}
            <Text className="text-2xs font-semibold text-navy-foreground">{chipLabel}</Text>
          </View>
        ) : null}
      </View>

      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        className="text-3xl font-extrabold tracking-tight text-navy-foreground"
      >
        {amount}
      </Text>

      {children}
    </View>
  );
};

export default AmountHeroPanel;
