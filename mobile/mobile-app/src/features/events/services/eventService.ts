import apiClient from '@/src/services/apiClient';

export type EventResponse = 'GOING' | 'MAYBE' | 'NOT_GOING';

export interface CommunityEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  startDateTime: string;
  endDateTime: string;
  /** 0 = no limit */
  capacity: number;
  maxGuestsPerRsvp: number;
  status: 'PUBLISHED' | 'CANCELLED';
  cancelReason?: string;
  going: number;
  seatsTaken: number;
  maybe: number;
  /** null = no limit */
  seatsLeft: number | null;
  myResponse: EventResponse | null;
  myGuests: number;
  attendees?: Array<{ name: string; response: EventResponse; guests: number }>;
}

export interface EventDraft {
  title: string;
  description?: string;
  location?: string;
  startDateTime: string;
  endDateTime: string;
  capacity?: number;
  maxGuestsPerRsvp?: number;
}

const unwrap = <T,>(res: any): T => (res?.data !== undefined && res?.success !== undefined ? res.data : res?.data ?? res) as T;

export const eventService = {
  async list(params?: { includePast?: boolean; includeCancelled?: boolean }): Promise<CommunityEvent[]> {
    const res: any = await apiClient.get('/community-events', {
      params: {
        ...(params?.includePast ? { includePast: 'true' } : {}),
        ...(params?.includeCancelled ? { includeCancelled: 'true' } : {}),
      },
    });
    const list = unwrap<CommunityEvent[]>(res);
    return Array.isArray(list) ? list : [];
  },
  async get(id: string): Promise<CommunityEvent> {
    return unwrap<CommunityEvent>(await apiClient.get(`/community-events/${id}`));
  },
  async create(draft: EventDraft): Promise<CommunityEvent> {
    return unwrap<CommunityEvent>(await apiClient.post('/community-events', draft));
  },
  async update(id: string, draft: Partial<EventDraft>): Promise<CommunityEvent> {
    return unwrap<CommunityEvent>(await apiClient.put(`/community-events/${id}`, draft));
  },
  async cancel(id: string, reason?: string): Promise<void> {
    await apiClient.post(`/community-events/${id}/cancel`, { reason });
  },
  async rsvp(id: string, response: EventResponse, guests = 0): Promise<CommunityEvent> {
    return unwrap<CommunityEvent>(await apiClient.put(`/community-events/${id}/rsvp`, { response, guests }));
  },
};

export default eventService;
