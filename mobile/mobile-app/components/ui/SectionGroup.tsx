/**
 * SectionGroup — the app's one way to group content.
 *
 * The canvas is plain (pure white in light, near-black in dark) and content is
 * grouped by typography and hairlines rather than by floating white rectangles.
 * A group is: an eyebrow header sitting directly on the canvas, an optional
 * trailing action, and a body whose children are separated by hairlines.
 *
 * `variant="plain"` (default) draws only the internal dividers — the group
 * reads as part of the page. `variant="inset"` adds a sunken well for the few
 * places that genuinely need to feel like a container (a form block, a summary
 * panel). `variant="bounded"` keeps a hairline outline without a fill, for a
 * group that must be visibly finite next to another one.
 */
import { Icon } from './icon';
import { Text } from './text';
import { cn } from '../../lib/utils';
import { getLucideIcon } from './iconRegistry';
import { ChevronRight } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View, type ViewProps } from 'react-native';
import { useTranslation } from '../../src/utils/i18n';

export type SectionGroupVariant = 'plain' | 'inset' | 'bounded';

export interface SectionGroupProps extends Omit<ViewProps, 'children'> {
  /** The eyebrow header. Omit for an unlabelled run of rows. */
  title?: string;
  /** A quiet line under the title, for context the rows cannot carry. */
  description?: string;
  /** Lucide icon name, rendered small and muted beside the title. */
  iconName?: string;
  /** Trailing affordance: label plus chevron, e.g. "See all". */
  action?: { label: string; onPress: () => void };
  variant?: SectionGroupVariant;
  /** Insert a hairline between each child. On by default. */
  divided?: boolean;
  /** Drop the gap under the header, for bodies that bring their own padding. */
  tightHeader?: boolean;
  children?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

const BODY_VARIANT: Record<SectionGroupVariant, string> = {
  plain: '',
  inset: 'rounded-3xl bg-sunken px-4',
  bounded: 'rounded-3xl border border-border px-4',
};

const SectionGroup = React.forwardRef<React.ComponentRef<typeof View>, SectionGroupProps>(
  (
    {
      title,
      description,
      iconName,
      action,
      variant = 'plain',
      divided = true,
      tightHeader = false,
      children,
      className,
      bodyClassName,
      ...rest
    },
    ref
  ) => {
    const { translateText } = useTranslation();
    const IconComponent = iconName ? getLucideIcon(iconName) : undefined;

    const items = React.Children.toArray(children).filter(Boolean);
    const body = divided
      ? items.map((child, index) => (
          <View
            key={(child as React.ReactElement)?.key ?? index}
            className={cn(index < items.length - 1 && 'border-b border-border')}
          >
            {child}
          </View>
        ))
      : items;

    return (
      <View ref={ref} className={cn('gap-3', className)} {...rest}>
        {title || action ? (
          <View className="flex-row items-end gap-3 px-1">
            <View className="min-w-0 flex-1 gap-0.5">
              <View className="flex-row items-center gap-2">
                {IconComponent ? (
                  <Icon as={IconComponent} size={15} className="text-muted-foreground" />
                ) : null}
                {title ? (
                  <Text
                    accessibilityRole="header"
                    className="text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-muted-foreground"
                  >
                    {translateText(title)}
                  </Text>
                ) : null}
              </View>
              {description ? (
                <Text className="text-sm leading-5 text-muted-foreground">
                  {translateText(description)}
                </Text>
              ) : null}
            </View>

            {action ? (
              <Pressable
                onPress={action.onPress}
                accessibilityRole="button"
                accessibilityLabel={translateText(action.label)}
                className="min-h-touch flex-row items-center gap-1 active:opacity-60"
                hitSlop={8}
              >
                <Text className="text-sm font-bold text-primary-ink">
                  {translateText(action.label)}
                </Text>
                <Icon as={ChevronRight} size={15} className="text-primary-ink" />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View className={cn(!tightHeader && (title || action) && '-mt-1', BODY_VARIANT[variant], bodyClassName)}>
          {body}
        </View>
      </View>
    );
  }
);

SectionGroup.displayName = 'SectionGroup';

export { SectionGroup };
