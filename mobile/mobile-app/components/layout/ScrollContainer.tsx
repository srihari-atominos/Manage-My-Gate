import React, { useEffect, useRef } from 'react';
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

export const ScrollContainer = ({
  children,
  withBottomInset = true,
  className,
  contentClassName,
  contentContainerStyle,
  onScroll,
  scrollEventThrottle,
  ...props
}: ScrollContainerProps) => {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { scrollHandlerProps, registerScrollRef } = useBottomNavScroll();

  useEffect(() => {
    if (typeof registerScrollRef === 'function') {
      return registerScrollRef(scrollRef);
    }
  }, [registerScrollRef]);

  return (
    <ScrollView
      ref={scrollRef}
      className={cn('flex-1 bg-slate-50 dark:bg-slate-950', className)}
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
};
