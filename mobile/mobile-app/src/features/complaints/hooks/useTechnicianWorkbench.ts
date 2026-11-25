import { useState, useEffect, useCallback, useMemo } from 'react';
import { Platform } from 'react-native';
import { useSelector } from 'react-redux';
import { selectAuthUser } from '@/src/features/auth/store/authSelectors';
import complaintService from '../services/complaintService';

export interface WorkOrderItem {
  _id: string;
  complaintNumber: string;
  title: string;
  category: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Assigned' | 'Accepted' | 'In Progress' | 'On Hold' | 'Work Completed' | 'Completed';
  location?: {
    building?: string;
    flat?: string;
    exactLocation?: string;
  };
  residentName?: string;
  residentMobile?: string;
  description?: string;
  slaDueDate?: string;
  assignedDate?: string;
  workStartedDate?: string;
}

export function useTechnicianWorkbench() {
  const authUser = useSelector(selectAuthUser);
  const [workOrders, setWorkOrders] = useState<WorkOrderItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');

  const fetchWorkOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await complaintService.getAll({
        assignedTechnicianId: authUser?.id || authUser?._id,
        limit: 50,
      });
      const body = res && (res as any).success !== undefined ? res : (res as any)?.data;
      const list = Array.isArray(body?.data || body?.complaints || body) ? body?.data || body?.complaints || body : [];
      setWorkOrders(list);
    } catch (err: any) {
      setWorkOrders([]);
      setError(err?.message || 'Unable to load work orders. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    fetchWorkOrders();
  }, [fetchWorkOrders]);

  const acceptTask = useCallback(async (id: string) => {
    try {
      await complaintService.acceptAssignment(id);
    } catch (err: any) {
      // Do not pretend the action succeeded: surface the failure and leave state untouched.
      setError(err?.message || 'Action failed. Please try again.');
      return;
    }
    setWorkOrders((prev) =>
      prev.map((item) => (item._id === id ? { ...item, status: 'In Progress', workStartedDate: new Date().toISOString() } : item))
    );
  }, []);

  const startJob = useCallback(async (id: string) => {
    try {
      await complaintService.startWork(id);
    } catch (err: any) {
      // Do not pretend the action succeeded: surface the failure and leave state untouched.
      setError(err?.message || 'Action failed. Please try again.');
      return;
    }
    setWorkOrders((prev) =>
      prev.map((item) => (item._id === id ? { ...item, status: 'In Progress', workStartedDate: new Date().toISOString() } : item))
    );
  }, []);

  const pauseJob = useCallback(async (id: string, reason?: string) => {
    try {
      await complaintService.pauseWork(id, reason);
    } catch (err: any) {
      // Do not pretend the action succeeded: surface the failure and leave state untouched.
      setError(err?.message || 'Action failed. Please try again.');
      return;
    }
    setWorkOrders((prev) =>
      prev.map((item) => (item._id === id ? { ...item, status: 'On Hold' } : item))
    );
  }, []);

  const resumeJob = useCallback(async (id: string) => {
    try {
      await complaintService.resumeWork(id);
    } catch (err: any) {
      // Do not pretend the action succeeded: surface the failure and leave state untouched.
      setError(err?.message || 'Action failed. Please try again.');
      return;
    }
    setWorkOrders((prev) =>
      prev.map((item) => (item._id === id ? { ...item, status: 'In Progress' } : item))
    );
  }, []);

  const completeJob = useCallback(async (id: string, data: { notes: string; partsUsed?: string; attachments?: any[] }) => {
    try {
      let photoUrls: string[] = [];
      if (data.attachments && data.attachments.length > 0) {
        const formData = new FormData();
        for (let i = 0; i < data.attachments.length; i++) {
          const item = data.attachments[i];
          const uri = typeof item === 'string' ? item : item?.uri;
          if (uri) {
            if (Platform.OS === 'web' && item.file) {
              formData.append('attachments', item.file);
            } else {
              formData.append('attachments', {
                uri,
                name: item.name || `work_proof_${Date.now()}_${i}.jpg`,
                type: item.type || 'image/jpeg',
              } as any);
            }
          }
        }
        try {
          const uploadRes: any = await complaintService.uploadAttachments(formData);
          const resData = uploadRes?.data || uploadRes || [];
          photoUrls = Array.isArray(resData) ? resData : [];
        } catch (uploadErr) {
          console.warn('[completeJob] Attachment upload fallback:', uploadErr);
          photoUrls = data.attachments.map((a: any) => typeof a === 'string' ? a : a?.uri).filter(Boolean);
        }
      }

      await complaintService.markWorkCompleted(id, {
        notes: data.notes,
        partsUsed: data.partsUsed,
        attachments: photoUrls,
      });
      if (data.notes) {
        await complaintService.addWorkNotes(id, data.notes);
      }
    } catch (err: any) {
      // Do not pretend the action succeeded: surface the failure and leave state untouched.
      setError(err?.message || 'Action failed. Please try again.');
      return;
    }
    setWorkOrders((prev) =>
      prev.map((item) => (item._id === id ? { ...item, status: 'Work Completed' } : item))
    );
  }, []);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'ALL') return workOrders;
    if (statusFilter === 'ASSIGNED') return workOrders.filter((w) => w.status === 'Assigned' || w.status === 'Accepted');
    if (statusFilter === 'IN_PROGRESS') return workOrders.filter((w) => w.status === 'In Progress' || w.status === 'On Hold');
    if (statusFilter === 'COMPLETED') return workOrders.filter((w) => w.status === 'Work Completed' || w.status === 'Completed');
    return workOrders;
  }, [workOrders, statusFilter]);

  const kpis = useMemo(() => {
    const assigned = workOrders.filter((w) => w.status === 'Assigned' || w.status === 'Accepted').length;
    const inProgress = workOrders.filter((w) => w.status === 'In Progress' || w.status === 'On Hold').length;
    const completed = workOrders.filter((w) => w.status === 'Work Completed' || w.status === 'Completed').length;
    return { assigned, inProgress, completed, total: workOrders.length };
  }, [workOrders]);

  return {
    workOrders: filteredOrders,
    rawWorkOrders: workOrders,
    loading,
    error,
    statusFilter,
    setStatusFilter,
    kpis,
    fetchWorkOrders,
    acceptTask,
    startJob,
    pauseJob,
    resumeJob,
    completeJob,
  };
}

export default useTechnicianWorkbench;
