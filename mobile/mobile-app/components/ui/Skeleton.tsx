/**
 * Skeleton — the single loading placeholder for the whole app.
 *
 * One primitive (`Skeleton`) plus a small set of layout presets built from it.
 * A screen that is fetching renders the preset whose shape matches the content
 * it is about to show, so the page does not jump when the data lands.
 *
 * Colour comes entirely from the theme (`bg-muted`, `border-border`), so it
 * follows light/dark mode and any theme change automatically. The pulse runs on
 * the UI thread (opacity only) and is disabled when the OS asks for reduced
 * motion. Every block inside one preset shares a single pulse clock, so a page
 * breathes as one surface instead of a dozen loose rectangles.
 *
 * Usage:
 *   if (loading) return <SkeletonList count={6} />;
 *   <Skeleton variant="text" width="60%" />
 */
import { cn } from '../../lib/utils';
import { cva } from 'class-variance-authority';
import * as React from 'react';
import { View, type ViewProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

/** One pulse cycle half-period. 800ms out, 800ms back. */
const PULSE_DURATION = 800;
const PULSE_MIN_OPACITY = 0.4;

/**
 * Lets every block under one preset breathe off the same clock. `Skeleton`
 * falls back to its own clock when it is used on its own.
 */
const SkeletonPulseContext = React.createContext<SharedValue<number> | null>(null);

/** Drives a pulse value, honouring the OS reduced-motion setting. */
function usePulseValue(): SharedValue<number> {
  const opacity = useSharedValue(1);
  const reduceMotion = useReducedMotion();

  React.useEffect(() => {
    if (reduceMotion) {
      opacity.value = 1;
      return;
    }
    opacity.value = withRepeat(
      withSequence(
        withTiming(PULSE_MIN_OPACITY, { duration: PULSE_DURATION }),
        withTiming(1, { duration: PULSE_DURATION })
      ),
      -1
    );
  }, [opacity, reduceMotion]);

  return opacity;
}

/**
 * Shares one pulse clock with everything inside. The layout presets below wrap
 * themselves in this; use it directly when hand-building a bespoke skeleton.
 */
export function SkeletonGroup({
  children,
  className,
  ...props
}: ViewProps & { children: React.ReactNode }) {
  const pulse = usePulseValue();
  return (
    <SkeletonPulseContext.Provider value={pulse}>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Loading"
        className={cn('w-full', className)}
        {...props}
      >
        {children}
      </View>
    </SkeletonPulseContext.Provider>
  );
}

const skeletonVariants = cva('rounded-md', {
  variants: {
    variant: {
      text: 'h-4 w-[75%] rounded-sm bg-muted',
      circle: 'h-10 w-10 rounded-full bg-muted',
      card: 'mb-3 h-[7.5rem] w-full rounded-3xl bg-muted',
      listItem:
        'mb-3 h-[4.75rem] w-full flex-row items-center gap-3 rounded-2xl border-b border-border p-4',
      kpi: 'h-[7.75rem] w-[9.375rem] rounded-2xl bg-muted',
      detail: 'mb-2 h-5 w-full rounded-md bg-muted',
      /** A plain filled block: size it with `width`/`height` or `className`. */
      block: 'w-full rounded-xl bg-muted',
      /** A short rounded capsule, for chips, badges and segmented tabs. */
      pill: 'h-8 w-20 rounded-full bg-muted',
      /** A thin line of body copy. */
      line: 'h-3 w-full rounded-full bg-muted',
      /** A bordered card outline with no fill, for tiles drawn as hairlines. */
      outline: 'mb-3 h-[7.5rem] w-full rounded-3xl border border-border bg-muted/40',
    },
  },
  defaultVariants: {
    variant: 'text',
  },
});

export interface SkeletonProps extends ViewProps {
  variant?:
    | 'card'
    | 'listItem'
    | 'kpi'
    | 'detail'
    | 'text'
    | 'circle'
    | 'block'
    | 'pill'
    | 'line'
    | 'outline';
  count?: number;
  width?: number | string;
  height?: number | string;
  className?: string;
}

const Skeleton = React.forwardRef<React.ComponentRef<typeof View>, SkeletonProps>(
  (
    {
      variant = 'text',
      count = 1,
      width,
      height,
      className,
      style,
      ...props
    },
    ref
  ) => {
    const ownPulse = usePulseValue();
    const sharedPulse = React.useContext(SkeletonPulseContext);
    const pulse = sharedPulse ?? ownPulse;

    const animatedStyle = useAnimatedStyle(() => ({
      opacity: pulse.value,
    }));

    const inlineStyle = React.useMemo(() => {
      const result: Record<string, any> = {};
      if (width !== undefined) result.width = width;
      if (height !== undefined) result.height = height;
      return result;
    }, [width, height]);

    const renderItem = (
      index: number,
      itemRef?: React.Ref<React.ComponentRef<typeof View>>
    ) => {
      if (variant === 'listItem') {
        return (
          <Animated.View
            key={index}
            ref={itemRef}
            style={[animatedStyle, inlineStyle, style]}
            className={cn(skeletonVariants({ variant }), className)}
            {...props}
          >
            <View className="h-11 w-11 shrink-0 rounded-full bg-muted" />
            <View className="flex-1 justify-center gap-2">
              <View className="h-3.5 w-[60%] rounded-full bg-muted" />
              <View className="h-3 w-[40%] rounded-full bg-muted" />
            </View>
          </Animated.View>
        );
      }

      return (
        <Animated.View
          key={index}
          ref={itemRef}
          style={[animatedStyle, inlineStyle, style]}
          className={cn(skeletonVariants({ variant }), className)}
          {...props}
        />
      );
    };

    const itemCount = Math.max(1, count);

    if (itemCount > 1) {
      return (
        <View ref={ref} className="w-full flex-col">
          {Array.from({ length: itemCount }, (_, i) => renderItem(i))}
        </View>
      );
    }

    return renderItem(0, ref);
  }
);

Skeleton.displayName = 'Skeleton';

/* ------------------------------------------------------------------ *
 * Layout presets
 *
 * Each one matches a layout the app actually uses. Pick the preset that
 * matches the screen; pass `count` to match how many rows it usually shows.
 * ------------------------------------------------------------------ */

export interface SkeletonPresetProps {
  count?: number;
  className?: string;
}

/** Rows with an avatar and two lines of text: feeds, logs, directories, lists. */
export function SkeletonList({ count = 6, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <Skeleton variant="listItem" count={count} />
    </SkeletonGroup>
  );
}

/** Stacked content cards: notices, bookings, complaints, amenity cards. */
export function SkeletonCardList({ count = 4, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} className="mb-3 rounded-3xl border border-border p-4">
          <View className="flex-row items-center gap-3">
            <Skeleton variant="circle" className="h-12 w-12" />
            <View className="flex-1 gap-2">
              <Skeleton variant="line" className="h-4 w-[70%]" />
              <Skeleton variant="line" className="w-[45%]" />
            </View>
            <Skeleton variant="pill" className="h-6 w-16" />
          </View>
          <View className="mt-4 gap-2">
            <Skeleton variant="line" />
            <Skeleton variant="line" className="w-[80%]" />
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** A row of KPI tiles above the main content. */
export function SkeletonKPIRow({ count = 3, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <View className="flex-row gap-3">
        {Array.from({ length: count }, (_, i) => (
          <Skeleton key={i} variant="block" className="h-24 flex-1 rounded-2xl" />
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** A dashboard: KPI tiles, then a hero panel, then cards. */
export function SkeletonDashboard({ count = 3, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <View className="flex-row gap-3">
        {Array.from({ length: 2 }, (_, i) => (
          <Skeleton key={i} variant="block" className="h-24 flex-1 rounded-2xl" />
        ))}
      </View>
      <Skeleton variant="block" className="mt-3 h-36 rounded-3xl" />
      <View className="mt-5 gap-2">
        <Skeleton variant="line" className="h-4 w-[40%]" />
      </View>
      <View className="mt-3">
        {Array.from({ length: count }, (_, i) => (
          <Skeleton key={i} variant="outline" className="h-20" />
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** A two-column grid of tiles: amenity discovery, feature grids. */
export function SkeletonTileGrid({ count = 6, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <View className="flex-row flex-wrap justify-between">
        {Array.from({ length: count }, (_, i) => (
          <View key={i} className="mb-3 w-[48.5%]">
            <Skeleton variant="block" className="h-28 rounded-2xl" />
            <Skeleton variant="line" className="mt-2 h-3.5 w-[75%]" />
            <Skeleton variant="line" className="mt-1.5 w-[50%]" />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** A detail page: hero block, then label/value rows. */
export function SkeletonDetail({ count = 6, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <Skeleton variant="block" className="h-32 rounded-3xl" />
      <View className="mt-5 gap-4">
        {Array.from({ length: count }, (_, i) => (
          <View key={i} className="flex-row items-center justify-between gap-6">
            <Skeleton variant="line" className="h-3.5 w-[35%]" />
            <Skeleton variant="line" className="h-3.5 w-[40%]" />
          </View>
        ))}
      </View>
      <Skeleton variant="block" className="mt-6 h-12 rounded-full" />
    </SkeletonGroup>
  );
}

/** A form: label + field pairs and a submit button. */
export function SkeletonForm({ count = 4, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} className="mb-5 gap-2">
          <Skeleton variant="line" className="h-3.5 w-[30%]" />
          <Skeleton variant="block" className="h-12 rounded-2xl" />
        </View>
      ))}
      <Skeleton variant="block" className="mt-2 h-12 rounded-full" />
    </SkeletonGroup>
  );
}

/** A month grid plus the slot list underneath it. */
export function SkeletonCalendar({ count = 4, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <View className="flex-row items-center justify-between">
        <Skeleton variant="circle" className="h-9 w-9" />
        <Skeleton variant="line" className="h-4 w-32" />
        <Skeleton variant="circle" className="h-9 w-9" />
      </View>
      <View className="mt-4 flex-row flex-wrap">
        {Array.from({ length: 35 }, (_, i) => (
          <View key={i} className="w-[14.28%] items-center py-1.5">
            <Skeleton variant="circle" className="h-8 w-8" />
          </View>
        ))}
      </View>
      <View className="mt-5">
        {Array.from({ length: count }, (_, i) => (
          <Skeleton key={i} variant="block" className="mb-3 h-16 rounded-2xl" />
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** A profile or account page: avatar header, then grouped rows. */
export function SkeletonProfile({ count = 5, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <View className="items-center gap-3 py-4">
        <Skeleton variant="circle" className="h-24 w-24" />
        <Skeleton variant="line" className="h-4 w-40" />
        <Skeleton variant="line" className="w-28" />
      </View>
      <View className="mt-4 overflow-hidden rounded-3xl border border-border">
        {Array.from({ length: count }, (_, i) => (
          <View key={i} className="flex-row items-center gap-3 border-b border-border p-4">
            <Skeleton variant="circle" className="h-9 w-9" />
            <Skeleton variant="line" className="h-3.5 w-[45%]" />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** A table of rows with a header strip: ledgers, reports, admin tables. */
export function SkeletonTable({ count = 8, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <Skeleton variant="block" className="h-10 rounded-xl" />
      <View className="mt-3">
        {Array.from({ length: count }, (_, i) => (
          <View key={i} className="flex-row items-center gap-3 border-b border-border py-3.5">
            <Skeleton variant="line" className="h-3.5 flex-1" />
            <Skeleton variant="line" className="h-3.5 w-16" />
            <Skeleton variant="pill" className="h-6 w-14" />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** Segmented tabs / filter chips sitting above a list. */
export function SkeletonTabs({ count = 3, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <View className="flex-row gap-2">
        {Array.from({ length: count }, (_, i) => (
          <Skeleton key={i} variant="pill" className="h-9 flex-1" />
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** The 2x2 KPI grid several admin screens put above their list. */
export function SkeletonKPIGrid({ count = 4, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <View className="flex-row flex-wrap justify-between">
        {Array.from({ length: count }, (_, i) => (
          <Skeleton key={i} variant="block" className="mb-3 h-[4.5rem] w-[48.5%] rounded-2xl" />
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** A KPI summary card followed by chart panels: analytics and report screens. */
export function SkeletonAnalytics({ count = 2, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      {/* Summary card with a small stat grid inside it. */}
      <View className="rounded-3xl border border-border p-4">
        <Skeleton variant="line" className="h-4 w-[45%]" />
        <View className="mt-4 flex-row flex-wrap justify-between">
          {Array.from({ length: 4 }, (_, i) => (
            <View key={i} className="mb-3 w-[48%] gap-2">
              <Skeleton variant="line" className="h-5 w-[50%]" />
              <Skeleton variant="line" className="w-[70%]" />
            </View>
          ))}
        </View>
      </View>
      {/* Chart panels: a title, a plot area and an axis strip. */}
      {Array.from({ length: count }, (_, i) => (
        <View key={i} className="mt-4 rounded-3xl border border-border p-4">
          <Skeleton variant="line" className="h-4 w-[55%]" />
          <Skeleton variant="line" className="mt-2 w-[30%]" />
          <Skeleton variant="block" className="mt-4 h-40 rounded-2xl" />
          <View className="mt-3 flex-row justify-between">
            {Array.from({ length: 5 }, (_, j) => (
              <Skeleton key={j} variant="line" className="h-2.5 w-8" />
            ))}
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** A tile grid above panelled sections: the visitor and section home screens. */
export function SkeletonSectionHome({ count = 2, className }: SkeletonPresetProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <View className="flex-row gap-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} variant="block" className="h-[4.5rem] flex-1 rounded-2xl" />
        ))}
      </View>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} className="mt-4 rounded-3xl border border-border p-4">
          <Skeleton variant="line" className="h-4 w-[40%]" />
          <View className="mt-4 gap-3">
            {Array.from({ length: 3 }, (_, j) => (
              <View key={j} className="flex-row items-center gap-3">
                <Skeleton variant="circle" className="h-10 w-10" />
                <View className="flex-1 gap-2">
                  <Skeleton variant="line" className="h-3.5 w-[55%]" />
                  <Skeleton variant="line" className="w-[35%]" />
                </View>
              </View>
            ))}
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** The search field and filter chips that sit above a `PaginatedList`. */
function SearchHeaderBlocks({ kpiCount }: { kpiCount: number }) {
  return (
    <>
      {kpiCount > 0 ? (
        <View className="mb-3 flex-row flex-wrap justify-between">
          {Array.from({ length: kpiCount }, (_, i) => (
            <Skeleton
              key={i}
              variant="block"
              className={cn(
                'mb-3 h-[4.5rem] rounded-2xl',
                kpiCount > 3 ? 'w-[48.5%]' : 'w-[31.5%]'
              )}
            />
          ))}
        </View>
      ) : null}
      <Skeleton variant="block" className="h-11 rounded-full" />
      <View className="mt-3 flex-row gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} variant="pill" className="h-8 w-24" />
        ))}
      </View>
    </>
  );
}

export interface SkeletonSearchProps extends SkeletonPresetProps {
  /** How many KPI tiles sit above the search bar. 0 for none. */
  kpiCount?: number;
}

/**
 * Search bar + filter chips above avatar/two-line rows.
 * Matches `PaginatedList` + `SearchFilterBar` screens that list records.
 */
export function SkeletonSearchList({
  count = 6,
  kpiCount = 0,
  className,
}: SkeletonSearchProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <SearchHeaderBlocks kpiCount={kpiCount} />
      <View className="mt-4">
        <Skeleton variant="listItem" count={count} />
      </View>
    </SkeletonGroup>
  );
}

/**
 * Search bar + filter chips above content cards.
 * Matches `PaginatedList` screens whose rows are full cards (bookings, passes,
 * logs, complaints) rather than compact rows.
 */
export function SkeletonSearchCards({
  count = 4,
  kpiCount = 0,
  className,
}: SkeletonSearchProps) {
  return (
    <SkeletonGroup className={cn('px-screen pt-2', className)}>
      <SearchHeaderBlocks kpiCount={kpiCount} />
      <View className="mt-4">
        {Array.from({ length: count }, (_, i) => (
          <View key={i} className="mb-3 rounded-3xl border border-border p-4">
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1 gap-2">
                <Skeleton variant="line" className="h-4 w-[65%]" />
                <Skeleton variant="line" className="w-[40%]" />
              </View>
              <Skeleton variant="pill" className="h-6 w-20" />
            </View>
            <View className="mt-4 flex-row items-center gap-3">
              <Skeleton variant="line" className="h-3 w-[28%]" />
              <Skeleton variant="line" className="h-3 w-[28%]" />
            </View>
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

export { Skeleton, skeletonVariants, SkeletonPulseContext };
export default Skeleton;
