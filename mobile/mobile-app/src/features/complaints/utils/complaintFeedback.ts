import { Complaint } from '../types';

export const hasTicketRating = (complaint: Complaint): boolean =>
  Boolean(
    complaint?.feedback?.overallRating ||
      (complaint?.feedback as any)?.rating ||
      complaint?.feedback?.remarks
  );

export const isGeneralFeedbackTicket = (complaint: Complaint): boolean =>
  String(complaint?.category || '').trim().toLowerCase() === 'feedback';

export const getFeedbackTimestamp = (complaint: Complaint): string | undefined =>
  complaint?.feedback?.feedbackDate || complaint?.updatedAt || complaint?.createdAt;

/**
 * Returns a deduplicated, newest-first list containing both:
 * 1. Completed tickets that have resident star ratings / review remarks.
 * 2. General resident feedback tickets submitted with category "Feedback".
 */
export const getFeedbackItems = (complaints: Complaint[]): Complaint[] => {
  if (!Array.isArray(complaints)) return [];

  const seen = new Set<string>();
  const items: Complaint[] = [];

  for (const complaint of complaints) {
    if (!complaint) continue;
    const key = complaint._id || complaint.complaintNumber;
    if (key && seen.has(key)) continue;

    if (hasTicketRating(complaint) || isGeneralFeedbackTicket(complaint)) {
      if (key) seen.add(key);
      items.push(complaint);
    }
  }

  return items.sort((a, b) => {
    const tA = new Date(getFeedbackTimestamp(a) || 0).getTime();
    const tB = new Date(getFeedbackTimestamp(b) || 0).getTime();
    return (Number.isNaN(tB) ? 0 : tB) - (Number.isNaN(tA) ? 0 : tA);
  });
};
