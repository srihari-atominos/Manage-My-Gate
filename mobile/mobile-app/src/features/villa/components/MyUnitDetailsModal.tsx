import { Icon } from '@/components/ui/icon';
import React, { useCallback, useEffect, useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Home, User, Users } from 'lucide-react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { DetailRow } from '@/components/ui/DetailRow';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Button } from '@/components/ui/button';
import { fetchMyUnits } from '../services/villaService';
import { Villa } from '../store/villaSlice';
import { useTranslation } from '@/src/utils/i18n';

interface MyUnitDetailsModalProps {
  visible: boolean;
  onClose: () => void;
  activeUnitNumber?: string;
}

const getStatusVariant = (status?: string): StatusVariant => {
  switch (status) {
    case 'Occupied':
      return 'success';
    case 'Vacant':
      return 'warning';
    case 'Under Maintenance':
    case 'Under Renovation':
      return 'danger';
    case 'For Sale':
    case 'For Rent':
      return 'info';
    default:
      return 'neutral';
  }
};

export const MyUnitDetailsModal: React.FC<MyUnitDetailsModalProps> = ({
  visible,
  onClose,
  activeUnitNumber,
}) => {
  const { t } = useTranslation();
  const [units, setUnits] = useState<Villa[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadUnits = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res: any = await fetchMyUnits();
      const body = res?.data ?? res;
      const list: Villa[] = Array.isArray(body?.data)
        ? body.data
        : Array.isArray(body)
        ? body
        : [];
      setUnits(list);
      if (list.length > 0) {
        const matched = activeUnitNumber
          ? list.find(
              (u) =>
                String(u.unitNumber || '').toLowerCase() ===
                String(activeUnitNumber).toLowerCase()
            )
          : null;
        setSelectedUnitId((matched || list[0])._id);
      } else {
        setSelectedUnitId(null);
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          t('failed_load_unit_details', 'Unable to load your unit details.')
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUnitNumber]);

  useEffect(() => {
    if (visible) {
      void loadUnits();
    }
  }, [visible, loadUnits]);

  const activeUnit =
    units.find((u) => u._id === selectedUnitId) || units[0] || null;

  const formatUnitTitle = (unitNumber?: string) => {
    const raw = String(unitNumber || '').trim();
    if (!raw) return t('my_unit', 'My Unit');
    return raw.toLowerCase().startsWith('unit')
      ? raw
      : `${t('unit_label', 'Unit')} ${raw}`;
  };

  const renderContent = () => {
    if (loading && units.length === 0) {
      return (
        <View className="gap-3 py-2" testID="my-unit-loading">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </View>
      );
    }

    if (error && units.length === 0) {
      return (
        <View className="py-4 gap-3 items-center">
          <EmptyState
            icon={Home}
            title={t('unit_load_error', 'Could not load unit details')}
            description={error}
          />
          <Button variant="outline" size="sm" onPress={loadUnits}>
            <Text>{t('retry', 'Retry')}</Text>
          </Button>
        </View>
      );
    }

    if (!activeUnit) {
      return (
        <EmptyState
          icon={Home}
          title={t('no_unit_assigned', 'No Unit Assigned')}
          description={t(
            'no_unit_assigned_desc',
            'You are not currently associated with any community unit.'
          )}
        />
      );
    }

    const areaVal = activeUnit.floorAreaSqFt || activeUnit.squareFeetArea;
    const residents = Array.isArray(activeUnit.residents)
      ? activeUnit.residents
      : [];

    return (
      <View className="gap-4 pb-2">
        {/* Multi-unit switcher chips if user belongs to > 1 unit */}
        {units.length > 1 ? (
          <View className="flex-row flex-wrap gap-2">
            {units.map((u) => {
              const isSelected = u._id === activeUnit._id;
              return (
                <TouchableOpacity
                  key={u._id}
                  onPress={() => setSelectedUnitId(u._id)}
                  activeOpacity={0.7}
                  className={`px-3 py-1.5 rounded-full border ${
                    isSelected
                      ? 'bg-primary border-primary'
                      : 'bg-secondary border-border'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      isSelected ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    {formatUnitTitle(u.unitNumber)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}

        {/* Unit Summary Header Card */}
        <View className="p-3.5 rounded-2xl bg-secondary/40 border border-border">
          <View className="flex-row items-center justify-between gap-2 mb-2.5">
            <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
              <View className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 items-center justify-center shrink-0">
                <Icon as={Home} size={18} className="text-primary" />
              </View>
              <View className="flex-1 min-w-0">
                <Text className="text-base font-extrabold text-foreground" numberOfLines={2}>
                  {formatUnitTitle(activeUnit.unitNumber)}
                </Text>
                <Text className="text-xs text-muted-foreground" numberOfLines={2}>
                  {activeUnit.type || 'Apartment'}
                </Text>
              </View>
            </View>
            <StatusBadge
              label={activeUnit.status || 'Occupied'}
              variant={getStatusVariant(activeUnit.status)}
              size="sm"
            />
          </View>

          <DetailRow
            iconName="Building2"
            label={t('block_building', 'Block / Building')}
            value={activeUnit.blockOrBuilding || 'Main Block'}
          />
          {activeUnit.floor !== undefined &&
          activeUnit.floor !== null &&
          String(activeUnit.floor).trim() !== '' ? (
            <DetailRow
              iconName="Layers"
              label={t('floor_label', 'Floor')}
              value={String(activeUnit.floor)}
            />
          ) : null}
          {areaVal ? (
            <DetailRow
              iconName="Maximize2"
              label={t('area_sqft', 'Area')}
              value={`${areaVal} sq.ft`}
              isLast
            />
          ) : null}
        </View>

        {/* Unit Associate Members (Read-Only) */}
        <View className="gap-2" testID="my-unit-members-list">
          <View className="flex-row items-center justify-between px-1">
            <View className="flex-row items-center gap-1.5">
              <Icon as={Users} size={14} className="text-muted-foreground" />
              <Text className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('unit_associate_members', 'Unit Associate Members')} ({residents.length})
              </Text>
            </View>
          </View>

          {residents.length === 0 ? (
            <View className="p-3 rounded-xl bg-muted/40 border border-border">
              <Text className="text-xs text-muted-foreground text-center">
                {t('no_unit_members', 'No associate members listed for this unit.')}
              </Text>
            </View>
          ) : (
            residents.map((res: any, idx: number) => {
              const userObj =
                typeof res?.userId === 'object' && res?.userId !== null
                  ? res.userId
                  : null;
              const resId =
                userObj?._id ||
                userObj?.id ||
                (typeof res?.userId === 'string' ? res.userId : `res-${idx}`);
              const displayName =
                userObj?.name ||
                userObj?.username ||
                userObj?.email ||
                `Resident #${idx + 1}`;
              const subLabel =
                userObj?.name && userObj?.email
                  ? userObj.email
                  : res?.residencyType || 'Resident';
              const isPrimary =
                activeUnit.primaryResidentId &&
                (String(activeUnit.primaryResidentId) === String(resId) ||
                  String((activeUnit.primaryResidentId as any)?._id) ===
                    String(resId));

              return (
                <View
                  key={String(resId)}
                  className="px-3 py-2.5 rounded-xl bg-muted/40 border border-border gap-1.5"
                >
                  <View className="flex-row items-center min-w-0">
                    <View className="w-7 h-7 rounded-full bg-primary/10 items-center justify-center shrink-0 me-2.5">
                      <Icon as={User} size={13} className="text-primary" />
                    </View>
                    <View className="flex-1 min-w-0">
                      <Text className="text-xs font-bold text-foreground" numberOfLines={1}>
                        {displayName}
                      </Text>
                      <Text className="text-micro text-muted-foreground" numberOfLines={2}>
                        {subLabel}
                      </Text>
                    </View>
                  </View>
                  <View className="flex-row flex-wrap items-center gap-1.5 ps-9">
                    <View className="bg-secondary px-2 py-0.5 rounded-full border border-border">
                      <Text className="text-micro font-semibold text-secondary-foreground">
                        {res?.residencyType || 'Resident'}
                      </Text>
                    </View>
                    {isPrimary ? (
                      <View className="bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20">
                        <Text className="text-micro font-bold text-primary-ink">
                          {t('primary', 'Primary')}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })
          )}
        </View>
      </View>
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('unit_details_and_members', 'Unit Details & Members')}
      testID="my-unit-details-modal"
    >
      {renderContent()}
    </BottomSheet>
  );
};

export default MyUnitDetailsModal;
