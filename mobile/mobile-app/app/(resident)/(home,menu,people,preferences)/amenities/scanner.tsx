/**
 * Amenity gate scanner route. Access check only; guards get the camera alone, everyone else the full console.
 */
import React from 'react';
import { Redirect } from 'expo-router';
import { AmenityGateConsole } from '@/src/features/amenities/components/AmenityGateConsole';
import { AmenityPassScanner } from '@/src/features/amenities/components/AmenityPassScanner';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { goBackToPrevious } from '@/src/utils/navTrail';
import { useRouter } from '@/src/utils/safeRouter';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

export default function AmenitySecurityGateScannerScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const isGuard = useUiPersona() === 'guard';

  const hasScannerAccess =
    isFeatureAllowedForUser({ id: 'amenities_scanner', permission: 'amenities:scanner' }, user) ||
    isFeatureAllowedForUser({ id: 'amenities_dashboard', permission: 'amenities:dashboard' }, user) ||
    isFeatureAllowedForUser({ id: 'amenities_master', permission: 'amenities:amenities' }, user);

  if (user && !hasScannerAccess) {
    if (isFeatureAllowedForUser({ id: 'amenities_discover', permission: 'amenities:discover' }, user)) {
      return <Redirect href={'/(resident)/amenities/discover' as any} />;
    }
    return <Redirect href={'/(resident)/dashboard' as any} />;
  }

  if (isGuard) {
    return (
      <AmenityPassScanner
        onExit={() => {
          if (goBackToPrevious(router as any)) return;
          if (router.canGoBack()) router.back();
          else router.replace('/(resident)/dashboard' as any);
        }}
      />
    );
  }
  return <AmenityGateConsole />;
}
