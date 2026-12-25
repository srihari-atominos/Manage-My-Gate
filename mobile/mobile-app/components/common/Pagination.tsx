import { Icon } from '@/components/ui/icon';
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

const STEP_BUTTON = 'h-touch w-touch items-center justify-center rounded-full';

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
        <Icon as={ChevronLeft} size={18} className="text-foreground" />
      </Pressable>

      <View className="min-h-9 items-center justify-center rounded-full bg-primary px-4">
        <Text className="text-xs font-bold text-primary-foreground">
          Page {currentPage} of {totalPages}
        </Text>
      </View>

      <Pressable
        onPress={() => onPageChange(currentPage + 1)}
        disabled={isLast}
        accessibilityRole="button"
        accessibilityLabel="Next page"
        accessibilityState={{ disabled: isLast }}
        className={cn(STEP_BUTTON, isLast ? 'bg-muted opacity-50' : 'bg-card shadow-xs active:bg-muted')}
      >
        <Icon as={ChevronRight} size={18} className="text-foreground" />
      </Pressable>
    </View>
  );
};
