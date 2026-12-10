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
  Bot,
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
      title="AI Voice Personalities"
      testID="voice-personality-selector-sheet"
      scrollable={true}
    >
      <View className="flex-1 w-full pb-6">
        <View className="mb-3 px-1">
          <Text className="text-xs font-medium leading-snug text-muted-foreground">
            Select the voice persona, pacing, and tone used when NAHOM speaks updates and summaries.
          </Text>
        </View>

        <View className="gap-3">
          {presets.map((preset) => {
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
                className={`rounded-2xl border p-4 ${
                  isSelected
                    ? 'border-primary bg-secondary'
                    : 'border-border/60 bg-card active:bg-muted'
                }`}
              >
                {/* Top Row: Icon, Voice Name, Gender Badge & Selection Indicator */}
                <View className="mb-2 flex-row items-center justify-between">
                  <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
                    <View
                      className={`h-11 w-11 items-center justify-center rounded-xl ${
                        isSelected ? 'bg-navy' : 'bg-muted'
                      }`}
                    >
                      <Bot
                        size={20}
                        color={isSelected ? colors.primary : colors.mutedForeground}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text
                          className="text-sm font-bold text-foreground"
                        >
                          {preset.name}
                        </Text>
                        <View className="rounded-md bg-muted px-2 py-0.5">
                          <Text className="text-2xs font-semibold capitalize text-muted-foreground">
                            {preset.gender}
                          </Text>
                        </View>
                      </View>
                      <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">
                        {preset.tone} • {preset.rate}x pacing
                      </Text>
                    </View>
                  </View>

                  {/* Active Selection Checkmark */}
                  {isSelected && (
                    <View className="size-6 rounded-full bg-primary items-center justify-center">
                      <Check size={14} color={colors.onPrimary} strokeWidth={3} />
                    </View>
                  )}
                </View>

                {/* Description */}
                <Text className="mb-3 text-xs font-medium leading-snug text-muted-foreground">
                  {preset.description}
                </Text>

                {/* Bottom Row: Audition Sample Audio Button & Selection Pill */}
                <View className="flex-row items-center justify-between gap-2 border-t border-border pt-3">
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      handlePreview(preset);
                    }}
                    hitSlop={{ top: 4, bottom: 4 }}
                    className={`min-h-9 flex-row items-center gap-2 rounded-full px-4 active:opacity-80 ${
                      isPreviewing ? 'bg-primary/10' : 'bg-muted'
                    }`}
                    accessibilityRole="button"
                    accessibilityLabel={`Audition ${preset.name} sample audio`}
                    testID={`voice-preview-btn-${preset.id}`}
                  >
                    {isPreviewing ? (
                      <>
                        <Volume2 size={14} color={colors.primary} />
                        <Text className="text-xs font-semibold text-primary-ink">Playing...</Text>
                      </>
                    ) : (
                      <>
                        <Play size={12} color={colors.foreground} fill={colors.foreground} />
                        <Text className="text-xs font-semibold text-foreground">Audition Voice</Text>
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    accessibilityState={{ selected: !!isSelected }}
                    onPress={() => handleSelect(preset)}
                    hitSlop={{ top: 4, bottom: 4 }}
                    className={`min-h-9 justify-center rounded-full px-4 active:opacity-80 ${
                      isSelected ? 'bg-primary/10' : 'border border-border bg-card'
                    }`}
                    accessibilityRole="button"
                    accessibilityLabel={isSelected ? 'Currently selected voice' : `Select ${preset.name}`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-primary-ink' : 'text-foreground'
                      }`}
                    >
                      {isSelected ? 'Active Voice' : 'Select'}
                    </Text>
                  </Pressable>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Footer Close Button */}
        <View className="mt-5">
          <Button
            variant="default"
            onPress={onClose}
            className="w-full"
            testID="voice-personality-close-button"
          >
            Apply & Done
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
};

export default VoicePersonalitySelectorSheet;
