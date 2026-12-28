import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { ScrollView, ScrollViewProps } from 'react-native';
import { cn } from '../../lib/utils';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomNavScroll } from '../navigation/BottomNavScrollContext';

export interface ScrollContainerProps extends ScrollViewProps {
  children: React.ReactNode;
  withBottomInset?: boolean;
  className?: string;
  contentClassName?: string;
}

export const ScrollContainer = forwardRef<React.ComponentRef<typeof ScrollView>, ScrollContainerProps>(
  (
    {
      children,
      withBottomInset = true,
      className,
      contentClassName,
      contentContainerStyle,
      onScroll,
      scrollEventThrottle,
      ...props
    },
    ref
  ) => {
    const insets = useSafeAreaInsets();
    const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const { scrollHandlerProps, registerScrollRef } = useBottomNavScroll();

    useImperativeHandle(ref, () => scrollRef.current as React.ComponentRef<typeof ScrollView>);

    useEffect(() => {
      if (typeof registerScrollRef === 'function') {
        return registerScrollRef(scrollRef);
      }
    }, [registerScrollRef]);

    return (
      <ScrollView
        ref={scrollRef}
        className={cn('flex-1 bg-background', className)}
        contentContainerStyle={[
          { paddingBottom: withBottomInset ? Math.max(insets.bottom, 24) : 0 },
          contentContainerStyle,
        ]}
        contentContainerClassName={cn('p-4', contentClassName)}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollEventThrottle={scrollEventThrottle ?? scrollHandlerProps.scrollEventThrottle}
        onScroll={(e) => {
          scrollHandlerProps.onScroll(e);
          onScroll?.(e);
        }}
        {...props}
      >
        {children}
      </ScrollView>
    );
  }
);

ScrollContainer.displayName = 'ScrollContainer';
