import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { ListCard } from '@/components/ui/ListCard';
import { useTranslation } from '@/src/utils/i18n';
import { auditLogService, type AuditLogEntry } from '../services/auditLogService';

const PAGE_SIZE = 20;

/** "USER_LOGIN_FAILED" -> "User login failed" */
export const formatAuditAction = (action: string): string => {
  const text = String(action || '').replace(/[_.]+/g, ' ').trim().toLowerCase();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Unknown action';
};

const describeEntry = (entry: AuditLogEntry): string =>
  [entry.actor?.username || entry.actor?.email || 'System', entry.targetOrg?.name, entry.ipAddress]
    .filter(Boolean)
    .join(' • ');

export function AuditLogListScreen() {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalRecords: 0, limit: PAGE_SIZE });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Only the newest request may update the list, so a slow older page can't overwrite a refresh.
  const requestRef = useRef(0);
  const busyRef = useRef(false);

  const load = useCallback(async (page: number) => {
    const request = ++requestRef.current;
    busyRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const result = await auditLogService.list(page, PAGE_SIZE);
      if (request !== requestRef.current) return;
      setLogs((current) => (page === 1 ? result.logs : [...current, ...result.logs]));
      setPagination({
        currentPage: page,
        totalPages: result.totalPages,
        totalRecords: result.total,
        limit: PAGE_SIZE,
      });
    } catch (err: any) {
      if (request !== requestRef.current) return;
      setError(err?.response?.data?.message || err?.message || 'Could not load audit logs.');
    } finally {
      if (request === requestRef.current) {
        busyRef.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    load(1);
  }, [load]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    load(1);
  }, [load]);

  const handleLoadMore = useCallback(() => {
    if (!busyRef.current && pagination.currentPage < pagination.totalPages) {
      load(pagination.currentPage + 1);
    }
  }, [load, pagination.currentPage, pagination.totalPages]);

  return (
    <ScreenShell
      title={t('feature_admin_audit_logs_name', 'Audit Logs')}
      subtitle={t('feature_admin_audit_logs_sub', 'Security Activity')}
      iconName="FileSpreadsheet"
      error={error}
      onRetry={handleRefresh}
    >
      <View className="flex-1 bg-background">
        <PaginatedList<AuditLogEntry>
          data={logs}
          keyExtractor={(item) => item._id}
          renderItem={(item) => (
            <ListCard
              title={formatAuditAction(item.action)}
              titleLines={2}
              subtitle={describeEntry(item)}
              subtitleLines={2}
              leftIcon="History"
              timestamp={item.createdAt}
            />
          )}
          pagination={pagination}
          onLoadMore={handleLoadMore}
          onRefresh={handleRefresh}
          loading={loading && !refreshing && logs.length === 0}
          refreshing={refreshing}
          emptyIcon="History"
          emptyTitle={t('audit_logs_empty_title', 'No Audit Logs')}
          emptySubtitle={t('audit_logs_empty', 'No activity has been recorded in the retention period.')}
          contentContainerClassName="px-4 pt-3 pb-28"
        />
      </View>
    </ScreenShell>
  );
}

export default AuditLogListScreen;
