import { useState, useEffect, useCallback, useMemo } from 'react';
import complaintService from '../services/complaintService';

export interface TriageTicket {
  _id: string;
  complaintNumber: string;
  title: string;
  category: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Open' | 'Waiting For Assignment' | 'Assigned' | 'In Progress' | 'On Hold' | 'Work Completed' | 'Resolved' | 'Closed' | 'Escalated' | 'Rejected';
  residentName?: string;
  residentMobile?: string;
  location?: {
    building?: string;
    flat?: string;
    exactLocation?: string;
  };
  assignedTechnicianName?: string;
  assignedTechnicianId?: string;
  department?: string;
  slaDueDate?: string;
  createdAt?: string;
  description?: string;
}

export function useComplaintTriage() {
  const [tickets, setTickets] = useState<TriageTicket[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedPriority, setSelectedPriority] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');

  const fetchTriageTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await complaintService.getAll({ limit: 50 });
      const body = res && (res as any).success !== undefined ? res : (res as any)?.data;
      const list = Array.isArray(body?.data || body?.complaints || body) ? body?.data || body?.complaints || body : [];
      setTickets(list);
    } catch (err: any) {
      setTickets([]);
      setError(err?.message || 'Unable to load tickets. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTriageTickets();
  }, [fetchTriageTickets]);

  const updateTicketStatus = useCallback(async (id: string, newStatus: string, remarks?: string) => {
    try {
      await complaintService.updateStatus(id, { status: newStatus, remarks });
    } catch (err: any) {
      // Do not pretend the action succeeded: surface the failure and leave state untouched.
      setError(err?.message || 'Action failed. Please try again.');
      return;
    }
    setTickets((prev) =>
      prev.map((t) => (t._id === id ? { ...t, status: newStatus as any } : t))
    );
  }, []);

  const escalateTicket = useCallback(async (id: string, reason: string, priority: string = 'Critical') => {
    try {
      await complaintService.updateStatus(id, { status: 'Escalated', priority, escalationReason: reason });
    } catch (err: any) {
      // Do not pretend the action succeeded: surface the failure and leave state untouched.
      setError(err?.message || 'Action failed. Please try again.');
      return;
    }
    setTickets((prev) =>
      prev.map((t) => (t._id === id ? { ...t, status: 'Escalated', priority: 'Critical' } : t))
    );
  }, []);

  const assignTicket = useCallback(async (id: string, technicianId: string, technicianName?: string) => {
    try {
      await complaintService.assignTechnician(id, { technicianId });
    } catch (err: any) {
      // Do not pretend the action succeeded: surface the failure and leave state untouched.
      setError(err?.message || 'Action failed. Please try again.');
      return;
    }
    setTickets((prev) =>
      prev.map((t) =>
        t._id === id
          ? {
              ...t,
              status: 'Assigned',
              assignedTechnicianId: technicianId,
              assignedTechnicianName: technicianName || 'Assigned Staff',
            }
          : t
      )
    );
  }, []);

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matchNumber = (ticket.complaintNumber || '').toLowerCase().includes(q);
        const matchTitle = (ticket.title || '').toLowerCase().includes(q);
        const matchResident = (ticket.residentName || '').toLowerCase().includes(q);
        const matchLocation = (ticket.location?.flat || '').toLowerCase().includes(q);
        if (!matchNumber && !matchTitle && !matchResident && !matchLocation) return false;
      }
      // Category filter
      if (selectedCategory !== 'All') {
        if ((ticket.category || '').toLowerCase() !== selectedCategory.toLowerCase()) return false;
      }
      // Priority filter
      if (selectedPriority !== 'All') {
        if ((ticket.priority || '').toLowerCase() !== selectedPriority.toLowerCase()) return false;
      }
      // Status filter
      if (selectedStatus !== 'All') {
        if (selectedStatus === 'UNASSIGNED') {
          if (ticket.status !== 'Open' && ticket.status !== 'Waiting For Assignment') return false;
        } else if (selectedStatus === 'IN_PROGRESS') {
          if (ticket.status !== 'In Progress' && ticket.status !== 'Assigned' && ticket.status !== 'On Hold') return false;
        } else if (selectedStatus === 'RESOLVED') {
          if (ticket.status !== 'Resolved' && ticket.status !== 'Closed' && ticket.status !== 'Work Completed') return false;
        }
      }
      return true;
    });
  }, [tickets, search, selectedCategory, selectedPriority, selectedStatus]);

  const kpis = useMemo(() => {
    const unassigned = tickets.filter((t) => t.status === 'Open' || t.status === 'Waiting For Assignment').length;
    const critical = tickets.filter((t) => t.priority === 'Critical' && t.status !== 'Resolved' && t.status !== 'Closed').length;
    const inProgress = tickets.filter((t) => t.status === 'In Progress' || t.status === 'Assigned' || t.status === 'On Hold').length;
    const resolved = tickets.filter((t) => t.status === 'Resolved' || t.status === 'Closed' || t.status === 'Work Completed').length;
    return { unassigned, critical, inProgress, resolved, total: tickets.length };
  }, [tickets]);

  return {
    tickets: filteredTickets,
    rawTickets: tickets,
    loading,
    error,
    search,
    setSearch,
    selectedCategory,
    setSelectedCategory,
    selectedPriority,
    setSelectedPriority,
    selectedStatus,
    setSelectedStatus,
    kpis,
    fetchTriageTickets,
    updateTicketStatus,
    escalateTicket,
    assignTicket,
  };
}

export default useComplaintTriage;
