import { Icon } from './icon';
import { Text } from './text';
import { cn } from '../../lib/utils';
import { cva } from 'class-variance-authority';
import { Check, Copy } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import * as React from 'react';
import { Clipboard, Platform, Pressable, View } from 'react-native';
import { useTranslation } from '../../src/utils/i18n';

export interface DetailRowProps {
  label: string;
  value: string | React.ReactNode;  // can be a StatusBadge
  iconName?: string;                // optional leading icon
  copyable?: boolean;               // show copy button
  isLast?: boolean;                 // optional flag to hide bottom border
  className?: string;
  /** Max lines for a text value; 0 shows the full value. */
  valueLines?: number;
}

const detailRowVariants = cva(
  'flex-row items-center py-2.5',
  {
    variants: {
      isLast: {
        true: '',
        false: 'border-b border-border/50',
      },
    },
    defaultVariants: {
      isLast: false,
    },
  }
);

const DetailRow = React.forwardRef<React.ComponentRef<typeof View>, DetailRowProps>(
  (
    {
      label,
      value,
      iconName,
      copyable = false,
      isLast = false,
      className,
      valueLines = 2,
    },
    ref
  ) => {
    const { translateText, language } = useTranslation();
    const [copied, setCopied] = React.useState(false);

    const handleCopy = React.useCallback(() => {
      let stringValue = '';
      if (typeof value === 'string' || typeof value === 'number') {
        stringValue = String(value);
      }
      if (!stringValue) return;

      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(stringValue);
      } else if (Clipboard && typeof Clipboard.setString === 'function') {
        Clipboard.setString(stringValue);
      }

      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    }, [value]);

    const IconComponent = iconName
      ? getLucideIcon(iconName)
      : undefined;

    const isPrimitiveValue =
      typeof value === 'string' || typeof value === 'number';

    const renderedValue = isPrimitiveValue ? translateText(String(value)) : value;

    return (
      <View
        ref={ref}
        className={cn(detailRowVariants({ isLast }), className)}
      >
        {/* Left Icon (if provided) */}
        {IconComponent ? (
          <Icon
            as={IconComponent}
            size={16}
            className="text-muted-foreground me-2 shrink-0"
          />
        ) : null}

        {/* Label */}
        <Text variant="muted" className="text-sm flex-1 me-2" numberOfLines={2}>
          {translateText(label)}
        </Text>

        {/* Value Container */}
        <View className="flex-row items-center justify-end shrink min-w-0 max-w-[65%]">
          {isPrimitiveValue ? (
            <Text
              variant="default"
              className="text-sm font-medium text-end text-foreground shrink"
              numberOfLines={valueLines}
            >
              {renderedValue}
            </Text>
          ) : (
            value
          )}

          {/* Copy Button */}
          {copyable && isPrimitiveValue ? (
            <Pressable
              onPress={handleCopy}
              className="ms-1.5 p-1 rounded active:opacity-60 shrink-0"
              accessibilityRole="button"
              accessibilityLabel={`Copy ${label}`}
            >
              <Icon
                as={copied ? Check : Copy}
                size={14}
                className={
                  copied
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-muted-foreground'
                }
              />
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }
);

DetailRow.displayName = 'DetailRow';

export { DetailRow, detailRowVariants };
