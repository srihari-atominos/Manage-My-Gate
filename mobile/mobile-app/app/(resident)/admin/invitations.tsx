import React, { useState, useEffect, useCallback } from 'react';
import { View, FlatList, RefreshControl, Alert, TouchableOpacity } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { Mail, Send, Ban, Calendar, User, Clock, Shield } from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/feedback/EmptyState';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { Button } from '@/components/common/Button';
import {
  fetchInvitations,
  resendInvitation,
  revokeInvitation,
  InvitationItem,
} from '@/src/features/userManagement/services/userService';
import { useTranslation } from '@/src/utils/i18n';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { enter, EnterView, useResponsive, useTheme } from '@/lib/theme';
import Animated from 'react-native-reanimated';

const STATUS_FILTERS = ['ALL', 'PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'];

export default function InvitationsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const responsive = useResponsive();
  const listColumns = responsive.columns({ phone: 1, tablet: 2, tabletLandscape: 3 });

  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Pagination & Filters
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  // Revoke modal state
  const [revokeTarget, setRevokeTarget] = useState<InvitationItem | null>(null);
  const [revoking, setRevoking] = useState(false);

  const loadData = useCallback(
    async (pageToLoad = 1, isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else if (pageToLoad === 1) {
        setLoading(true);
      }

      try {
        const res = await fetchInvitations({
          page: pageToLoad,
          limit: 10,
          status: selectedStatus !== 'ALL' ? selectedStatus : undefined,
          search: search.trim() || undefined,
        });

        const data = res?.data || res;
        const records: InvitationItem[] = data?.records || [];

        if (pageToLoad === 1) {
          setInvitations(records);
        } else {
          setInvitations((prev) => [...prev, ...records]);
        }

        setCurrentPage(data?.currentPage || 1);
        setTotalPages(data?.totalPages || 1);
        setTotalRecords(data?.totalRecords || 0);
      } catch (err: any) {
        Alert.alert('Error', err?.message || 'Failed to load invitations');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedStatus, search]
  );

  useEffect(() => {
    loadData(1);
  }, [loadData]);

  const handleRefresh = () => {
    loadData(1, true);
  };

  const handleLoadMore = () => {
    if (!loading && !refreshing && currentPage < totalPages) {
      loadData(currentPage + 1);
    }
  };

  const handleResend = async (invitation: InvitationItem) => {
    setActionLoadingId(invitation._id);
    try {
      await resendInvitation(invitation._id);
      Alert.alert('Success', `Invitation successfully resent to ${invitation.recipient?.email || 'recipient'}`);
      loadData(1);
    } catch (err: any) {
      Alert.alert('Resend Failed', err?.message || 'Failed to resend invitation');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await revokeInvitation(revokeTarget._id);
      Alert.alert('Success', 'Invitation has been revoked.');
      setRevokeTarget(null);
      loadData(1);
    } catch (err: any) {
      Alert.alert('Revoke Failed', err?.message || 'Failed to revoke invitation');
    } finally {
      setRevoking(false);
    }
  };

  const getStatusBadgeProps = (status: string) => {
    switch (status) {
      case 'ACCEPTED':
        return { variant: 'success' as const, label: 'Accepted' };
      case 'PENDING':
        return { variant: 'warning' as const, label: 'Pending' };
      case 'EXPIRED':
        return { variant: 'neutral' as const, label: 'Expired' };
      case 'REVOKED':
        return { variant: 'danger' as const, label: 'Revoked' };
      case 'REJECTED':
        return { variant: 'critical' as const, label: 'Rejected' };
      default:
        return { variant: 'neutral' as const, label: status };
    }
  };

  const renderInvitationCard = ({ item }: { item: InvitationItem }) => {
    const status = (item.status || 'PENDING').toUpperCase();
    const badgeProps = getStatusBadgeProps(status);
    const isActionLoading = actionLoadingId === item._id;

    return (
      <View className="mb-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
        {/* Header Row */}
        <View className="flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row items-center">
            <View className="me-3 h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <Icon as={Mail} size={20} className="text-primary" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
                {item.recipient?.name || item.recipient?.username || 'Invited User'}
              </Text>
              <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>
                {item.recipient?.email || 'No email provided'}
              </Text>
            </View>
          </View>
          <StatusBadge variant={badgeProps.variant} label={badgeProps.label} />
        </View>

        {/* Details Grid */}
        <View className="mt-3 gap-2 rounded-xl bg-muted p-3">
          {item.role?.name ? (
            <View className="flex-row items-center">
              <Icon as={Shield} size={14} className="text-muted-foreground me-2" />
              <Text className="me-1 text-2xs font-medium text-muted-foreground">{t('role_label', 'Role:')}</Text>
              <Text className="shrink text-2xs font-semibold text-foreground" numberOfLines={1}>{item.role.name}</Text>
            </View>
          ) : null}

          <View className="flex-row items-center">
            <Icon as={User} size={14} className="text-muted-foreground me-2" />
            <Text className="me-1 text-2xs font-medium text-muted-foreground">{t('inviter_label', 'Inviter:')}</Text>
            <Text className="shrink text-2xs font-semibold text-foreground" numberOfLines={1}>
              {item.inviter?.name || item.inviter?.email || t('system_admin', 'System Admin')}
            </Text>
          </View>

          <View className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <View className="flex-row items-center">
              <Icon as={Calendar} size={14} className="text-muted-foreground me-2" />
              <Text className="me-1 text-2xs font-medium text-muted-foreground">{t('sent_label', 'Sent:')}</Text>
              <Text className="text-2xs font-semibold text-foreground">
                {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}
              </Text>
            </View>
            <View className="flex-row items-center">
              <Icon as={Clock} size={14} className="text-muted-foreground me-2" />
              <Text className="me-1 text-2xs font-medium text-muted-foreground">{t('expires_label', 'Expires:')}</Text>
              <Text className="text-2xs font-semibold text-foreground">
                {item.expiresAt ? new Date(item.expiresAt).toLocaleDateString() : '—'}
              </Text>
            </View>
          </View>
        </View>

        {/* Action Buttons Row */}
        {(status === 'PENDING' || status === 'EXPIRED') && (
          <View className="mt-3 flex-row items-center justify-end gap-2 border-t border-border/60 pt-3">
            {/* Resend: PENDING or EXPIRED */}
            <Button
              variant="outline"
              size="sm"
              loading={isActionLoading}
              onPress={() => handleResend(item)}
              className="px-3"
            >
              {t('resend', 'Resend')}
            </Button>

            {/* Revoke: PENDING only */}
            {status === 'PENDING' && (
              <Button
                variant="destructive"
                size="sm"
                onPress={() => setRevokeTarget(item)}
                className="px-3"
              >
                {t('revoke', 'Revoke')}
              </Button>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <ScreenShell
      title={t('invitations', 'Invitations')}
      subtitle={`${totalRecords} ${t('invitations_registered', 'invitations registered')}`}
      onBackPress={() => router.back()}
    >
      <View className="flex-1 pt-2" style={{ paddingHorizontal: responsive.gutter }}>
        {/* Search Bar */}
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={t('search_name_email', 'Search by name or email...')}
        />

        {/* Status Filter Chips */}
        <View className="flex-row flex-wrap gap-2 py-3">
          {STATUS_FILTERS.map((s, chipIndex) => {
            const isSelected = selectedStatus === s;
            return (
              <EnterView key={s} variant="pop" index={Math.min(chipIndex, 8)}>
                <TouchableOpacity
                  onPress={() => setSelectedStatus(s)}
                  hitSlop={{ top: 4, bottom: 4 }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isSelected }}
                  className={`min-h-9 justify-center rounded-full px-4 shadow-xs ${
                    isSelected
                      ? 'bg-primary'
                      : 'bg-card'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      isSelected ? 'text-primary-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    {t(s, s)}
                  </Text>
                </TouchableOpacity>
              </EnterView>
            );
          })}
        </View>

        {/* Content List */}
        {loading && !refreshing ? (
          <SkeletonLoader count={4} />
        ) : invitations.length === 0 ? (
          <EmptyState
            title={t('no_invitations_found', 'No Invitations Found')}
            description={t('no_invitations_desc', 'No invitations match the selected criteria.')}
          />
        ) : (
          <FlatList
            key={`invitations-${listColumns}`}
            data={invitations}
            keyExtractor={(item) => item._id}
            numColumns={listColumns}
            columnWrapperStyle={listColumns > 1 ? { gap: responsive.gridGap } : undefined}
            renderItem={(info) => (
              <Animated.View
                entering={info.index <= 8 ? enter.rise(info.index) : undefined}
                style={listColumns > 1 ? { flex: 1, maxWidth: `${100 / listColumns}%` } : undefined}
              >
                {renderInvitationCard(info)}
              </Animated.View>
            )}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            }
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.3}
            contentContainerStyle={{ paddingBottom: 40 }}
            keyboardShouldPersistTaps="handled"
          />
        )}
      </View>

      {/* Revocation Confirmation Modal */}
      <ConfirmationModal
        visible={!!revokeTarget}
        title="Revoke Invitation"
        message={`Are you sure you want to revoke the invitation for ${
          revokeTarget?.recipient?.name || revokeTarget?.recipient?.email || 'this user'
        }? The invitation link will immediately become invalid.`}
        confirmLabel="Revoke"
        cancelLabel="Cancel"
        variant="danger"
        loading={revoking}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setRevokeTarget(null)}
      />
    </ScreenShell>
  );
}
