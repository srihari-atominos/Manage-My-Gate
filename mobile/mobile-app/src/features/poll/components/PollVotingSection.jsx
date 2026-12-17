import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { CheckSquare, Square } from 'lucide-react-native';
import { Button } from '@/components/common/Button';
import { TextInput } from '@/components/forms/TextInput';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/src/utils/i18n';

/**
 * PollVotingSection Component (Pure JSX)
 * Handles interactive voting for:
 * - SINGLE_CHOICE (radio selection)
 * - MULTIPLE_CHOICE (checkbox selection up to maxChoices)
 * - ONE_PER_UNIT (requires entering/confirming unit number)
 */
export function PollVotingSection({
  poll,
  onVote,
  submitting = false,
  userUnit = '',
}) {
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();
  // Selected options state. Hooks run before the early return: a poll closing live would otherwise
  // change the hook order and crash React.
  const [selectedIndices, setSelectedIndices] = useState(poll?.votedOptions?.length ? poll.votedOptions : (poll?.votedOptionIndex != null ? [poll.votedOptionIndex] : []));
  const [unitNumber, setUnitNumber] = useState(userUnit || '');
  const [validationError, setValidationError] = useState('');

  if (!poll || poll.status !== 'Active') return null;

  const isMultiple = poll.choiceType === 'MULTIPLE_CHOICE';
  const maxChoices = poll.maxChoices || (isMultiple ? poll.options.length : 1);
  const isPerUnit = poll.votingMode === 'ONE_PER_UNIT';

  const handleToggleOption = (index) => {
    if (submitting) return;
    setValidationError('');
    if (isMultiple) {
      if (selectedIndices.includes(index)) {
        setSelectedIndices(selectedIndices.filter((i) => i !== index));
      } else {
        if (selectedIndices.length >= maxChoices) {
          setValidationError(`You can select at most ${maxChoices} options.`);
          return;
        }
        setSelectedIndices([...selectedIndices, index]);
      }
    } else {
      setSelectedIndices([index]);
      
      // Auto-submit for standard single choice polls
      if (!isPerUnit) {
        onVote({
          optionIndex: index,
          selectedOptions: [index],
          selectedOptionIndices: [index],
          optionIndices: [index],
          selectedOptionIndex: index,
        });
      }
    }
  };

  const handleSubmitVote = () => {
    if (selectedIndices.length === 0) {
      setValidationError('Please select at least one option.');
      return;
    }

    if (isPerUnit && !unitNumber.trim()) {
      setValidationError('Unit number is required for per-unit voting.');
      return;
    }

    const votePayload = {
      optionIndex: selectedIndices[0],
      selectedOptions: selectedIndices,
      selectedOptionIndices: selectedIndices,
      optionIndices: selectedIndices,
      selectedOptionIndex: selectedIndices[0],
    };

    if (isPerUnit) {
      votePayload.unitNumber = unitNumber.trim();
    }

    onVote(votePayload);
  };

  return (
    <View className="mb-4 rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
      <View className="mb-4">
        <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">
          {t('cast_your_vote', 'Cast Your Vote')}
        </Text>
        <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
          {isMultiple
            ? `Select up to ${maxChoices} options`
            : 'Select one option'}
          {isPerUnit ? ' • One vote recorded per residential unit' : ''}
        </Text>
      </View>

      {/* Options List */}
      <View className="mb-4 gap-2">
        {poll.options?.map((opt, index) => {
          const isSelected = selectedIndices.includes(index);

          return (
            <TouchableOpacity
              key={opt._id || index}
              onPress={() => handleToggleOption(index)}
              disabled={submitting}
              activeOpacity={0.7}
              accessibilityRole={isMultiple ? 'checkbox' : 'radio'}
              accessibilityState={{ checked: isSelected }}
              className={cn(
                'min-h-touch flex-row items-center gap-3 rounded-xl border px-4 py-3',
                isSelected
                  ? 'border-primary bg-primary/10'
                  : 'border-border bg-card',
                submitting && 'opacity-60'
              )}
            >
              {/* Radio or Checkbox icon */}
              <View className="shrink-0">
                {isMultiple ? (
                  isSelected ? (
                    <CheckSquare size={20} color={colors.primary} />
                  ) : (
                    <Square size={20} color={colors.subtle} />
                  )
                ) : (
                  <View
                    className={cn(
                      'h-5 w-5 items-center justify-center rounded-full border',
                      isSelected ? 'border-primary bg-primary' : 'border-muted-foreground'
                    )}
                  >
                    {isSelected && <View className="h-2 w-2 rounded-full bg-primary-foreground" />}
                  </View>
                )}
              </View>

              <Text
                className={cn(
                  'min-w-0 flex-1 text-sm text-foreground',
                  isSelected ? 'font-bold' : 'font-medium'
                )}
              >
                {translateText(opt.text)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Unit Number Input for ONE_PER_UNIT mode */}
      {isPerUnit && (
        <View className="mb-4">
          <TextInput
            label={t('residential_unit_villa_number', 'Residential Unit / Villa Number')}
            placeholder="e.g. Villa 104 or Apt 4B"
            value={unitNumber}
            onChangeText={(text) => {
              setUnitNumber(text);
              setValidationError('');
            }}
            error={!unitNumber && validationError ? validationError : undefined}
          />
          <Text className="mt-2 text-2xs font-medium text-muted-foreground">
            Official community ballot: Only one ballot is counted per unit.
          </Text>
        </View>
      )}

      {/* Validation error notice */}
      {Boolean(validationError) && (
        <View
          accessibilityRole="alert"
          className="mb-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
        >
          <Text className="text-xs font-medium text-danger">{validationError}</Text>
        </View>
      )}

      {/* Submit Button */}
      {(isMultiple || isPerUnit) && (
        <Button
          variant="default"
          size="lg"
          onPress={handleSubmitVote}
          loading={submitting}
          disabled={submitting || selectedIndices.length === 0}
          accessibilityRole="button"
          accessibilityLabel="Submit Ballot"
        >
          <Text className="text-base font-bold text-primary-foreground">
            {(poll.votedOptions?.length || poll.votedOptionIndex != null) 
              ? t('update_vote', 'Update Vote') 
              : t('submit_ballot', 'Submit Ballot')}
          </Text>
        </Button>
      )}
    </View>
  );
}

export default PollVotingSection;



