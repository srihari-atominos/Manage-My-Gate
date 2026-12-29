import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { CallButton } from '@/components/ui/CallButton';
import { Text } from '@/components/ui/text';
import type { VillaOption } from '@/src/features/villa/hooks/useVillaResidentOptions';
import { flatsToAsk, residentsToCall } from '@/src/features/visitor/utils/askAgain';
import type { WalkInBatchGroup } from '@/src/features/visitor/utils/groupWalkInsByBatch';
import { useTranslation } from '@/src/utils/i18n';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { useRouter } from '@/src/utils/safeRouter';
import { useSelector } from 'react-redux';
import { selectAuthUser } from '@/src/features/auth/store/authSelectors';

/**
 * The one call button of a walk-in, at the end of the visitor's name. It calls whoever can move things
 * on: the resident while an answer is missing or was no, otherwise the visitor. It never dials the visitor
 * for an approval: without a resident's number it says so and offers the Directory.
 */
export function WalkInCallButton({ group, flats }: { group: WalkInBatchGroup; flats: VillaOption[] }) {
  const { t } = useTranslation();
  const [choosing, setChoosing] = useState(false);
  const { visitorName, phone } = group.primary;
  const router = useRouter();
  const user = useSelector(selectAuthUser) as any;
  const toAsk = flatsToAsk(group);
  const residents = residentsToCall(toAsk, flats);
  const callResident = t('gate_call_resident', 'Call resident');

  if (toAsk.length === 0) {
    return <CallButton phone={phone} label={t('gate_call_visitor', 'Call visitor {name}', { name: visitorName })} />;
  }
  if (residents.length === 0) {
    const explain = () => {
      const canSearch = isFeatureAllowedForUser({ id: 'community_directory', permission: 'directory:read' }, user);
      Alert.alert(
        t('gate_no_resident_number', 'No resident number'),
        t('gate_no_resident_number_help', 'This request has no resident phone number. Find the resident in the Directory.'),
        canSearch
          ? [
              { text: t('cancel', 'Cancel'), style: 'cancel' },
              { text: t('directory', 'Directory'), onPress: () => router.push('/(resident)/directory' as any) },
            ]
          : undefined
      );
    };
    return <CallButton label={callResident} onPress={explain} />;
  }
  if (residents.length === 1) {
    return <CallButton phone={residents[0].phone} label={`${callResident} ${residents[0].name}`} />;
  }
  return (
    <>
      <CallButton phone={residents[0].phone} label={callResident} onPress={() => setChoosing(true)} />
      <BottomSheet visible={choosing} onClose={() => setChoosing(false)} title={callResident}>
        {residents.map((resident) => (
          <View key={resident.phone} className="min-h-16 flex-row items-center gap-3 border-b border-border py-2">
            <Text skipTranslate numberOfLines={2} className="min-w-0 flex-1 text-base leading-7 font-semibold text-foreground">
              {resident.name || resident.phone}
            </Text>
            <CallButton phone={resident.phone} size="lg" label={`${callResident} ${resident.name}`} />
          </View>
        ))}
      </BottomSheet>
    </>
  );
}
