import React, { useState } from 'react';
import { Alert } from 'react-native';
import { ContactRound } from 'lucide-react-native';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { SettingToggleRow } from '@/src/features/settings/components/SettingToggleRow';
import { useTranslation } from '@/src/utils/i18n';

/** Whether neighbours find this resident in the Directory. Off until the resident turns it on. */
export function ShareProfileSetting() {
  const { user, updateProfile } = useAuth();
  const { t } = useTranslation();
  const saved = (user as any)?.shareProfileInDirectory === true;
  // What was just asked for, shown while the server is saving it.
  const [asked, setAsked] = useState<boolean | null>(null);

  const change = async (share: boolean) => {
    setAsked(share);
    // The number is one of the things being shared, so an older "hide my phone" gives way.
    const result: any = await updateProfile({ shareProfileInDirectory: share, ...(share ? { showPhoneInDirectory: true } : {}) });
    setAsked(null);
    if (result?.meta?.requestStatus === 'rejected') {
      Alert.alert(t('share_profile_failed', 'Not saved'), t('share_profile_failed_note', 'Your choice was not saved. Check the connection and try again.'));
    }
  };

  return (
    <SettingToggleRow
      label={t('share_profile', 'Show my profile to residents')}
      description={t(
        'share_profile_note',
        'Neighbours can see your name, mobile number and email. When off, they do not see you at all. Security and community admin always can.'
      )}
      icon={ContactRound}
      value={asked ?? saved}
      onValueChange={change}
      disabled={asked !== null}
    />
  );
}
