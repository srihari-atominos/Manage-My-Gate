import * as React from 'react';
import { Modal, Platform, View } from 'react-native';
import { AlertTriangle, Info, CheckCircle2 } from 'lucide-react-native';
import { cva } from 'class-variance-authority';
import { Button } from './button';
import { Icon } from './icon';
import { Text } from './text';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';
import { useTranslation } from '@/src/utils/i18n';

export type ConfirmationVariant = 'danger' | 'warning' | 'info' | 'success';

export interface ConfirmationModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmationVariant;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  className?: string;
}

export const CONFIRMATION_VARIANT_CONFIG = {
  danger: {
    iconBgClass: 'bg-danger-soft',
    iconColorClass: 'text-danger',
    icon: AlertTriangle,
    buttonClass: 'bg-destructive active:opacity-90',
    textClass: 'text-destructive-foreground font-bold',
  },
  warning: {
    iconBgClass: 'bg-warning-soft',
    iconColorClass: 'text-warning',
    icon: AlertTriangle,
    buttonClass: 'bg-warning active:opacity-90',
    textClass: 'text-background font-bold',
  },
  info: {
    iconBgClass: 'bg-info-soft',
    iconColorClass: 'text-info',
    icon: Info,
    buttonClass: 'bg-info active:opacity-90',
    textClass: 'text-background font-bold',
  },
  success: {
    iconBgClass: 'bg-success-soft',
    iconColorClass: 'text-success',
    icon: CheckCircle2,
    buttonClass: 'bg-success active:opacity-90',
    textClass: 'text-background font-bold',
  },
} as const;

const confirmationModalVariants = cva(
  cn(
    'w-full rounded-3xl bg-popover p-6 shadow-2xl',
    Platform.select({
      web: 'transition-all duration-200',
    })
  ),
  {
    variants: {
      variant: {
        danger: '',
        warning: '',
        info: '',
        success: '',
      },
    },
    defaultVariants: {
      variant: 'danger',
    },
  }
);

const ConfirmationModal = React.forwardRef<React.ComponentRef<typeof View>, ConfirmationModalProps>(
  (
    {
      visible,
      title,
      message,
      confirmLabel = 'Confirm',
      cancelLabel = 'Cancel',
      variant = 'danger',
      onConfirm,
      onCancel,
      loading = false,
      className,
    },
    ref
  ) => {
    const { translateText } = useTranslation();
    const { colors } = useTheme();
    const { dialogMaxWidth, gutter } = useResponsive();
    const validVariant: ConfirmationVariant = CONFIRMATION_VARIANT_CONFIG[variant] ? variant : 'danger';
    const config = CONFIRMATION_VARIANT_CONFIG[validVariant];

    return (
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
        visible={visible}
        transparent={true}
        animationType="fade"
        onRequestClose={loading ? () => {} : onCancel}
        testID="confirmation-modal"
      >
        <View
          className="flex-1 items-center justify-center"
          style={{ backgroundColor: colors.overlay, paddingHorizontal: gutter }}
        >
          <View
            ref={ref}
            accessibilityViewIsModal
            style={{ maxWidth: dialogMaxWidth }}
            className={cn(confirmationModalVariants({ variant: validVariant }), className)}
          >
            {/* Icon tile header */}
            <View
              className={cn('h-14 w-14 items-center justify-center self-center rounded-2xl', config.iconBgClass)}
            >
              <Icon as={config.icon} size={24} className={config.iconColorClass} />
            </View>

            {/* Title */}
            <Text
              className="mt-4 text-center text-lg font-bold tracking-tight text-foreground"
              accessibilityRole="header"
            >
              {translateText(title)}
            </Text>

            {/* Message */}
            <Text className="mt-2 text-center text-sm font-medium text-muted-foreground">
              {translateText(message)}
            </Text>

            {/* Action buttons */}
            <View className="mt-6 flex-row justify-end gap-3">
              <Button
                variant="outline"
                disabled={loading}
                onPress={onCancel}
                className="h-auto min-h-12 flex-1 px-3 py-2"
              >
                <Text numberOfLines={1}>{translateText(cancelLabel)}</Text>
              </Button>
              <Button
                variant={
                  validVariant === 'danger'
                    ? 'destructive'
                    : validVariant === 'success'
                    ? 'success'
                    : validVariant === 'warning'
                    ? 'warning-solid'
                    : 'info-solid'
                }
                disabled={loading}
                loading={loading}
                onPress={onConfirm}
                className="h-auto min-h-12 flex-1 px-3 py-2"
              >
                <Text numberOfLines={1}>{translateText(confirmLabel)}</Text>
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    );
  }
);

ConfirmationModal.displayName = 'ConfirmationModal';

export { ConfirmationModal, confirmationModalVariants };
export default ConfirmationModal;
