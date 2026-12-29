import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useSelector } from 'react-redux';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { VisitorPassWizard } from '@/src/features/visitor/components/wizard/VisitorPassWizard';
import { AdminVillaFilterSheet } from '@/src/features/visitor/components/admin/AdminVillaFilterSheet';
import { AdminPassSetupData } from '@/src/features/visitor/components/admin/AdminPassSetupStep';
import { useAdminVisitor } from '@/src/features/visitor/hooks/useAdminVisitor';
import { selectActiveOrgId, selectAuthUser } from '@/src/features/auth/store/authSelectors';
import { PassTypeKey } from '@/src/features/visitor/mocks/visitorMocks';
import { getAllowedVisitorPassTypes } from '@/src/features/visitor/utils/visitorPassPermissions';
import { useLiveVisitorConfig } from '@/src/features/visitor/hooks/useLiveVisitorConfig';
import { Building2, Filter } from 'lucide-react-native';

export default function AdminCreatePassScreen() {
  const router = useRouter();
  const routeParams = useLocalSearchParams<{ type?: string }>();
  const authUser = useSelector(selectAuthUser);
  const liveUser = useLiveVisitorConfig(authUser);
  const activeOrgId = useSelector(selectActiveOrgId);
  const { createAdminPass } = useAdminVisitor();

  // Single target shared by the header picker and the wizard's scope step, so what the
  // header shows is always what the created pass targets.
  const [adminScope, setAdminScope] = useState<AdminPassSetupData>({ scope: 'COMMUNITY', destinations: [] });
  const selectedDestinations = adminScope.destinations || [];
  const targetVillaName =
    adminScope.scope === 'VILLA'
      ? selectedDestinations.length > 1
        ? `${selectedDestinations.length} villas / residents selected`
        : adminScope.villaName || selectedDestinations[0]?.villaName || 'Selected Destination'
      : 'Community Common Area';
  const [villaSheetOpen, setVillaSheetOpen] = useState(false);

  const allowedPassTypes = getAllowedVisitorPassTypes(liveUser, 'communityPass');
  const requestedType =
    routeParams.type && ['GUEST', 'GROUP', 'CAB', 'DELIVERY', 'SERVICE'].includes(routeParams.type.toUpperCase())
      ? (routeParams.type.toUpperCase() as PassTypeKey)
      : null;
  const initialType: PassTypeKey =
    requestedType && allowedPassTypes.includes(requestedType)
      ? requestedType
      : allowedPassTypes[0] || 'GUEST';

  const roleContext = {
    role: 'ADMIN' as const,
    orgId: activeOrgId,
    createdById: authUser?.id || authUser?._id,
    villaId: adminScope.villaId,
    destinations: adminScope.scope === 'VILLA' ? selectedDestinations : [],
  };

  return (
    <ScreenShell
      title="Admin Pass Creation"
      subtitle="Issue visitor pass on behalf of villa or community event"
      hideHeader
      hideBottomNav={true}
    >
      <View className="flex-1 bg-background">
        <VisitorPassWizard
          initialType={initialType}
          roleContext={roleContext}
          onSubmitPass={async (payload) => {
            return await createAdminPass(payload);
          }}
          onClose={() => router.back()}
          adminScope={adminScope}
          onAdminScopeChange={setAdminScope}
          renderExtraStepHeader={() => (
            <View className="px-4 py-2 bg-muted/40 border-b border-border flex-row items-center gap-2">
              <View className="flex-1 min-w-0 flex-row items-center gap-2">
                <Icon as={Building2} size={16} className="text-primary shrink-0" />
                <Text className="text-xs font-semibold text-muted-foreground shrink-0">Target:</Text>
                <Text className="flex-1 min-w-0 text-xs font-bold text-foreground" numberOfLines={1} ellipsizeMode="tail">
                  {targetVillaName}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setVillaSheetOpen(true)}
                activeOpacity={0.7}
                hitSlop={6}
                className="shrink-0 h-10 flex-row items-center justify-center gap-1 bg-primary/10 px-3 rounded-xl border border-primary/20"
                accessibilityRole="button"
                accessibilityLabel="Change target destination"
              >
                <Text className="text-xs font-bold text-primary-ink">Change</Text>
                <Icon as={Filter} size={12} className="text-primary-ink ms-0.5" />
              </TouchableOpacity>
            </View>
          )}
        />

        <AdminVillaFilterSheet
          visible={villaSheetOpen}
          mode="multi"
          maxSelections={50}
          title="Select Villas & Residents"
          selectedDestinations={selectedDestinations}
          onClose={() => setVillaSheetOpen(false)}
          onSelectVilla={() => {}}
          onConfirmMulti={(destinations) => {
            if (destinations.length === 0) {
              setAdminScope({ scope: 'COMMUNITY', destinations: [] });
              return;
            }
            const first = destinations[0];
            setAdminScope({
              scope: 'VILLA',
              villaId: first.villaId,
              villaName:
                destinations.length === 1
                  ? first.residentName
                    ? `${first.residentName} (${first.villaName})`
                    : first.villaName
                  : `${destinations.length} villas / residents selected`,
              residentId: first.residentId,
              residentName: first.residentName,
              destinations,
            });
          }}
        />
      </View>
    </ScreenShell>
  );
}
