import React, { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Text } from '../ui/text';
import { contentWidth } from '../../lib/theme/tokens';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';
import { ImagePreview } from '../common/ImagePreview';

export interface OnboardingSlide {
  id: string;
  title: string;
  description: string;
  imageAlt: string;
}

export interface OnboardingCarouselProps {
  slides: OnboardingSlide[];
  onComplete: () => void;
  className?: string;
}

export const OnboardingCarousel = ({
  slides,
  onComplete,
  className,
}: OnboardingCarouselProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const { width } = useWindowDimensions();
  
  const handleNext = () => {
    if (currentIndex < slides.length - 1) {
      setCurrentIndex(currentIndex + 1);
      // In a real app with FlatList/ScrollView, we would scroll to the next index here
    } else {
      onComplete();
    }
  };

  if (!slides.length) return null;

  // Cap the artwork so it does not balloon on tablets.
  const artSize = Math.min(width * 0.8, 360);

  const currentSlide = slides[currentIndex];

  return (
    <View className={cn('flex-1 bg-background', className)}>
      <View className="flex-1 items-center justify-center p-6">
        <ImagePreview 
          altText={currentSlide.imageAlt}
          width={artSize}
          height={artSize}
          className="mb-8 rounded-3xl"
        />
        <Text skipTranslate accessibilityRole="header" className="mb-3 text-center text-2xl font-bold tracking-tight text-foreground">
          {currentSlide.title}
        </Text>
        <Text skipTranslate className="max-w-md px-4 text-center text-sm font-medium text-muted-foreground">
          {currentSlide.description}
        </Text>
      </View>
      
      <View className="w-full self-center p-6 pb-12" style={{ maxWidth: contentWidth.form }}>
        <View className="mb-8 flex-row justify-center gap-2">
          {slides.map((_, index) => (
            <View
              key={index}
              className={cn(
                'h-2 rounded-full',
                index === currentIndex ? 'w-6 bg-primary' : 'w-2 bg-input'
              )}
            />
          ))}
        </View>
        <Button onPress={handleNext} className="w-full">
          {currentIndex === slides.length - 1 ? 'Get Started' : 'Next'}
        </Button>
      </View>
    </View>
  );
};
