import React from 'react';
import { View, ScrollView } from 'react-native';
import { SearchBar } from '@/components/forms/SearchBar';
import { Chip } from '@/components/common/Chip';

export interface ComplaintFilterStripProps {
  searchValue: string;
  onSearchChange: (text: string) => void;
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  placeholder?: string;
  className?: string;
}

export const ComplaintFilterStrip: React.FC<ComplaintFilterStripProps> = ({
  searchValue,
  onSearchChange,
  categories,
  selectedCategory,
  onSelectCategory,
  placeholder = 'Search ticket #, resident, location...',
  className = '',
}) => {
  return (
    <View className={`gap-2 border-b border-border/60 bg-card px-4 py-3 ${className}`}>
      <SearchBar
        value={searchValue}
        onChangeText={onSearchChange}
        placeholder={placeholder}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="flex-row gap-2 pe-4"
        className="pt-0.5"
        keyboardShouldPersistTaps="handled"
      >
        {categories.map((cat) => (
          <Chip
            key={cat}
            label={cat}
            selected={selectedCategory === cat}
            onPress={() => onSelectCategory(cat)}
            className="me-1"
          />
        ))}
      </ScrollView>
    </View>
  );
};

export default ComplaintFilterStrip;
