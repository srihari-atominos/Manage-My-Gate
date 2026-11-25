import issueReportService from '@/src/features/issueReport/services/issueReportService';
import { getTechnicalContext } from '@/src/features/issueReport/utils/technicalContext';
import type { FeatureModule } from '@/src/features/issueReport/constants/issueReport.constants';

/**
 * User-generated content (UGC) reporting.
 *
 * App Store Review Guideline 1.2 requires a mechanism to report offensive content that
 * actually reaches the operator so it can be acted on in a timely way. Reports are submitted
 * to the existing `/support/reports` pipeline (validated, rate limited, numbered) so they land
 * in the same moderation queue the Nahom team already monitors.
 */
export type ReportableContentType = 'COMMUNITY_NOTE' | 'NOTICE_COMMENT' | 'NOTICE' | 'DIRECT_MESSAGE';

export interface ContentReportInput {
  contentType: ReportableContentType;
  contentId: string;
  authorId?: string;
  authorName?: string;
  /** Short excerpt of the reported content (truncated before sending). */
  excerpt?: string;
  /** Human readable reason label, e.g. "Harassment or Bullying". */
  reason: string;
  feature?: FeatureModule;
}

const CONTENT_LABEL: Record<ReportableContentType, string> = {
  COMMUNITY_NOTE: 'Community note',
  NOTICE_COMMENT: 'Notice comment',
  NOTICE: 'Notice',
  DIRECT_MESSAGE: 'Direct message conversation',
};

export async function submitContentReport(input: ContentReportInput): Promise<{ reportNumber: string }> {
  const label = CONTENT_LABEL[input.contentType];
  const excerpt = (input.excerpt || '').replace(/\s+/g, ' ').trim().slice(0, 500);

  const description = [
    `Objectionable content report (App Store Guideline 1.2).`,
    `Content type: ${label}`,
    `Content ID: ${input.contentId}`,
    `Author ID: ${input.authorId || 'unknown'}`,
    `Author name: ${input.authorName || 'unknown'}`,
    `Reason: ${input.reason}`,
    `Excerpt: ${excerpt || '(none)'}`,
  ].join('\n');

  const data = await issueReportService.submitReport({
    reportType: 'OTHER',
    feature: input.feature || 'COMMUNITY_DIRECTORY',
    title: `Content report: ${label} - ${input.reason}`.slice(0, 200),
    description,
    technicalContext: getTechnicalContext(),
  });

  return { reportNumber: data?.reportNumber };
}
