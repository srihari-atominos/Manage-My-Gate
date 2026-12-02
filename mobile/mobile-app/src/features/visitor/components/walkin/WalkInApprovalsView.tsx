import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { WalkInApprovalCard } from './WalkInApprovalCard';
import { WalkInVisitorDetailsModal } from './WalkInVisitorDetailsModal';
import { WalkInApprovalItem } from '../../mocks/visitorMocks';
import { useVisitorPass } from '../../hooks/useVisitorPass';
import { useSelector } from 'react-redux';
import { selectActiveOrgId } from '../../../auth/store/authSelectors';

export const WalkInApprovalsView: React.FC = () => {
  const [selectedItem, setSelectedItem] = useState<WalkInApprovalItem | null>(null);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const { walkIns, loadPendingWalkIns, resolveWalkIn } = useVisitorPass();

  const activeOrgId = useSelector(selectActiveOrgId);

  const loadData = useCallback(async () => {
    // Org context restores asynchronously; this re-runs once it is available.
    if (!activeOrgId) return;
    await loadPendingWalkIns();
  }, [loadPendingWalkIns, activeOrgId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const pendingItems = useMemo(() => {
    const list = walkIns?.pendingList || [];
    return list.filter((item: any) => item.status === 'PENDING');
  }, [walkIns?.pendingList]);

  // A decision can fail (e.g. the request was already resolved elsewhere): say why and refresh.
  const resolve = useCallback(
    async (id: string, action: 'APPROVE' | 'REJECT') => {
      const res: any = await resolveWalkIn(id, action);
      if (res?.meta?.requestStatus === 'rejected') {
        setActionError(String(res.payload || 'Could not update this walk-in request.'));
        loadData();
      } else {
        setActionError(null);
      }
    },
    [resolveWalkIn, loadData]
  );

  const handleApprove = useCallback((id: string) => resolve(id, 'APPROVE'), [resolve]);
  const handleReject = useCallback((id: string) => resolve(id, 'REJECT'), [resolve]);

  const isLoading = walkIns?.status === 'loading' && !refreshing && pendingItems.length === 0;

  return (
    <>
      <PaginatedList<WalkInApprovalItem>
        data={pendingItems}
        pagination={{
          currentPage: 1,
          totalPages: 1,
          totalRecords: pendingItems.length,
          limit: 20,
        }}
        onLoadMore={handleRefresh}
        onRefresh={handleRefresh}
        refreshing={refreshing}
        loading={isLoading}
        emptyIcon="ShieldCheck"
        emptyTitle="No Pending Walk-In Requests"
        emptySubtitle="All visitor gate requests have been reviewed."
        contentContainerClassName="px-4 pt-3 pb-28 gap-3.5 w-full max-w-3xl self-center"
        ListHeaderComponent={
          actionError ? (
            <ErrorBanner message={actionError} onDismiss={() => setActionError(null)} className="mb-3" />
          ) : walkIns?.status === 'failed' ? (
            <ErrorBanner
              message={walkIns.error || 'Failed to load pending walk-in requests.'}
              onRetry={loadData}
              className="mb-3"
            />
          ) : null
        }
        renderItem={(item) => {
          if (!item) return null;
          return (
            <WalkInApprovalCard
              item={item}
              onApprove={(i) => handleApprove(i.id)}
              onReject={(i) => handleReject(i.id)}
              onPressDetails={(i) => {
                setSelectedItem(i);
                setModalOpen(true);
              }}
            />
          );
        }}
      />

      <WalkInVisitorDetailsModal
        visible={modalOpen}
        item={selectedItem}
        onClose={() => {
          setModalOpen(false);
          setSelectedItem(null);
        }}
        onApprove={(id) => handleApprove(id)}
        onReject={(id) => handleReject(id)}
      />
    </>
  );
};

export default WalkInApprovalsView;
