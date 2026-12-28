import { Complaint } from '../types';
import {
  getFeedbackItems,
  hasTicketRating,
  isGeneralFeedbackTicket,
} from '../utils/complaintFeedback';

const makeComplaint = (overrides: Partial<Complaint>): Complaint => ({
  _id: 'id-1',
  complaintNumber: 'CMP-1',
  residentId: 'res-1',
  category: 'Plumbing',
  title: 'Test ticket',
  priority: 'Medium',
  status: 'Open',
  createdAt: '2026-10-01T10:00:00.000Z',
  ...overrides,
});

describe('complaintFeedback utility', () => {
  it('detects ticket ratings and general feedback tickets accurately', () => {
    const rated = makeComplaint({ _id: '1', feedback: { overallRating: 5, remarks: 'Great!' } });
    const general = makeComplaint({ _id: '2', category: 'Feedback', description: 'Add EV chargers' });
    const normal = makeComplaint({ _id: '3', category: 'Electrical' });

    expect(hasTicketRating(rated)).toBe(true);
    expect(isGeneralFeedbackTicket(rated)).toBe(false);

    expect(hasTicketRating(general)).toBe(false);
    expect(isGeneralFeedbackTicket(general)).toBe(true);

    expect(hasTicketRating(normal)).toBe(false);
    expect(isGeneralFeedbackTicket(normal)).toBe(false);
  });

  it('returns deduplicated feedback items sorted newest-first', () => {
    const olderGeneral = makeComplaint({
      _id: 'old',
      complaintNumber: 'CMP-10',
      category: 'feedback',
      createdAt: '2026-10-01T08:00:00.000Z',
    });
    const newerRated = makeComplaint({
      _id: 'new',
      complaintNumber: 'CMP-20',
      feedback: { overallRating: 4, feedbackDate: '2026-10-05T12:00:00.000Z' },
      createdAt: '2026-09-20T08:00:00.000Z',
    });
    const duplicate = makeComplaint({
      _id: 'new',
      complaintNumber: 'CMP-20',
      feedback: { overallRating: 4, feedbackDate: '2026-10-05T12:00:00.000Z' },
    });
    const normal = makeComplaint({ _id: 'norm', complaintNumber: 'CMP-30', category: 'Plumbing' });

    const result = getFeedbackItems([olderGeneral, normal, newerRated, duplicate]);
    expect(result.map((r) => r._id)).toEqual(['new', 'old']);
  });
});
