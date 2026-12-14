import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Plus, Trash2 } from 'lucide-react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Button } from '@/components/common/Button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/src/utils/i18n';

/**
 * CreatePollModal Component (Pure JSX)
 * BottomSheet form modal for creating a new community poll with full governance attributes:
 * - Question, Description
 * - Options (2 to 10 options)
 * - Quorum Percentage
 * - Choice Type (SINGLE_CHOICE / MULTIPLE_CHOICE)
 * - Voting Mode (ONE_PER_USER / ONE_PER_UNIT)
 * - Results Visibility (ALWAYS / AFTER_VOTE / AFTER_EXPIRY / ADMIN_ONLY)
 * - Anonymous toggle
 */
export function CreatePollModal({
  visible,
  onClose,
  onSubmit,
  loading = false,
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [question, setQuestion] = useState('');
  const [description, setDescription] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [quorumPercentage, setQuorumPercentage] = useState('0');
  const [choiceType, setChoiceType] = useState('SINGLE_CHOICE');
  const [maxChoices, setMaxChoices] = useState('1');
  const [votingMode, setVotingMode] = useState('ONE_PER_USER');
  const [resultsVisibility, setResultsVisibility] = useState('ALWAYS');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [validationError, setValidationError] = useState('');

  // Default end date 7 days from now
  const defaultEndDate = new Date();
  defaultEndDate.setDate(defaultEndDate.getDate() + 7);
  const [endDate, setEndDate] = useState(defaultEndDate.toISOString().slice(0, 10));

  const handleAddOption = () => {
    if (options.length < 10) {
      setOptions([...options, '']);
    }
  };

  const handleRemoveOption = (index) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index));
    }
  };

  const handleOptionChange = (text, index) => {
    const updated = [...options];
    updated[index] = text;
    setOptions(updated);
  };

  const resetForm = () => {
    setQuestion('');
    setDescription('');
    setOptions(['', '']);
    setQuorumPercentage('0');
    setChoiceType('SINGLE_CHOICE');
    setMaxChoices('1');
    setVotingMode('ONE_PER_USER');
    setResultsVisibility('ALWAYS');
    setIsAnonymous(false);
    setValidationError('');
  };

  const handleSubmit = async () => {
    setValidationError('');
    if (question.trim().length < 5) {
      setValidationError('Poll question must be at least 5 characters.');
      return;
    }

    const validOptions = options.map((opt) => opt.trim()).filter((opt) => opt.length > 0);
    if (validOptions.length < 2) {
      setValidationError('Please provide at least 2 non-empty options.');
      return;
    }

    // Check unique options
    const uniqueOptions = new Set(validOptions.map((o) => o.toLowerCase()));
    if (uniqueOptions.size !== validOptions.length) {
      setValidationError('All poll options must be unique.');
      return;
    }

    const payload = {
      question: question.trim(),
      description: description.trim() || undefined,
      options: validOptions.map((text) => ({ text })),
      quorumPercentage: parseInt(quorumPercentage, 10) || 0,
      choiceType,
      maxChoices: choiceType === 'MULTIPLE_CHOICE' ? parseInt(maxChoices, 10) || 2 : 1,
      votingMode,
      resultsVisibility,
      isAnonymous,
      status: 'Active',
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };

    try {
      await onSubmit(payload);
      resetForm();
      onClose();
    } catch (err) {
      setValidationError(err?.message || 'Failed to create poll');
    }
  };

  const choiceTypeOptions = [
    { label: `${t('single_choice', 'Single Choice')} (1 Option)`, value: 'SINGLE_CHOICE' },
    { label: `${t('multiple_choice', 'Multiple Choice')} (Select Multiple)`, value: 'MULTIPLE_CHOICE' },
  ];

  const votingModeOptions = [
    { label: t('one_vote_per_person', 'One Vote per Registered User'), value: 'ONE_PER_USER' },
    { label: t('one_vote_per_unit', 'One Vote per Unit / Villa'), value: 'ONE_PER_UNIT' },
  ];

  const resultsVisibilityOptions = [
    { label: t('live_always', 'Always Visible (Live)'), value: 'ALWAYS' },
    { label: t('after_voting', 'Visible After Voting'), value: 'AFTER_VOTE' },
    { label: t('after_poll_closes', 'Visible After Expiry / Close'), value: 'AFTER_EXPIRY' },
    { label: t('admin_only', 'Admin Only'), value: 'ADMIN_ONLY' },
  ];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('create_community_poll', 'Create Community Poll')}
    >
      <View className="py-2">
        {/* Validation error */}
        {Boolean(validationError) && (
          <View
            accessibilityRole="alert"
            className="mb-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
          >
            <Text className="text-xs font-semibold text-danger">{validationError}</Text>
          </View>
        )}

        {/* Question Input */}
        <View className="mb-3">
          <TextInput
            label={`${t('question', 'Question')} *`}
            placeholder="e.g. Should we renovate the clubhouse pool?"
            value={question}
            onChangeText={(t) => {
              setQuestion(t);
              setValidationError('');
            }}
          />
        </View>

        {/* Description Input */}
        <View className="mb-3">
          <TextInput
            label={`${t('description', 'Description')} (${t('optional', 'Optional')})`}
            placeholder="Provide context or budget constraints..."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={2}
          />
        </View>

        {/* Options List */}
        <View className="mb-4">
          <View className="mb-2 flex-row items-center justify-between gap-2">
            <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground">
              {t('poll_options', 'Poll Options')} (2 to 10) *
            </Text>
            {options.length < 10 && (
              <TouchableOpacity
                onPress={handleAddOption}
                hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                className="shrink-0 flex-row items-center gap-1 min-h-[2.75rem]"
                accessibilityRole="button"
                accessibilityLabel="Add Option"
              >
                <Plus size={16} color={colors.primaryInk} />
                <Text className="text-xs font-semibold text-primary-ink">{t('add_option', 'Add Option')}</Text>
              </TouchableOpacity>
            )}
          </View>

          <View className="gap-2">
            {options.map((opt, index) => (
              <View key={index} className="flex-row items-center gap-2">
                <View className="flex-1">
                  <TextInput
                    accessibilityLabel={`${t('option', 'Option')} ${index + 1}`}
                    placeholder={`${t('option', 'Option')} ${index + 1}`}
                    value={opt}
                    onChangeText={(t) => handleOptionChange(t, index)}
                  />
                </View>
                {options.length > 2 && (
                  <TouchableOpacity
                    onPress={() => handleRemoveOption(index)}
                    className="h-touch w-touch items-center justify-center rounded-xl bg-danger-soft"
                    accessibilityRole="button"
                    accessibilityLabel={`Remove Option ${index + 1}`}
                  >
                    <Trash2 size={18} color={colors.danger} />
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        </View>

        {/* Choice Type Dropdown */}
        <View className="mb-3">
          <DropdownSelect
            label={t('ballot_selection_type', 'Ballot Selection Type')}
            options={choiceTypeOptions}
            value={choiceType}
            onValueChange={setChoiceType}
          />
        </View>

        {/* Max choices for multiple choice */}
        {choiceType === 'MULTIPLE_CHOICE' && (
          <View className="mb-3">
            <TextInput
              label={t('maximum_selectable_choices', 'Maximum Selectable Choices')}
              placeholder="e.g. 2"
              keyboardType="number-pad"
              value={maxChoices}
              onChangeText={setMaxChoices}
            />
          </View>
        )}

        {/* Voting Mode */}
        <View className="mb-3">
          <DropdownSelect
            label={t('voting_governance_mode', 'Voting Governance Mode')}
            options={votingModeOptions}
            value={votingMode}
            onValueChange={setVotingMode}
          />
        </View>

        {/* Results Visibility */}
        <View className="mb-3">
          <DropdownSelect
            label={t('results_visibility_policy', 'Results Visibility Policy')}
            options={resultsVisibilityOptions}
            value={resultsVisibility}
            onValueChange={setResultsVisibility}
          />
        </View>

        {/* Quorum Percentage Input */}
        <View className="mb-3">
          <TextInput
            label={t('quorum_percentage_requirement', 'Quorum Percentage Requirement (0-100%)')}
            placeholder="0 for no quorum"
            keyboardType="number-pad"
            value={quorumPercentage}
            onChangeText={setQuorumPercentage}
          />
        </View>

        {/* Anonymous Ballot Toggle */}
        <TouchableOpacity
          onPress={() => setIsAnonymous(!isAnonymous)}
          activeOpacity={0.7}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isAnonymous }}
          className="mb-5 min-h-touch flex-row items-center justify-between gap-3 rounded-xl border border-input bg-card p-4"
        >
          <View className="min-w-0 flex-1">
            <Text className="text-sm font-semibold text-foreground">{t('anonymous_ballot', 'Anonymous Ballot')}</Text>
            <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
              {t('anonymous_voting_desc', 'Voter identities and choice selections remain encrypted & concealed')}
            </Text>
          </View>
          <View
            className={`h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
              isAnonymous ? 'bg-primary border-primary' : 'border-muted-foreground'
            }`}
          >
            {isAnonymous && <Text className="text-xs font-bold text-primary-foreground">✓</Text>}
          </View>
        </TouchableOpacity>

        {/* Action Buttons */}
        <View className="flex-row items-center gap-3 pt-2 pb-6">
          <Button
            variant="outline"
            className="flex-1"
            onPress={onClose}
            disabled={loading}
          >
            <Text className="text-sm font-bold text-foreground">{t('cancel', 'Cancel')}</Text>
          </Button>
          <Button
            variant="default"
            className="flex-1"
            onPress={handleSubmit}
            loading={loading}
          >
            <Text className="text-sm font-bold text-primary-foreground">{t('create_poll', 'Create Poll')}</Text>
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
}

export default CreatePollModal;
