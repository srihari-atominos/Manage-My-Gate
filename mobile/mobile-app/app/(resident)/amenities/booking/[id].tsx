/**
 * Amenity Management Phase 6B.2 - Route: Resident Facility Booking Wizard
 * Thin route wrapper that retrieves authoritative facility data by route ID,
 * guards against non-ACTIVE facilities, and delegates orchestration to AmenityBookingWizard.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { AmenityFacility } from '@/src/features/amenities/types/amenityDomain.types';
import amenityManagementService from '@/src/features/amenities/services/amenityManagementService';
import { normalizeFacilityFromApi } from '@/src/features/amenities/utils/amenityPayloadMappers';
import { AmenityBookingWizard } from '@/src/features/amenities/components/wizard/AmenityBookingWizard';
import { AlertTriangle, ArrowLeft } from 'lucide-react-native';
import { AppLoader } from '@/components/ui/AppLoader';
import { useTheme } from '@/lib/theme';

export default function AmenityBookingRoute() {
  // `date` (YYYY-MM-DD) pre-selects a day, e.g. when arriving from the calendar.
  // `residentId`/`residentName` are set when amenity staff book for a resident.
  const { id, date, slot, headcount, notes, payOnline, step, residentId, residentName } = useLocalSearchParams<{
    id: string;
    date?: string;
    slot?: string;
    headcount?: string;
    notes?: string;
    payOnline?: string;
    step?: string;
    residentId?: string;
    residentName?: string;
  }>();
  const onBehalfOf = useMemo(
    () => (residentId ? { residentId, residentName: residentName || '' } : null),
    [residentId, residentName]
  );
  const router = useRouter();
  const { colors } = useTheme();

  const [facility, setFacility] = useState<AmenityFacility | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (!id) {
      setError('Facility ID is missing from navigation context.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    amenityManagementService
      .getFacilityById(id)
      .then((response) => {
        if (!isMounted) return;
        const rawData = (response?.data || response) as any;
        if (rawData && (rawData._id || rawData.id)) {
          const facilityData = normalizeFacilityFromApi(rawData);
          setFacility(facilityData);
        } else {
          setError('Facility record could not be found.');
        }
      })
      .catch((err: any) => {
        if (!isMounted) return;
        setError(err?.message || 'Failed to load facility details.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id]);

  // Loading State
  if (loading) {
    return (
      <ScreenShell title="Reserve Facility" subtitle="Loading facility..." loading>
        <View className="flex-1 items-center justify-center p-6">
          <AppLoader variant="block" />
          <Text variant="muted" className="mt-3 text-sm font-medium">Fetching facility details...</Text>
        </View>
      </ScreenShell>
    );
  }

  // Error State / Not Found
  if (error || !facility) {
    return (
      <ScreenShell title="Reserve Facility" subtitle="Facility unavailable" error={error}>
        <View className="flex-1 items-center justify-center p-6 gap-3">
          <View className="h-16 w-16 items-center justify-center rounded-3xl bg-danger-soft">
            <AlertTriangle size={28} color={colors.danger} />
          </View>
          <Text className="text-center text-lg font-bold tracking-tight text-foreground">
            Unable to Open Booking Wizard
          </Text>
          <Text variant="muted" className="max-w-xs text-center text-xs font-medium text-muted-foreground">
            {error || 'The requested facility does not exist or could not be loaded.'}
          </Text>
          <Button variant="outline" onPress={() => router.back()} leftIcon={ArrowLeft} className="mt-2">
            Return to Catalog
          </Button>
        </View>
      </ScreenShell>
    );
  }

  // Non-ACTIVE Facility Guard
  if (facility.status !== 'ACTIVE') {
    return (
      <ScreenShell title={facility.name} subtitle="Booking unavailable">
        <View className="flex-1 items-center justify-center p-6 gap-4">
          <View className="w-full max-w-sm items-center gap-2 rounded-2xl border border-warning/20 bg-warning-soft p-5">
            <AlertTriangle size={32} color={colors.warning} />
            <Text className="text-center text-base font-semibold text-foreground">
              Facility Not Open for Reservations
            </Text>
            <Text className="text-center text-xs font-medium text-muted-foreground">
              This facility is currently {facility.status.toLowerCase()}. Reservations are only allowed when the facility is in ACTIVE status.
            </Text>
            <StatusBadge
              label={facility.status}
              variant={facility.status === 'MAINTENANCE' ? 'warning' : 'neutral'}
            />
          </View>

          <Button variant="outline" onPress={() => router.back()} leftIcon={ArrowLeft}>
            Back to Amenities
          </Button>
        </View>
      </ScreenShell>
    );
  }

  // ACTIVE Facility: Delegate to AmenityBookingWizard
  return (
    <AmenityBookingWizard
      facility={facility}
      onBehalfOf={onBehalfOf}
      initialDate={typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined}
      initialSlot={typeof slot === 'string' ? slot : undefined}
      initialHeadcount={headcount ? parseInt(headcount, 10) : undefined}
      initialNotes={typeof notes === 'string' ? notes : undefined}
      initialStep={typeof step === 'string' ? step : (payOnline === '1' || payOnline === 'true' ? 'payment' : undefined)}
      payOnline={payOnline === '1' || payOnline === 'true'}
      onClose={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(resident)');
        }
      }}
    />
  );
}
