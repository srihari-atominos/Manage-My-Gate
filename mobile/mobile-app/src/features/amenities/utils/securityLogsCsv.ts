import { csvTime, toCsv, type CsvColumn } from '@/src/utils/csv';
import { fetchSecurityLogs, type SecurityLog, type SecurityLogFilterParams } from '../services/securityLogApi';

const EXPORT_PAGE = 200;

/** Every log that matches the search and type on screen, not only the pages scrolled so far. */
export async function fetchAllSecurityLogs({ search, scanType, status, amenityId, dateRange }: SecurityLogFilterParams): Promise<SecurityLog[]> {
  const chosen = Object.fromEntries(Object.entries({ search, scanType, status, amenityId, dateRange }).filter(([, value]) => value));
  const logs = new Map<string, SecurityLog>();
  for (let page = 1; ; page += 1) {
    const received: SecurityLog[] = (await fetchSecurityLogs({ ...chosen, page, limit: EXPORT_PAGE }))?.logs || [];
    // A scan made meanwhile pushes a row onto the next page as well.
    received.forEach((log) => logs.set(String(log._id), log));
    if (received.length < EXPORT_PAGE) return [...logs.values()];
  }
}

const COLUMNS: CsvColumn<SecurityLog>[] = [
  ['Time', (log) => csvTime(log.scanTime || log.createdAt)],
  ['Resident', (log) => log.residentName],
  ['Amenity', (log) => log.amenityName],
  ['Booking reference', (log) => log.bookingReference],
  ['Type', (log) => log.scanType],
  ['Result', (log) => log.status],
  ['Reason', (log) => log.reason],
  ['Remarks', (log) => log.remarks],
  ['Guard', (log) => log.guardName],
];

export const securityLogsCsv = (logs: SecurityLog[]): string => toCsv(COLUMNS, logs);
