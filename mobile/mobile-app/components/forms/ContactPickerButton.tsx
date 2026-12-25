import React, { useState } from 'react';
import { View, TouchableOpacity, Modal, Pressable } from 'react-native';
import { BookUser, Phone } from 'lucide-react-native';
import { useContactPicker, type ContactPhoneOption, type PickedContact } from '../../src/hooks/useContactPicker';
import { Text } from '../ui/text';
import { useTheme } from '../../lib/theme/useTheme';

export interface ContactSelection {
  name: string;
  /** E.164 when parseable; '' when the contact has no number. */
  phone: string;
  email?: string;
}

interface ContactPickerButtonProps {
  onPick: (selection: ContactSelection) => void;
  testID?: string;
}

/**
 * Small icon button placed inside a phone field. Opens the system contact
 * picker; when the contact has several numbers the user chooses one.
 * Renders nothing on web.
 */
export const ContactPickerButton: React.FC<ContactPickerButtonProps> = ({ onPick, testID }) => {
  const { pickContact, isSupported } = useContactPicker();
  const [pending, setPending] = useState<PickedContact | null>(null);
  const { colors } = useTheme();

  if (!isSupported) return null;

  const finish = (contact: PickedContact, option?: ContactPhoneOption) => {
    setPending(null);
    onPick({ name: contact.name, phone: option?.phone || '', email: contact.email });
  };

  const handlePress = async () => {
    const contact = await pickContact();
    if (!contact) return;
    if (contact.phones.length > 1) setPending(contact);
    else finish(contact, contact.phones[0]);
  };

  return (
    <>
      <View style={{ justifyContent: 'center', alignItems: 'center', zIndex: 10, elevation: 10, marginLeft: 8 }}>
        <TouchableOpacity
          onPress={handlePress}
          className="h-9 w-9 items-center justify-center rounded-full bg-primary/10"
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel="Choose from contacts"
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          testID={testID || 'contact-picker-button'}
        >
          <BookUser size={20} color={colors.primaryInk} />
        </TouchableOpacity>
      </View>

      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={!!pending} transparent statusBarTranslucent animationType="fade" onRequestClose={() => setPending(null)}>
        <Pressable
          accessibilityRole="button"
          className="flex-1 items-center justify-center p-4 active:opacity-70"
          style={{ backgroundColor: colors.overlay }}
          onPress={() => setPending(null)}
        >
          <Pressable accessible={false} className="w-full max-w-sm rounded-3xl bg-popover p-5 shadow-2xl" onPress={(e) => e.stopPropagation()}>
            <Text className="text-lg font-bold tracking-tight text-foreground" accessibilityRole="header">
              {pending?.name || 'Choose a number'}
            </Text>
            <Text className="mb-3 mt-1 text-xs font-medium text-muted-foreground">This contact has more than one number.</Text>
            {pending?.phones.map((option) => (
              <TouchableOpacity
                key={option.phone}
                onPress={() => pending && finish(pending, option)}
                className="mb-1 min-h-[3.25rem] flex-row items-center gap-3 rounded-xl px-3 py-2 active:bg-muted"
                accessibilityRole="button"
              >
                <View className="h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                  <Phone size={16} color={colors.primaryInk} />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="text-sm font-semibold text-foreground">{option.display}</Text>
                  {Boolean(option.label) && (
                    <Text className="text-xs capitalize text-muted-foreground">{option.label}</Text>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

export default ContactPickerButton;
