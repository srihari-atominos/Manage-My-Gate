import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, TouchableOpacity, Switch, Platform } from 'react-native';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { Text } from '@/components/ui/text';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { brand, useTheme } from '@/lib/theme';
import { TextInput } from '@/components/forms/TextInput';
import {
  PollChoiceType,
  PollVotingMode,
  PollResultsVisibility,
} from '../../types/communityEngagement.types';
import { cn } from '@/lib/utils';
import {
  Plus,
  Trash2,
  CheckSquare,
  Users,
  Eye,
  Lock,
  Percent,
  AlertCircle,
} from 'lucide-react-native';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
interface PollConfigStepProps {
  options: string[];
  choiceType: PollChoiceType;
  maxChoices: number;
  votingMode: PollVotingMode;
  resultsVisibility: PollResultsVisibility;
  isAnonymous: boolean;
  quorumPercentage: number;
  onChangeField: (field: any, value: any) => void;
  error?: string;
}

const QUORUM_PRESETS = [0, 25, 50, 75];

export const PollConfigStep: React.FC<PollConfigStepProps> = ({
  options,
  choiceType,
  maxChoices,
  votingMode,
  resultsVisibility,
  isAnonymous,
  quorumPercentage,
  onChangeField,
  error,
}) => {
  const { colors } = useTheme();
  const handleAddOption = () => {
    if (options.length < 10) {
      onChangeField('options', [...options, '']);
    }
  };

  const handleRemoveOption = (index: number) => {
    if (options.length > 2) {
      const updated = options.filter((_, i) => i !== index);
      onChangeField('options', updated);
    }
  };

  const handleOptionChange = (text: string, index: number) => {
    const updated = [...options];
    updated[index] = text;
    onChangeField('options', updated);
  };

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      extraScrollHeight={80}
      className="flex-1"
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingBottom: 132 }}
    >
      <ResponsiveContainer size="form" className="gap-5 py-4">
        {/* Error banner */}
        {error ? (
          <View
              accessibilityRole="alert"
              className="flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
            >
            <Icon as={AlertCircle} size={18} className="text-danger" />
            <Text className="flex-1 text-xs font-medium text-danger">{error}</Text>
          </View>
        ) : null}

        <View>
          <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">
            Ballot Options & Voting Rules
          </Text>
          <Text variant="muted" className="text-xs mt-0.5">
            Configure candidate options, voting weights, privacy, and quorum requirements.
          </Text>
        </View>

        {/* Dynamic Options List */}
        <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-bold text-foreground">
              Options ({options.length}/10)
            </Text>
            {options.length < 10 && (
              <TouchableOpacity
                onPress={handleAddOption}
                className="flex-row items-center gap-1 px-3 py-2 rounded-xl bg-primary/10 border border-primary/20 min-h-[2.75rem]"
                accessibilityRole="button"
                accessibilityLabel="Add option"
              >
                <Icon as={Plus} size={14} className="text-primary-ink" />
                <Text className="text-xs font-bold text-primary-ink">Add Option</Text>
              </TouchableOpacity>
            )}
          </View>

          <View className="gap-3 pt-1">
            {options.map((opt, idx) => (
              <View key={idx} className="flex-row items-center gap-2">
                <View className="w-7 h-7 rounded-full bg-muted items-center justify-center">
                  <Text className="text-xs font-bold text-muted-foreground">
                    {idx + 1}
                  </Text>
                </View>
                <View className="flex-1">
                  <TextInput
                    accessibilityLabel={`Option ${idx + 1}`}
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChangeText={(val) => handleOptionChange(val, idx)}
                  />
                </View>
                {options.length > 2 && (
                  <TouchableOpacity
                    onPress={() => handleRemoveOption(idx)}
                    className="w-11 h-11 rounded-xl bg-danger-soft items-center justify-center ms-1 min-h-[2.75rem] min-w-[2.75rem]"
                    accessibilityRole="button"
                    accessibilityLabel={`Remove option ${idx + 1}`}
                  >
                    <Icon as={Trash2} size={16} className="text-danger" />
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        </View>

        {/* Choice Type (Single vs Multi) */}
        <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
          <View className="flex-row items-center gap-2">
            <Icon as={CheckSquare} size={16} className="text-primary" />
            <Text className="text-sm font-bold text-foreground">Selection Format</Text>
          </View>

          <View className="flex-row gap-3">
            <TouchableOpacity
              accessibilityState={{ selected: choiceType === 'SINGLE_CHOICE' }}
              onPress={() => onChangeField('choiceType', 'SINGLE_CHOICE')}
              activeOpacity={0.7}
              className={cn(
                'flex-1 p-3 rounded-xl border bg-card items-center justify-center',
                choiceType === 'SINGLE_CHOICE'
                  ? 'border-primary shadow-xs'
                  : 'border-border'
              )}
              accessibilityRole="button"
            >
              {choiceType === 'SINGLE_CHOICE' && (
                <View pointerEvents="none" className="absolute inset-0 rounded-xl bg-primary/10" />
              )}
              <Text
                className={cn(
                  'text-xs font-bold',
                  choiceType === 'SINGLE_CHOICE' ? 'text-primary-ink' : 'text-foreground'
                )}
              >
                Single Choice
              </Text>
              <Text variant="muted" className="text-2xs mt-0.5">
                Exactly 1 vote
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityState={{ selected: choiceType === 'MULTIPLE_CHOICE' }}
              onPress={() => onChangeField('choiceType', 'MULTIPLE_CHOICE')}
              activeOpacity={0.7}
              className={cn(
                'flex-1 p-3 rounded-xl border bg-card items-center justify-center',
                choiceType === 'MULTIPLE_CHOICE'
                  ? 'border-primary shadow-xs'
                  : 'border-border'
              )}
              accessibilityRole="button"
            >
              {choiceType === 'MULTIPLE_CHOICE' && (
                <View pointerEvents="none" className="absolute inset-0 rounded-xl bg-primary/10" />
              )}
              <Text
                className={cn(
                  'text-xs font-bold',
                  choiceType === 'MULTIPLE_CHOICE' ? 'text-primary-ink' : 'text-foreground'
                )}
              >
                Multiple Choice
              </Text>
              <Text variant="muted" className="text-2xs mt-0.5">
                Select multiple
              </Text>
            </TouchableOpacity>
          </View>

          {choiceType === 'MULTIPLE_CHOICE' && (
            <View className="pt-2">
              <TextInput
                label="Maximum Choices Allowed"
                placeholder="2"
                keyboardType="numeric"
                value={String(maxChoices)}
                onChangeText={(val) =>
                  onChangeField('maxChoices', parseInt(val, 10) || 2)
                }
                helperText={`Voters can select up to this many options (max: ${options.length}).`}
              />
            </View>
          )}
        </View>

        {/* Voting Mode (User vs Unit) */}
        <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
          <View className="flex-row items-center gap-2">
            <Icon as={Users} size={16} className="text-primary" />
            <Text className="text-sm font-bold text-foreground">Voting Mode</Text>
          </View>

          <View className="flex-row gap-3">
            <TouchableOpacity
              accessibilityState={{ selected: votingMode === 'ONE_PER_USER' }}
              onPress={() => onChangeField('votingMode', 'ONE_PER_USER')}
              activeOpacity={0.7}
              className={cn(
                'flex-1 p-3 rounded-xl border bg-card items-center justify-center',
                votingMode === 'ONE_PER_USER'
                  ? 'border-primary shadow-xs'
                  : 'border-border'
              )}
              accessibilityRole="button"
            >
              {votingMode === 'ONE_PER_USER' && (
                <View pointerEvents="none" className="absolute inset-0 rounded-xl bg-primary/10" />
              )}
              <Text
                className={cn(
                  'text-xs font-bold',
                  votingMode === 'ONE_PER_USER' ? 'text-primary-ink' : 'text-foreground'
                )}
              >
                One Vote Per Person
              </Text>
              <Text variant="muted" className="text-2xs mt-0.5 text-center">
                Every resident votes
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityState={{ selected: votingMode === 'ONE_PER_UNIT' }}
              onPress={() => onChangeField('votingMode', 'ONE_PER_UNIT')}
              activeOpacity={0.7}
              className={cn(
                'flex-1 p-3 rounded-xl border bg-card items-center justify-center',
                votingMode === 'ONE_PER_UNIT'
                  ? 'border-primary shadow-xs'
                  : 'border-border'
              )}
              accessibilityRole="button"
            >
              {votingMode === 'ONE_PER_UNIT' && (
                <View pointerEvents="none" className="absolute inset-0 rounded-xl bg-primary/10" />
              )}
              <Text
                className={cn(
                  'text-xs font-bold',
                  votingMode === 'ONE_PER_UNIT' ? 'text-primary-ink' : 'text-foreground'
                )}
              >
                One Vote Per Unit
              </Text>
              <Text variant="muted" className="text-2xs mt-0.5 text-center">
                Apartment mutex lock
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Results Visibility */}
        <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
          <View className="flex-row items-center gap-2">
            <Icon as={Eye} size={16} className="text-primary" />
            <Text className="text-sm font-bold text-foreground">Results Visibility</Text>
          </View>

          <View className="flex-row flex-wrap gap-2">
            {[
              { label: 'Live Always', value: 'ALWAYS' },
              { label: 'After Voting', value: 'AFTER_VOTE' },
              { label: 'After Poll Closes', value: 'AFTER_EXPIRY' },
              { label: 'Admin Only', value: 'ADMIN_ONLY' },
            ].map((vis) => {
              const isSelected = resultsVisibility === vis.value;
              return (
                <TouchableOpacity
                  accessibilityState={{ selected: !!isSelected }}
                  key={vis.value}
                  onPress={() => onChangeField('resultsVisibility', vis.value)}
                  activeOpacity={0.7}
                  className={cn(
                    'px-4 py-3 rounded-xl border bg-card',
                    isSelected
                      ? 'border-primary shadow-xs'
                      : 'border-border', 'min-h-[2.75rem] justify-center')}
                  accessibilityRole="button"
                >
                  {isSelected && (
                    <View pointerEvents="none" className="absolute inset-0 rounded-xl bg-primary/10" />
                  )}
                  <Text
                    className={cn(
                      'text-xs font-bold',
                      isSelected ? 'text-primary-ink' : 'text-foreground'
                    )}
                  >
                    {vis.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Quorum Percentage Presets */}
        <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
          <View className="flex-row items-center gap-2">
            <Icon as={Percent} size={16} className="text-primary" />
            <Text className="text-sm font-bold text-foreground">Minimum Quorum</Text>
          </View>
          <Text variant="muted" className="text-xs">
            Minimum percentage of eligible voters needed for poll outcome to be legally binding.
          </Text>

          <View className="flex-row gap-2">
            {QUORUM_PRESETS.map((pct) => {
              const isSelected = quorumPercentage === pct;
              return (
                <TouchableOpacity
                  accessibilityState={{ selected: !!isSelected }}
                  key={pct}
                  onPress={() => onChangeField('quorumPercentage', pct)}
                  activeOpacity={0.7}
                  className={cn(
                    'flex-1 py-3 rounded-xl border items-center justify-center',
                    isSelected
                      ? 'border-primary bg-primary shadow-xs'
                      : 'border-border bg-card', 'min-h-[2.75rem]')}
                  accessibilityRole="button"
                >
                  <Text
                    className={cn(
                      'text-xs font-bold',
                      isSelected ? 'text-primary-foreground' : 'text-foreground'
                    )}
                  >
                    {pct === 0 ? 'No Quorum' : `${pct}%`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Anonymous Ballot Toggle */}
        <View className="rounded-3xl bg-card border border-border p-4 shadow-sm">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-3 flex-1 me-3 min-w-0">
              <View className="h-11 w-11 rounded-xl bg-info-soft items-center justify-center shrink-0">
                <Icon as={Lock} size={18} className="text-info" />
              </View>
              <View className="flex-1 min-w-0">
                <Text className="text-sm font-bold text-foreground">Anonymous Voting</Text>
                <Text variant="muted" className="text-xs">
                  Voter identities and apartment numbers are hidden from tally reports.
                </Text>
              </View>
            </View>
            <Switch
              accessibilityLabel={"Anonymous Voting"}
              value={isAnonymous}
              onValueChange={(val: boolean) => onChangeField('isAnonymous', val)}
              trackColor={{ false: colors.input, true: colors.success }}
              thumbColor={brand.white}
            />
          </View>
        </View>
      </ResponsiveContainer>
    </KeyboardAwareScrollView>
  );
};

export default PollConfigStep;
