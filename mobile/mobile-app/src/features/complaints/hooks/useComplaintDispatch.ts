import { useState, useEffect, useCallback, useMemo } from 'react';
import complaintService from '../services/complaintService';
import { TriageTicket } from './useComplaintTriage';

export interface TechnicianStaff {
  _id: string;
  name: string;
  specialty: 'Plumber' | 'Electrician' | 'HVAC' | 'Civil / Carpenter' | 'General';
  phone: string;
  status: 'Available' | 'Busy' | 'Off Duty';
  activeJobsCount: number;
  rating: number;
  type: 'Internal Staff' | 'Vendor Contractor';
}

export function useComplaintDispatch() {
  const [unassignedTickets, setUnassignedTickets] = useState<TriageTicket[]>([]);
  const [staffRoster, setStaffRoster] = useState<TechnicianStaff[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDispatchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await complaintService.getAll({ status: 'Open', limit: 50 });
      const body = res && (res as any).success !== undefined ? res : (res as any)?.data;
      const list = Array.isArray(body?.data || body?.complaints || body) ? body?.data || body?.complaints || body : [];
      setUnassignedTickets(list.filter((t: any) => t.status === 'Open' || t.status === 'Waiting For Assignment'));
    } catch (err: any) {
      setUnassignedTickets([]);
      setError(err?.message || 'Unable to load tickets. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDispatchData();
  }, [fetchDispatchData]);

  const dispatchTicket = useCallback(async (ticketId: string, technicianId: string, notes?: string) => {
    const tech = staffRoster.find((s) => s._id === technicianId);
    try {
      await complaintService.assignTechnician(ticketId, {
        technicianId,
        assignmentType: 'direct',
        instructions: notes,
        technicianName: tech?.name,
      });
    } catch (err: any) {
      console.error('[useComplaintDispatch] Failed to dispatch ticket:', err);
      setError(err?.message || 'Could not dispatch the ticket. Please try again.');
      return;
    }

    // Remove from unassigned queue
    setUnassignedTickets((prev) => prev.filter((t) => t._id !== ticketId));

    // Increment tech active jobs
    if (tech) {
      setStaffRoster((prev) =>
        prev.map((s) =>
          s._id === technicianId ? { ...s, activeJobsCount: s.activeJobsCount + 1, status: 'Busy' } : s
        )
      );
    }
  }, [staffRoster]);

  const broadcastTicket = useCallback(async (ticketId: string) => {
    try {
      const activeTechIds = staffRoster.filter(s => s._id && !s._id.startsWith('tech-')).map(s => s._id);
      await complaintService.assignTechnician(ticketId, {
        assignmentType: 'broadcast',
        technicianIds: activeTechIds.length > 0 ? activeTechIds : undefined,
      });
    } catch (err: any) {
      console.error('[useComplaintDispatch] Failed to broadcast ticket:', err);
      setError(err?.message || 'Could not broadcast the ticket. Please try again.');
      return;
    }
    setUnassignedTickets((prev) => prev.filter((t) => t._id !== ticketId));
  }, [staffRoster]);

  const kpis = useMemo(() => {
    const unassignedCount = unassignedTickets.length;
    const onDutyTechs = staffRoster.filter((s) => s.type === 'Internal Staff' && s.status !== 'Off Duty').length;
    const activeContractors = staffRoster.filter((s) => s.type === 'Vendor Contractor').length;
    return { unassignedCount, onDutyTechs, activeContractors };
  }, [unassignedTickets, staffRoster]);

  return {
    unassignedTickets,
    staffRoster,
    loading,
    error,
    kpis,
    fetchDispatchData,
    dispatchTicket,
    broadcastTicket,
  };
}

export default useComplaintDispatch;
