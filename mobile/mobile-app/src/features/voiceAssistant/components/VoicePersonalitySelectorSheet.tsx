import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/theme/useTheme';
import {
  Play,
  Check,
  Volume2,
} from 'lucide-react-native';
import {
  VoicePreset,
  VOICE_PRESETS,
} from '../constants/voicePresets';

export interface VoicePersonalitySelectorSheetProps {
  visible: boolean;
  onClose: () => void;
  selectedVoiceId: string;
  onSelectVoice: (voiceId: string) => void;
  onPreviewVoice: (voiceId: string) => void;
  presets?: VoicePreset[];
}

export const VoicePersonalitySelectorSheet: React.FC<VoicePersonalitySelectorSheetProps> = ({
  visible,
  onClose,
  selectedVoiceId,
  onSelectVoice,
  onPreviewVoice,
  presets = VOICE_PRESETS,
}) => {
  const { colors } = useTheme();
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);

  const handlePreview = (preset: VoicePreset) => {
    setPreviewingVoiceId(preset.id);
    onPreviewVoice(preset.id);
    // Reset preview indicator after sample duration
    setTimeout(() => {
      setPreviewingVoiceId((current) => (current === preset.id ? null : current));
    }, 3200);
  };

  const handleSelect = (preset: VoicePreset) => {
    onSelectVoice(preset.id);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Nexa Voices"
      testID="voice-personality-selector-sheet"
      scrollable={true}
    >
      <View className="w-full pb-4">
        <Text className="mb-2 px-1 text-xs font-medium text-muted-foreground">
          {`${presets.length} voices available. Tap one to use it, or press play to hear it.`}
        </Text>

        {/* One compact row per voice: avatar · name + tone · play · selected tick */}
        <View className="overflow-hidden rounded-2xl border border-border/60 bg-card">
          {presets.map((preset, index) => {
            const isSelected = preset.id === selectedVoiceId;
            const isPreviewing = previewingVoiceId === preset.id;

            return (
              <Pressable
                key={preset.id}
                onPress={() => handleSelect(preset)}
                accessibilityRole="button"
                accessibilityLabel={`Select ${preset.name} voice`}
                testID={`voice-preset-${preset.id}`}
                accessibilityState={{ selected: isSelected }}
                className={`flex-row items-center gap-3 px-3 py-2.5 active:bg-muted ${
                  index > 0 ? 'border-t border-border/50' : ''
                } ${isSelected ? 'bg-primary/10' : ''}`}
              >
                <View
                  className="h-10 w-10 items-center justify-center rounded-full"
                  style={{ backgroundColor: isSelected ? colors.primary : colors.muted }}
                >
                  <Text
                    className="text-sm font-extrabold"
                    style={{ color: isSelected ? colors.onPrimary : colors.mutedForeground }}
                  >
                    {preset.name.charAt(0).toUpperCase()}
                  </Text>
                </View>

                <View className="min-w-0 flex-1">
                  <Text numberOfLines={1} className="text-sm font-bold text-foreground">
                    {preset.name}
                  </Text>
                  <Text numberOfLines={1} className="text-2xs font-medium capitalize text-muted-foreground">
                    {`${preset.gender} · ${preset.tone}`}
                  </Text>
                </View>

                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    handlePreview(preset);
                  }}
                  hitSlop={6}
                  className="h-9 w-9 items-center justify-center rounded-full active:opacity-80"
                  style={{ backgroundColor: isPreviewing ? colors.primary : colors.muted }}
                  accessibilityRole="button"
                  accessibilityLabel={`Audition ${preset.name} sample audio`}
                  testID={`voice-preview-btn-${preset.id}`}
                >
                  {isPreviewing ? (
                    <Volume2 size={16} color={colors.onPrimary} />
                  ) : (
                    <Play size={14} color={colors.foreground} fill={colors.foreground} />
                  )}
                </Pressable>

                <View
                  className="h-6 w-6 items-center justify-center rounded-full"
                  style={
                    isSelected
                      ? { backgroundColor: colors.primary }
                      : { borderWidth: 1.5, borderColor: colors.border }
                  }
                >
                  {isSelected ? <Check size={14} color={colors.onPrimary} strokeWidth={3} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Button
          variant="default"
          onPress={onClose}
          className="mt-4 w-full"
          testID="voice-personality-close-button"
        >
          Done
        </Button>
      </View>
    </BottomSheet>
  );
};

export default VoicePersonalitySelectorSheet;
