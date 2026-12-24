import React from 'react';
import { Modal as RNModal, Pressable, View, ModalProps as RNModalProps } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { Text } from '../ui/text';
import { X } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { useTheme } from '@/lib/theme/useTheme';
import Animated from 'react-native-reanimated';
import { enter } from '@/lib/theme/motion';
import { IconButton } from './IconButton';

export interface ModalProps extends RNModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

/** Centred dialog. Capped at 480pt wide so it never stretches on tablets. */
export const Modal = ({
  visible,
  onClose,
  title,
  children,
  className,
  contentClassName,
  ...props
}: ModalProps) => {
  const { colors } = useTheme();

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      testID={props.testID || 'app-modal'}
      {...props}
    >
      {/* Moves the dialog up when the keyboard opens, so its fields and buttons stay visible. */}
      <KeyboardAvoidingContainer
        keyboardGap={16}
        className={cn('flex-1 items-center justify-center p-4', className)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={'Close'}
          className="absolute inset-0"
          style={{ backgroundColor: colors.overlay }}
          onPress={onClose}
          testID="modal-backdrop"
        />
        <Animated.View
          entering={enter.pop()}
          className={cn(
            'w-full max-w-[480px] rounded-3xl bg-popover p-5 shadow-2xl',
            contentClassName
          )}
        >
          {Boolean(title) && (
            <View className="mb-3 flex-row items-center justify-between gap-3">
              <Text
                accessibilityRole="header"
                className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground"
              >
                {title}
              </Text>
              <IconButton
                icon={X}
                size="sm"
                variant="ghost"
                onPress={onClose}
                testID="modal-close-button"
                accessibilityLabel="Close modal"
                className="-me-2 -mt-1"
                iconClassName="text-muted-foreground"
              />
            </View>
          )}
          {children}
        </Animated.View>
      </KeyboardAvoidingContainer>
    </RNModal>
  );
};
