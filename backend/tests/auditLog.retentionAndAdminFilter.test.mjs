import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import AuditLog from '../src/features/auditLog/auditLog.model.js';
import auditLogRepository from '../src/features/auditLog/auditLog.repository.js';
import auditLogService, {
  ALLOWED_ADMIN_ACTIONS,
  EXCLUDED_MEMBER_ACTIONS,
} from '../src/features/auditLog/auditLog.services.js';

describe('AuditLog: Community Admin Filtering & 30-Day Retention Policy', () => {
  const testOrgId = new mongoose.Types.ObjectId();
  const testAdminId = new mongoose.Types.ObjectId();
  const testMemberId = new mongoose.Types.ObjectId();

  before(async () => {
    // If mongoose not connected, connect to in-memory / local test mongodb if available, or mock
    if (mongoose.connection.readyState === 0) {
      const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gated_community_test';
      try {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 });
      } catch {
        // Run with mock/stub if local mongo daemon is unreachable
      }
    }
  });

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await AuditLog.deleteMany({ targetId: testOrgId }).catch(() => {});
    }
  });

  test('1. Model Schema defines 30-day (2,592,000s) TTL index on createdAt', () => {
    const indexes = AuditLog.schema.indexes();
    const ttlIndex = indexes.find(
      ([fields, options]) => fields.createdAt === 1 && options?.expireAfterSeconds === 2592000
    );

    assert.ok(ttlIndex, 'AuditLog schema must have a TTL index on createdAt with expireAfterSeconds: 2592000');
    assert.equal(ttlIndex[1].expireAfterSeconds, 30 * 24 * 60 * 60);
  });

  test('2. Allowed Administrative Actions include Platform and Community Admin actions', () => {
    // Platform Admin Actions
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('ORGANIZATION_CREATED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('ORG_STATUS_CHANGED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('CONTRACT_OWNER_ASSIGNED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('PROVISIONING_STARTED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('PROVISIONING_COMPLETED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('PROVISIONING_FAILED'));

    // Community Admin Actions
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('NOTICE_CREATED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('NOTICE_PUBLISHED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('NOTICE_DELETED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('POLL_CREATED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('POLL_FINALIZED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('EXPENSE_PAYMENT_RECONCILED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('AMENITY_SETTINGS_UPDATED'));
    assert.ok(ALLOWED_ADMIN_ACTIONS.has('COMPLAINT_SETTINGS_UPDATED'));
  });

  test('3. Excluded Member Actions set contains non-admin resident interactions', () => {
    assert.ok(EXCLUDED_MEMBER_ACTIONS.has('NOTICE_ACKNOWLEDGED'));
    assert.ok(EXCLUDED_MEMBER_ACTIONS.has('NOTICE_REACTION_ADDED'));
    assert.ok(EXCLUDED_MEMBER_ACTIONS.has('NOTICE_COMMENTED'));
    assert.ok(EXCLUDED_MEMBER_ACTIONS.has('POLL_VOTE_ADDED'));
    assert.ok(EXCLUDED_MEMBER_ACTIONS.has('POLL_VOTE_REMOVED'));
  });

  test('4. auditLogService.logEvent rejects member interactions immediately', async () => {
    // Intercept repository.create to ensure it is never reached
    let repoCalled = false;
    const origCreate = auditLogRepository.create;
    auditLogRepository.create = async () => {
      repoCalled = true;
      return {};
    };

    try {
      const res1 = await auditLogService.logEvent({
        actorId: testMemberId,
        action: 'NOTICE_REACTION_ADDED',
        targetId: testOrgId,
        metadata: { reaction: 'LIKE' },
      });
      assert.strictEqual(res1, null, 'NOTICE_REACTION_ADDED must be discarded');
      assert.strictEqual(repoCalled, false);

      const res2 = await auditLogService.logEvent({
        actorId: testMemberId,
        action: 'NOTICE_ACKNOWLEDGED',
        targetId: testOrgId,
      });
      assert.strictEqual(res2, null, 'NOTICE_ACKNOWLEDGED must be discarded');
      assert.strictEqual(repoCalled, false);

      const res3 = await auditLogService.logEvent({
        actorId: testMemberId,
        action: 'POLL_VOTE_ADDED',
        targetId: testOrgId,
      });
      assert.strictEqual(res3, null, 'POLL_VOTE_ADDED must be discarded');
      assert.strictEqual(repoCalled, false);

      const res4 = await auditLogService.logEvent({
        actorId: testMemberId,
        action: 'POLL_VOTE_REMOVED',
        targetId: testOrgId,
      });
      assert.strictEqual(res4, null, 'POLL_VOTE_REMOVED must be discarded');
      assert.strictEqual(repoCalled, false);

      const res5 = await auditLogService.logEvent({
        actorId: testMemberId,
        action: 'UNKNOWN_MEMBER_RANDOM_ACTION',
        targetId: testOrgId,
      });
      assert.strictEqual(res5, null, 'Unwhitelisted action must be discarded');
      assert.strictEqual(repoCalled, false);
    } finally {
      auditLogRepository.create = origCreate;
    }
  });

  test('5. auditLogService.logEvent accepts authorized Community Admin actions', async () => {
    let capturedData = null;
    const origCreate = auditLogRepository.create;
    auditLogRepository.create = async (data) => {
      capturedData = data;
      return { _id: new mongoose.Types.ObjectId(), ...data };
    };

    try {
      const result = await auditLogService.logEvent({
        actorId: testAdminId,
        action: 'NOTICE_PUBLISHED',
        targetId: testOrgId,
        metadata: { title: 'Emergency Water Maintenance' },
      });

      assert.ok(result);
      assert.ok(capturedData);
      assert.equal(capturedData.action, 'NOTICE_PUBLISHED');
      assert.equal(capturedData.metadata.title, 'Emergency Water Maintenance');
    } finally {
      auditLogRepository.create = origCreate;
    }
  });

  test('6. findAllPaginated enforces strict 30-day retention cutoff in aggregate query', async () => {
    let capturedPipeline = null;
    const origAggregate = AuditLog.aggregate;
    AuditLog.aggregate = async (pipeline) => {
      capturedPipeline = pipeline;
      return [{ metadata: [{ total: 1 }], data: [{ _id: '123', action: 'NOTICE_CREATED' }] }];
    };

    try {
      const result = await auditLogRepository.findAllPaginated(testOrgId, 1, 10);
      assert.ok(result);
      assert.ok(capturedPipeline);

      const matchStage = capturedPipeline.find((stage) => stage.$match)?.$match;
      assert.ok(matchStage);
      assert.ok(matchStage.createdAt);
      assert.ok(matchStage.createdAt.$gte);

      // Verify the cutoff timestamp is roughly 30 days in the past (within 5 seconds tolerance)
      const expectedThirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const actualCutoff = matchStage.createdAt.$gte.getTime();
      assert.ok(
        Math.abs(actualCutoff - expectedThirtyDaysAgo) < 5000,
        `Cutoff should be within 5 seconds of 30 days ago. Actual: ${actualCutoff}, Expected: ${expectedThirtyDaysAgo}`
      );
    } finally {
      AuditLog.aggregate = origAggregate;
    }
  });

  test('7. purgeExpiredLogs deletes documents older than cutoffDate', async () => {
    let capturedQuery = null;
    const origDeleteMany = AuditLog.deleteMany;
    AuditLog.deleteMany = async (query) => {
      capturedQuery = query;
      return { deletedCount: 15 };
    };

    try {
      const res = await auditLogService.purgeExpiredLogs();
      assert.equal(res.deletedCount, 15);
      assert.ok(capturedQuery);
      assert.ok(capturedQuery.createdAt);
      assert.ok(capturedQuery.createdAt.$lt);

      const expectedCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      assert.ok(Math.abs(capturedQuery.createdAt.$lt.getTime() - expectedCutoff) < 5000);
    } finally {
      AuditLog.deleteMany = origDeleteMany;
    }
  });
});
