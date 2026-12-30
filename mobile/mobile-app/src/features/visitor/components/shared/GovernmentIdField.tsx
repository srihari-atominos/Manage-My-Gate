import React from 'react';
import { IdCard } from 'lucide-react-native';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { TextInput, type TextInputProps } from '@/components/forms/TextInput';
import { useTranslation } from '@/src/utils/i18n';
import { GOVERNMENT_IDS, GOVERNMENT_ID_TYPES, type GovernmentIdType } from '../../utils/governmentId';

const NONE = 'NONE';
const OPTIONS = [
  { value: NONE, label: 'No ID' },
  ...GOVERNMENT_ID_TYPES.map((value) => ({ value, label: GOVERNMENT_IDS[value].name })),
];

interface GovernmentIdFieldProps extends Pick<TextInputProps, 'className' | 'inputClassName' | 'labelClassName'> {
  type: GovernmentIdType | null;
  number: string;
  /** What an "Other" ID is, in the guard's words. */
  name: string;
  /** A new kind of ID starts empty. */
  onChange: (change: { idType?: GovernmentIdType | null; idNumber?: string; idName?: string }) => void;
  error?: string;
  nameError?: string;
}

/** Optional. The kind of ID decides what the number field is called, which keyboard opens and what can be typed. */
export function GovernmentIdField({ type, number, name, onChange, error, nameError, ...field }: GovernmentIdFieldProps) {
  const { t } = useTranslation();
  const id = type ? GOVERNMENT_IDS[type] : null;
  return (
    <>
      <DropdownSelect
        large
        label="Government ID (optional)"
        searchable={false}
        placeholder="Select"
        options={OPTIONS}
        value={type}
        onValueChange={(next) => {
          if (next !== type) onChange({ idType: next === NONE ? null : (next as GovernmentIdType), idNumber: '', idName: '' });
        }}
      />
      {type === 'Other' ? (
        <TextInput
          {...field}
          label={t('gate_id_name', 'Which ID is it?')}
          placeholder={t('gate_id_name_example', 'Passport')}
          value={name}
          onChangeText={(idName) => onChange({ idName })}
          autoCapitalize="words"
          maxLength={40}
          error={nameError}
          testID="walkin-id-name"
        />
      ) : null}
      {id ? (
        <TextInput
          {...field}
          // A keyboard already open would keep its old layout.
          key={type}
          label={t(`gate_id_${type}`, id.label)}
          placeholder={id.placeholder}
          value={number}
          onChangeText={(raw) => onChange({ idNumber: id.format(raw) })}
          keyboardType={id.keyboard}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={id.maxLength}
          leftIcon={IdCard}
          error={error}
          testID="walkin-id-number"
        />
      ) : null}
    </>
  );
}
