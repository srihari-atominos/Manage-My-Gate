import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { deleteUploadedFiles, purgeOlderFilesInDir } from '../src/utils/uploadCleanup.utils.js';
import complaintService from '../src/features/complaint/complaint.service.js';
import complaintRepository from '../src/features/complaint/complaint.repository.js';
import issueReportService from '../src/features/issueReport/issueReport.service.js';
import issueReportRepository from '../src/features/issueReport/issueReport.repository.js';
import visitorLogService from '../src/features/visitorLog/visitorLog.service.js';
import visitorLogRepository from '../src/features/visitorLog/visitorLog.repository.js';
import blacklistService from '../src/features/blacklist/blacklist.service.js';
import noticeBoardService from '../src/features/noticeBoard/noticeBoard.service.js';
import noticeRepository from '../src/features/noticeBoard/noticeBoard.repository.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../');

test('deleteUploadedFiles deletes only files in the allowed directory and ignores missing/traversal paths', async () => {
  const relDir = 'uploads/test-cleanup-unit';
  const absDir = path.resolve(backendRoot, relDir);
  fs.mkdirSync(absDir, { recursive: true });

  const fileA = path.join(absDir, 'photo-a.jpg');
  const fileB = path.join(absDir, 'photo-b.png');
  fs.writeFileSync(fileA, 'abc');
  fs.writeFileSync(fileB, 'def');

  try {
    const res = await deleteUploadedFiles(
      ['/uploads/test-cleanup-unit/photo-a.jpg', 'photo-b.png', '/uploads/test-cleanup-unit/missing.jpg'],
      relDir
    );
    assert.equal(res.deletedCount, 2);
    assert.equal(fs.existsSync(fileA), false);
    assert.equal(fs.existsSync(fileB), false);
  } finally {
    fs.rmSync(absDir, { recursive: true, force: true });
  }
});

test('purgeOlderFilesInDir deletes old files and preserves recent or protected files', async () => {
  const relDir = 'uploads/test-cleanup-older';
  const absDir = path.resolve(backendRoot, relDir);
  fs.mkdirSync(absDir, { recursive: true });

  const oldFile = path.join(absDir, 'old.jpg');
  const protectedOldFile = path.join(absDir, 'blocked.jpg');
  const recentFile = path.join(absDir, 'recent.jpg');

  fs.writeFileSync(oldFile, '1');
  fs.writeFileSync(protectedOldFile, '2');
  fs.writeFileSync(recentFile, '3');

  const past = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
  fs.utimesSync(oldFile, past, past);
  fs.utimesSync(protectedOldFile, past, past);

  try {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const res = await purgeOlderFilesInDir(relDir, cutoff, (name) => name === 'blocked.jpg');
    assert.equal(res.deletedCount, 1);
    assert.equal(res.skippedCount, 1);
    assert.equal(fs.existsSync(oldFile), false);
    assert.equal(fs.existsSync(protectedOldFile), true);
    assert.equal(fs.existsSync(recentFile), true);
  } finally {
    fs.rmSync(absDir, { recursive: true, force: true });
  }
});

test('complaintService.purgeClosedComplaintAttachments deletes files and clears ticket attachments', async () => {
  const relDir = 'uploads/complaints';
  const absDir = path.resolve(backendRoot, relDir);
  fs.mkdirSync(absDir, { recursive: true });

  const testFile = path.join(absDir, 'test-closed-complaint-999.jpg');
  const testTimelineFile = path.join(absDir, 'test-closed-timeline-999.jpg');
  fs.writeFileSync(testFile, 'img1');
  fs.writeFileSync(testTimelineFile, 'img2');

  const origFind = complaintRepository.findClosedWithAttachmentsBefore;
  const origClear = complaintRepository.clearAttachmentsByIds;
  let clearedIds = [];

  complaintRepository.findClosedWithAttachmentsBefore = async () => [
    {
      _id: 'cmp-1',
      attachments: ['/uploads/complaints/test-closed-complaint-999.jpg'],
      timeline: [{ attachments: ['/uploads/complaints/test-closed-timeline-999.jpg'] }],
    },
  ];
  complaintRepository.clearAttachmentsByIds = async (ids) => {
    clearedIds = ids;
    return { modifiedCount: ids.length };
  };

  try {
    const result = await complaintService.purgeClosedComplaintAttachments(new Date());
    assert.equal(result.ticketsProcessed, 1);
    assert.equal(result.filesDeleted, 2);
    assert.deepEqual(clearedIds, ['cmp-1']);
    assert.equal(fs.existsSync(testFile), false);
    assert.equal(fs.existsSync(testTimelineFile), false);
  } finally {
    complaintRepository.findClosedWithAttachmentsBefore = origFind;
    complaintRepository.clearAttachmentsByIds = origClear;
    fs.rmSync(testFile, { force: true });
    fs.rmSync(testTimelineFile, { force: true });
  }
});

test('issueReportService.purgeDeletedReportAttachments deletes files and clears report attachments', async () => {
  const relDir = 'uploads/issueReports';
  const absDir = path.resolve(backendRoot, relDir);
  fs.mkdirSync(absDir, { recursive: true });

  const testFile = path.join(absDir, 'test-deleted-issue-999.png');
  fs.writeFileSync(testFile, 'img');

  const origFind = issueReportRepository.findDeletedWithAttachmentsBefore;
  const origClear = issueReportRepository.clearAttachmentsByIds;
  let clearedIds = [];

  issueReportRepository.findDeletedWithAttachmentsBefore = async () => [
    {
      _id: 'iss-1',
      attachments: [{ url: '/uploads/issueReports/test-deleted-issue-999.png' }],
    },
  ];
  issueReportRepository.clearAttachmentsByIds = async (ids) => {
    clearedIds = ids;
    return { modifiedCount: ids.length };
  };

  try {
    const result = await issueReportService.purgeDeletedReportAttachments(new Date());
    assert.equal(result.reportsProcessed, 1);
    assert.equal(result.filesDeleted, 1);
    assert.deepEqual(clearedIds, ['iss-1']);
    assert.equal(fs.existsSync(testFile), false);
  } finally {
    issueReportRepository.findDeletedWithAttachmentsBefore = origFind;
    issueReportRepository.clearAttachmentsByIds = origClear;
    fs.rmSync(testFile, { force: true });
  }
});

test('visitorLogService.purgeExpiredLogs removes expired visitor photos unless referenced by Blacklist', async () => {
  const relDir = 'uploads/visitors';
  const absDir = path.resolve(backendRoot, relDir);
  fs.mkdirSync(absDir, { recursive: true });

  const expiredFile = path.join(absDir, 'vis-test-expired-999.jpg');
  const blacklistFile = path.join(absDir, 'vis-test-blacklist-999.jpg');
  fs.writeFileSync(expiredFile, 'v1');
  fs.writeFileSync(blacklistFile, 'v2');

  const past = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
  fs.utimesSync(expiredFile, past, past);
  fs.utimesSync(blacklistFile, past, past);

  const origPurge = visitorLogRepository.purgeExpiredLogs;
  const origIsRef = blacklistService.isPhotoReferenced;

  visitorLogRepository.purgeExpiredLogs = async () => ({ deletedCount: 3 });
  blacklistService.isPhotoReferenced = async (url) => url.includes('vis-test-blacklist-999.jpg');

  try {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const result = await visitorLogService.purgeExpiredLogs(cutoff);
    assert.equal(result.deletedCount, 3);
    assert.equal(result.filesDeleted >= 1, true);
    assert.equal(fs.existsSync(expiredFile), false);
    assert.equal(fs.existsSync(blacklistFile), true);
  } finally {
    visitorLogRepository.purgeExpiredLogs = origPurge;
    blacklistService.isPhotoReferenced = origIsRef;
    fs.rmSync(expiredFile, { force: true });
    fs.rmSync(blacklistFile, { force: true });
  }
});

test('noticeBoardService.purgeExpiredNoticeAttachments deletes expired/archived and >30d orphaned files while keeping active files', async () => {
  const relDir = 'public/uploads/notices';
  const absDir = path.resolve(backendRoot, relDir);
  fs.mkdirSync(absDir, { recursive: true });

  const expiredNoticeFile = path.join(absDir, 'test-notice-expired-999.jpg');
  const deletedOrphanFile = path.join(absDir, 'test-notice-deleted-orphan-999.pdf');
  const activeNoticeFile = path.join(absDir, 'test-notice-active-999.jpg');

  fs.writeFileSync(expiredNoticeFile, 'n1');
  fs.writeFileSync(deletedOrphanFile, 'n2');
  fs.writeFileSync(activeNoticeFile, 'n3');

  const past = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
  fs.utimesSync(deletedOrphanFile, past, past);
  fs.utimesSync(activeNoticeFile, past, past);

  const origFind = noticeRepository.findClosedWithAttachmentsBefore;
  const origClear = noticeRepository.clearAttachmentsByIds;
  const origIsRef = noticeRepository.isAttachmentFilenameReferenced;
  let clearedIds = [];

  noticeRepository.findClosedWithAttachmentsBefore = async () => [
    {
      _id: 'not-1',
      image: '/public/uploads/notices/test-notice-expired-999.jpg',
      images: [],
      attachments: [],
    },
  ];
  noticeRepository.clearAttachmentsByIds = async (ids) => {
    clearedIds = ids;
    return { modifiedCount: ids.length };
  };
  noticeRepository.isAttachmentFilenameReferenced = async (filename) => filename === 'test-notice-active-999.jpg';

  try {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const result = await noticeBoardService.purgeExpiredNoticeAttachments(cutoff);
    assert.equal(result.noticesProcessed, 1);
    assert.equal(result.filesDeleted >= 2, true);
    assert.deepEqual(clearedIds, ['not-1']);
    assert.equal(fs.existsSync(expiredNoticeFile), false);
    assert.equal(fs.existsSync(deletedOrphanFile), false);
    assert.equal(fs.existsSync(activeNoticeFile), true);
  } finally {
    noticeRepository.findClosedWithAttachmentsBefore = origFind;
    noticeRepository.clearAttachmentsByIds = origClear;
    noticeRepository.isAttachmentFilenameReferenced = origIsRef;
    fs.rmSync(expiredNoticeFile, { force: true });
    fs.rmSync(deletedOrphanFile, { force: true });
    fs.rmSync(activeNoticeFile, { force: true });
  }
});
