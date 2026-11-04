import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import {
  Sparkles,
  Play,
  Check,
  Volume2,
  CheckCircle2,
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
          <Text className="text-xs text-muted-foreground leading-relaxed">
            Select the voice persona, pacing, and tone used when NAHOM speaks updates and summaries.
          </Text>
        </View>

        <View className="gap-2.5">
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
                className={`p-3.5 rounded-2xl border transition-all ${
                  isSelected
                    ? 'bg-primary/5 border-primary/60 shadow-2xs'
                    : 'bg-card border-border/70 active:bg-secondary/40'
                }`}
              >
                {/* Top Row: Icon, Voice Name, Gender Badge & Selection Indicator */}
                <View className="flex-row items-center justify-between mb-1.5">
                  <View className="flex-row items-center gap-2 flex-1 me-2">
                    <View
                      className={`size-8 rounded-full items-center justify-center ${
                        isSelected ? 'bg-primary text-primary-foreground' : 'bg-secondary'
                      }`}
                    >
                      <Bot
                        size={16}
                        className={isSelected ? 'text-primary-foreground' : 'text-muted-foreground'}
                      />
                    </View>
                    <View className="flex-1">
                      <View className="flex-row items-center gap-1.5 flex-wrap">
                        <Text
                          className={`text-sm font-bold ${
                            isSelected ? 'text-primary' : 'text-foreground'
                          }`}
                        >
                          {preset.name}
                        </Text>
                        <View className="bg-secondary/80 px-1.5 py-0.5 rounded-md border border-border/40">
                          <Text className="text-[10px] font-semibold text-muted-foreground capitalize">
                            {preset.gender}
                          </Text>
                        </View>
                      </View>
                      <Text className="text-[11px] font-medium text-muted-foreground mt-0.5">
                        {preset.tone} • {preset.rate}x pacing
                      </Text>
                    </View>
                  </View>

                  {/* Active Selection Checkmark */}
                  {isSelected && (
                    <View className="size-6 rounded-full bg-primary items-center justify-center">
                      <Check size={14} className="text-primary-foreground" />
                    </View>
                  )}
                </View>

                {/* Description */}
                <Text className="text-xs text-muted-foreground/90 mb-3 ps-1">
                  {preset.description}
                </Text>

                {/* Bottom Row: Audition Sample Audio Button & Selection Pill */}
                <View className="flex-row items-center justify-between pt-2 border-t border-border/40">
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      handlePreview(preset);
                    }}
                    className={`flex-row items-center gap-1.5 px-3 py-1.5 rounded-xl border ${
                      isPreviewing
                        ? 'bg-primary/10 border-primary/40'
                        : 'bg-secondary/70 border-border/50 active:bg-secondary'
                    }`}
                    accessibilityRole="button"
                    accessibilityLabel={`Audition ${preset.name} sample audio`}
                    testID={`voice-preview-btn-${preset.id}`}
                  >
                    {isPreviewing ? (
                      <>
                        <Volume2 size={13} className="text-primary animate-pulse" />
                        <Text className="text-xs font-semibold text-primary">Playing...</Text>
                      </>
                    ) : (
                      <>
                        <Play size={12} className="text-foreground" fill="currentColor" />
                        <Text className="text-xs font-semibold text-foreground">Audition Voice</Text>
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => handleSelect(preset)}
                    className={`px-3 py-1.5 rounded-xl ${
                      isSelected
                        ? 'bg-primary/15 border border-primary/30'
                        : 'bg-secondary border border-border/60 active:bg-secondary/80'
                    }`}
                    accessibilityRole="button"
                    accessibilityLabel={isSelected ? 'Currently selected voice' : `Select ${preset.name}`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-primary' : 'text-muted-foreground'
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
            className="w-full rounded-xl"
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
