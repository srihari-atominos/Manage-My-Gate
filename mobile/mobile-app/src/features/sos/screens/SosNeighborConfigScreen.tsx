import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { ScreenShell, PaginatedList, Text } from '@/components/ui';
import { Card } from '@/components/common/Card';
import { Chip } from '@/components/common/Chip';
import { SearchBar } from '@/components/forms';
import { EmptyState, ErrorBanner } from '@/components/feedback';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useTranslation } from '@/src/utils/i18n';
import { useSos } from '../hooks/useSos';
import { VillaNeighborCard } from '../components/VillaNeighborCard';
import { VillaMemberSelectSheet } from '../components/VillaMemberSelectSheet';
import type {
  NeighborSelectionMode,
  PrimaryCallPreference,
  SelectableVilla,
  SosContactEntry,
} from '../services/sosService';

export const SosNeighborConfigScreen: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const currentUserId = String(user?.id || (user as any)?._id || '');
  const {
    neighborEntries,
    primaryCallPreference,
    primaryNeighborUserId,
    selectableVillas,
    villasPagination,
    villasLoading,
    error,
    loadNeighborContacts,
    loadSelectableVillas,
    saveNeighborContacts,
    clearError,
  } = useSos();

  const [search, setSearch] = useState('');
  const [activeVilla, setActiveVilla] = useState<SelectableVilla | null>(null);

  useEffect(() => {
    loadNeighborContacts();
    loadSelectableVillas(1, 50, '');
  }, [loadNeighborContacts, loadSelectableVillas]);

  const handleSearchChange = (text: string) => {
    setSearch(text);
    loadSelectableVillas(1, 50, text);
  };

  const entryByVillaId = useMemo(() => {
    const map = new Map<string, SosContactEntry>();
    for (const entry of neighborEntries) {
      const id =
        typeof entry.targetVillaId === 'object'
          ? String(entry.targetVillaId._id)
          : String(entry.targetVillaId);
      map.set(id, entry);
    }
    return map;
  }, [neighborEntries]);

  const serializeEntries = (map: Map<string, SosContactEntry>) =>
    Array.from(map.entries()).map(([targetVillaId, entry]) => ({
      targetVillaId,
      selectionMode: entry.selectionMode,
      memberIds: (entry.memberIds || []).map((m) =>
        typeof m === 'object' ? String(m._id) : String(m)
      ),
    }));

  const configuredMembers = useMemo(() => {
    const membersMap = new Map<string, { id: string; label: string }>();
    for (const entry of neighborEntries) {
      const villaObj = typeof entry.targetVillaId === 'object' ? entry.targetVillaId : null;
      const matchedVilla = selectableVillas.find(
        (v: SelectableVilla) => String(v._id) === String(villaObj?._id || entry.targetVillaId)
      );
      const villaLabel = villaObj?.unitNumber || matchedVilla?.unitNumber || '';

      const addMember = (uid: string, name: string) => {
        if (!uid || uid === currentUserId || membersMap.has(uid)) return;
        const label = villaLabel ? `${name} (${villaLabel})` : name;
        membersMap.set(uid, { id: uid, label });
      };

      if (entry.selectionMode === 'ALL_MEMBERS') {
        for (const r of matchedVilla?.residents || []) {
          addMember(String(r.userId), r.name || 'Neighbor');
        }
      } else {
        for (const m of entry.memberIds || []) {
          const uid = typeof m === 'object' ? String(m._id) : String(m);
          const nameFromVilla = matchedVilla?.residents?.find(
            (r: { userId: string; name: string }) => String(r.userId) === uid
          )?.name;
          const name = (typeof m === 'object' && m.name) || nameFromVilla || 'Neighbor';
          addMember(uid, name);
        }
      }
    }
    return Array.from(membersMap.values());
  }, [neighborEntries, selectableVillas, currentUserId]);

  const effectivePrimaryNeighborId = useMemo(() => {
    if (primaryCallPreference !== 'NEIGHBOR' || configuredMembers.length === 0) return null;
    const exists =
      primaryNeighborUserId && configuredMembers.some((m) => m.id === primaryNeighborUserId);
    return exists ? primaryNeighborUserId : configuredMembers[0].id;
  }, [primaryCallPreference, primaryNeighborUserId, configuredMembers]);

  const handleSaveVilla = async (payload: {
    targetVillaId: string;
    selectionMode: NeighborSelectionMode;
    memberIds: string[];
  }) => {
    const nextMap = new Map(entryByVillaId);
    nextMap.set(payload.targetVillaId, payload);
    const fallbackNeighborId =
      primaryCallPreference === 'NEIGHBOR'
        ? effectivePrimaryNeighborId || payload.memberIds?.[0] || null
        : null;
    await saveNeighborContacts(serializeEntries(nextMap), {
      primaryCallPreference,
      primaryNeighborUserId: fallbackNeighborId,
    });
  };

  const handleRemoveVilla = async (targetVillaId: string) => {
    const nextMap = new Map(entryByVillaId);
    nextMap.delete(targetVillaId);
    await saveNeighborContacts(serializeEntries(nextMap), {
      primaryCallPreference,
      primaryNeighborUserId: primaryCallPreference === 'NEIGHBOR' ? effectivePrimaryNeighborId : null,
    });
  };

  const handleSelectPreference = async (
    pref: PrimaryCallPreference,
    neighborId = effectivePrimaryNeighborId
  ) => {
    const resolvedId =
      pref === 'NEIGHBOR'
        ? neighborId && configuredMembers.some((m) => m.id === neighborId)
          ? neighborId
          : configuredMembers[0]?.id || null
        : null;
    await saveNeighborContacts(serializeEntries(entryByVillaId), {
      primaryCallPreference: pref,
      primaryNeighborUserId: resolvedId,
    });
  };

  return (
    <ScreenShell
      title={t('sos_neighbors_title', 'Neighbors')}
      subtitle={t('sos_neighbors_subtitle', 'Choose who to call first & select neighbor villas')}
      showBackButton
    >
      <View className="flex-1 gap-3 px-4 pt-3">
        {error ? <ErrorBanner message={error} onDismiss={clearError} /> : null}

        <Card className="p-4 gap-3 rounded-2xl border-border bg-card">
          <Text className="text-xs font-semibold text-foreground text-start">
            {t('sos_first_call_pref_title', '1. Who to Call First (Auto-Dial on SOS)')}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Chip
              label={t('sos_pref_security', 'Security Guard')}
              selected={primaryCallPreference === 'SECURITY'}
              onPress={() => handleSelectPreference('SECURITY', null)}
            />
            <Chip
              label={t('sos_pref_neighbor', 'Neighbor')}
              selected={primaryCallPreference === 'NEIGHBOR'}
              onPress={() => handleSelectPreference('NEIGHBOR', primaryNeighborUserId)}
            />
          </View>
          {primaryCallPreference === 'NEIGHBOR' ? (
            configuredMembers.length > 0 ? (
              <View className="gap-2 pt-1 border-t border-border/60">
                <Text className="text-xs text-muted-foreground text-start">
                  {t('sos_pin_first_neighbor', 'Select Neighbor to Call First:')}
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {configuredMembers.map((m) => (
                    <Chip
                      key={m.id}
                      label={m.label}
                      selected={effectivePrimaryNeighborId === m.id}
                      onPress={() => handleSelectPreference('NEIGHBOR', m.id)}
                    />
                  ))}
                </View>
              </View>
            ) : (
              <Text className="text-xs text-muted-foreground text-start">
                {t('sos_select_villa_hint', 'Select a neighbor villa below to pick a resident.')}
              </Text>
            )
          ) : null}
        </Card>

        <Text className="text-xs font-semibold text-foreground text-start px-1">
          {t('sos_select_villas_title', '2. Select Neighbor Villas')}
        </Text>

        <SearchBar
          value={search}
          onChangeText={handleSearchChange}
          placeholder={t('sos_search_villas_placeholder', 'Search villa or block...')}
        />

        <Text className="text-xs text-muted-foreground text-start">
          {`${neighborEntries.length} of 10 neighbor villas selected`}
        </Text>

        <View className="flex-1">
          <PaginatedList
            data={selectableVillas}
            keyExtractor={(item: SelectableVilla) => item._id}
            loading={villasLoading}
            pagination={{ ...villasPagination, limit: 50 }}
            onRefresh={() => {
              loadSelectableVillas(1, 50, search);
            }}
            onLoadMore={() => {
              if (villasPagination.currentPage < villasPagination.totalPages) {
                loadSelectableVillas(villasPagination.currentPage + 1, 50, search);
              }
            }}
            renderItem={(item: SelectableVilla) => (
              <VillaNeighborCard
                villa={item}
                configuredEntry={entryByVillaId.get(String(item._id))}
                onPress={setActiveVilla}
              />
            )}
            ListEmptyComponent={
              <EmptyState
                title={t('sos_no_villas_found_title', 'No Villas Found')}
                description={t('sos_no_villas_found_desc', 'Try adjusting your search query.')}
              />
            }
          />
        </View>
      </View>

      <VillaMemberSelectSheet
        visible={Boolean(activeVilla)}
        villa={activeVilla}
        existingEntry={activeVilla ? entryByVillaId.get(String(activeVilla._id)) : undefined}
        onClose={() => setActiveVilla(null)}
        onSaveVilla={handleSaveVilla}
        onRemoveVilla={handleRemoveVilla}
      />
    </ScreenShell>
  );
};

export default SosNeighborConfigScreen;
