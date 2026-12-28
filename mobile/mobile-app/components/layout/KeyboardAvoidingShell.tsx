import React from 'react';
import {
  Pressable,
  Platform,
  ScrollViewProps,
  View,
  Keyboard,
} from 'react-native';
import { KeyboardAvoidingContainer, type KeyboardAvoidingContainerProps } from './KeyboardAvoidingContainer';
import { cn } from '../../lib/utils';
import { KeyboardAwareScrollView } from './KeyboardAwareScrollView';

export interface KeyboardAvoidingShellProps extends KeyboardAvoidingContainerProps {
  children: React.ReactNode;
  scrollable?: boolean;
  scrollViewProps?: ScrollViewProps;
  contentContainerClassName?: string;
  extraScrollHeight?: number;
}

export const KeyboardAvoidingShell = ({
  children,
  scrollable = true,
  scrollViewProps,
  className,
  contentContainerClassName,
  extraScrollHeight = 40,
  ...props
}: KeyboardAvoidingShellProps) => {
  if (scrollable) {
    return (
      <View className={cn('flex-1 bg-background', className)}>
        <KeyboardAwareScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
          extraScrollHeight={extraScrollHeight}
          {...scrollViewProps}
          contentContainerStyle={[
            { flexGrow: 1, paddingBottom: 96 },
            scrollViewProps?.contentContainerStyle,
          ]}
          className={contentContainerClassName}
        >
          {children}
        </KeyboardAwareScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingContainer
      className={cn('flex-1 bg-background', className)}
      {...props}
    >
      {Platform.OS === 'web' ? (
        <View className={cn('flex-1', contentContainerClassName)}>
          {children}
        </View>
      ) : (
        <Pressable onPress={Keyboard.dismiss} accessible={false} className={cn('flex-1', contentContainerClassName, 'active:opacity-70')}>
          <View className={cn('flex-1', contentContainerClassName)}>
            {children}
          </View>
        </Pressable>
      )}
    </KeyboardAvoidingContainer>
  );
};

export default KeyboardAvoidingShell;
