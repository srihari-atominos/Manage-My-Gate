import React, { useState } from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { TextInput } from '@/components/forms/TextInput';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { KeyRound, Search, X } from 'lucide-react-native';

export interface ManualCodeEntrySheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmitCode: (code: string) => void;
  loading?: boolean;
  title?: string;
  description?: string;
  placeholder?: string;
  label?: string;
  keyboardType?: 'default' | 'number-pad' | 'numeric';
}

export const ManualCodeEntrySheet: React.FC<ManualCodeEntrySheetProps> = ({
  visible,
  onClose,
  onSubmitCode,
  loading = false,
  title = 'Manual Pass Code Verification',
  description = 'If the optical QR code cannot be scanned, manually enter the 6-digit PIN or reference pass code.',
  placeholder = 'e.g. 982341 or BK-982341',
  label = 'Pass Reference / PIN Code',
  keyboardType = 'default',
}) => {
  const [code, setCode] = useState('');
  const [inputError, setInputError] = useState<string | undefined>(undefined);

  const handleSubmit = () => {
    const trimmed = code.trim();
    if (!trimmed) {
      setInputError('Please enter a valid pass code or PIN.');
      return;
    }
    setInputError(undefined);
    onSubmitCode(trimmed);
  };

  const handleClose = () => {
    setCode('');
    setInputError(undefined);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={handleClose} title={title}>
      <View className="gap-4 pb-2">
        {Boolean(description) && (
          <Text className="text-xs font-medium text-muted-foreground">
            {description}
          </Text>
        )}

        <TextInput
          label={label}
          placeholder={placeholder}
          value={code}
          onChangeText={(val) => {
            setCode(val);
            if (inputError) setInputError(undefined);
          }}
          error={inputError}
          keyboardType={keyboardType}
          autoCapitalize="characters"
          leftIcon={KeyRound}
          inputClassName="font-mono text-base tracking-widest uppercase font-bold"
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
        />

        {/* Actions */}
        <View className="gap-2.5 pt-1">
          <Button
            variant="default"
            onPress={handleSubmit}
            disabled={!code.trim() || loading}
            leftIcon={Search}
            className="w-full"
            accessibilityRole="button"
            accessibilityLabel="Verify Pass Code"
          >
            {loading ? 'Verifying Code...' : 'Verify Pass Code'}
          </Button>

          <Button
            variant="outline"
            onPress={handleClose}
            disabled={loading}
            leftIcon={X}
            className="w-full"
            accessibilityRole="button"
            accessibilityLabel="Cancel Manual Entry"
          >
            Cancel
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
};

export default ManualCodeEntrySheet;
