import { submitContentReport } from '../services/contentReportService';
import issueReportService from '@/src/features/issueReport/services/issueReportService';

jest.mock('@/src/features/issueReport/services/issueReportService', () => ({
  __esModule: true,
  default: { submitReport: jest.fn() },
}));
jest.mock('@/src/features/issueReport/utils/technicalContext', () => ({
  getTechnicalContext: () => ({ platform: 'ios', appVersion: '1.0.9' }),
}));

describe('submitContentReport (App Store Guideline 1.2)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sends the report to the support pipeline with author, content and reason', async () => {
    (issueReportService.submitReport as jest.Mock).mockResolvedValue({ reportNumber: 'RPT-1' });

    const result = await submitContentReport({
      contentType: 'NOTICE_COMMENT',
      contentId: 'c1',
      authorId: 'u9',
      authorName: 'Bad Actor',
      excerpt: 'offensive   text\nhere',
      reason: 'Harassment or Bullying',
      feature: 'OTHER',
    });

    expect(result.reportNumber).toBe('RPT-1');
    const payload = (issueReportService.submitReport as jest.Mock).mock.calls[0][0];
    expect(payload.reportType).toBe('OTHER');
    expect(payload.feature).toBe('OTHER');
    expect(payload.title.length).toBeLessThanOrEqual(200);
    expect(payload.description).toContain('Content ID: c1');
    expect(payload.description).toContain('Author ID: u9');
    expect(payload.description).toContain('Reason: Harassment or Bullying');
    expect(payload.description).toContain('Excerpt: offensive text here');
    expect(payload.description.length).toBeGreaterThanOrEqual(10);
  });

  it('propagates delivery failures so the UI never claims a report was sent', async () => {
    (issueReportService.submitReport as jest.Mock).mockRejectedValue(new Error('network'));
    await expect(
      submitContentReport({ contentType: 'COMMUNITY_NOTE', contentId: 'n1', reason: 'Spam or Commercial Solicitation' })
    ).rejects.toThrow('network');
  });
});
