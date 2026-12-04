import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

const STEP_BUTTON = 'h-touch w-touch items-center justify-center rounded-full border border-border/60';

export const Pagination = ({
  currentPage,
  totalPages,
  onPageChange,
  className,
}: PaginationProps) => {
  const isFirst = currentPage === 1;
  const isLast = currentPage === totalPages;

  return (
    <View className={cn('flex-row items-center justify-center gap-4', className)}>
      <Pressable
        onPress={() => onPageChange(currentPage - 1)}
        disabled={isFirst}
        accessibilityRole="button"
        accessibilityLabel="Previous page"
        accessibilityState={{ disabled: isFirst }}
        className={cn(STEP_BUTTON, isFirst ? 'bg-muted opacity-50' : 'bg-card shadow-xs active:bg-muted')}
      >
        <ChevronLeft size={18} className="text-foreground" />
      </Pressable>

      <Text className="text-xs font-semibold text-muted-foreground">
        Page {currentPage} of {totalPages}
      </Text>

      <Pressable
        onPress={() => onPageChange(currentPage + 1)}
        disabled={isLast}
        accessibilityRole="button"
        accessibilityLabel="Next page"
        accessibilityState={{ disabled: isLast }}
        className={cn(STEP_BUTTON, isLast ? 'bg-muted opacity-50' : 'bg-card shadow-xs active:bg-muted')}
      >
        <ChevronRight size={18} className="text-foreground" />
      </Pressable>
    </View>
  );
};
