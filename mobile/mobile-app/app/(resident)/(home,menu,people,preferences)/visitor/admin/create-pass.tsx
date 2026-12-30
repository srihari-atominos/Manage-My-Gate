import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSelector } from 'react-redux';
import { useBackInterceptor } from '@/components/navigation/useBackInterceptor';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { selectActiveOrgId, selectAuthUser } from '@/src/features/auth/store/authSelectors';
import { PassPurposePicker } from '@/src/features/visitor/components/admin/PassPurposePicker';
import { VisitorPassWizard } from '@/src/features/visitor/components/wizard/VisitorPassWizard';
import { useAdminVisitor } from '@/src/features/visitor/hooks/useAdminVisitor';
import { useLiveVisitorConfig } from '@/src/features/visitor/hooks/useLiveVisitorConfig';
import { passPurposesFor, type PassPurpose } from '@/src/features/visitor/utils/passPurpose';
import { getAllowedVisitorPassTypes } from '@/src/features/visitor/utils/visitorPassPermissions';
import { useRouter } from '@/src/utils/safeRouter';

export default function AdminCreatePassScreen() {
  const router = useRouter();
  const authUser = useSelector(selectAuthUser);
  const activeOrgId = useSelector(selectActiveOrgId);
  const liveUser = useLiveVisitorConfig(authUser);
  const { createAdminPass } = useAdminVisitor();
  const choices = useMemo(() => passPurposesFor(getAllowedVisitorPassTypes(liveUser, 'communityPass')), [liveUser]);
  const [picked, setPicked] = useState<PassPurpose | null>(null);
  /** A new number starts an empty form. */
  const [round, setRound] = useState(0);
  // With one choice there is nothing to ask.
  const purpose = choices.length === 1 ? choices[0] : choices.find((choice) => choice.purpose === picked);

  const leave = () => router.back();
  const back = () => {
    if (picked && choices.length > 1) setPicked(null);
    else leave();
  };

  return (
    <ScreenShell title="Create pass" hideHeader hideBottomNav>
      <BackToChoices active={Boolean(purpose) && choices.length > 1} onBack={() => setPicked(null)} />
      <View className="flex-1 bg-background">
        {purpose ? (
          <VisitorPassWizard
            key={`${purpose.purpose}-${round}`}
            purpose={purpose}
            initialType={purpose.types[0]}
            roleContext={{ role: 'ADMIN', orgId: activeOrgId, createdById: authUser?.id || authUser?._id, destinations: [] }}
            onSubmitPass={createAdminPass}
            onClose={back}
            onDone={leave}
            onCreateAnother={() => {
              setPicked(null);
              setRound((n) => n + 1);
            }}
          />
        ) : (
          <PassPurposePicker choices={choices} onPick={(choice) => setPicked(choice.purpose)} onBack={leave} />
        )}
      </View>
    </ScreenShell>
  );
}

/** Android's back button goes to the three choices first. Inside the shell, which owns that button. */
function BackToChoices({ active, onBack }: { active: boolean; onBack: () => void }) {
  useBackInterceptor(() => {
    if (!active) return false;
    onBack();
    return true;
  });
  return null;
}
