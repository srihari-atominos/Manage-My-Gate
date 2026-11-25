import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import AuditLogSetting from '../src/features/auditLogSetting/auditLogSetting.model.js';
import auditLogSettingRepository from '../src/features/auditLogSetting/auditLogSetting.repository.js';
import auditLogSettingService from '../src/features/auditLogSetting/auditLogSetting.service.js';
import auditLogService from '../src/features/auditLog/auditLog.services.js';
import auditLogRepository from '../src/features/auditLog/auditLog.repository.js';

describe('AuditLogSetting: Platform Admin Dynamic Retention Setting', () => {
  before(async () => {
    if (mongoose.connection.readyState === 0) {
      const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gated_community_test';
      try {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 });
      } catch {
        // Fallback for mocked mode
      }
    }
  });

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await AuditLogSetting.deleteMany({}).catch(() => {});
    }
  });

  test('1. Model Schema validates retentionDays bounds', () => {
    const setting = new AuditLogSetting({ retentionDays: 30 });
    assert.equal(setting.retentionDays, 30);
    assert.equal(setting.autoDeleteEnabled, true);

    const invalidSetting = new AuditLogSetting({ retentionDays: -5 });
    const err = invalidSetting.validateSync();
    assert.ok(err);
    assert.ok(err.errors.retentionDays);
  });

  test('2. auditLogSettingService.getRetentionDays returns default 30 when uninitialized', async () => {
    const origGet = auditLogSettingRepository.getSettings;
    auditLogSettingRepository.getSettings = async () => ({ retentionDays: 30 });

    try {
      auditLogSettingService._cachedRetentionDays = null;
      const days = await auditLogSettingService.getRetentionDays();
      assert.equal(days, 30);
    } finally {
      auditLogSettingRepository.getSettings = origGet;
    }
  });

  test('3. auditLogSettingService.updateSettings rejects invalid days (< 1 or > 3650)', async () => {
    await assert.rejects(
      async () => {
        await auditLogSettingService.updateSettings({ retentionDays: 0 });
      },
      (err) => {
        assert.equal(err.statusCode, 400);
        assert.match(err.message, /between 1 and 3,650/);
        return true;
      }
    );

    await assert.rejects(
      async () => {
        await auditLogSettingService.updateSettings({ retentionDays: 5000 });
      },
      (err) => {
        assert.equal(err.statusCode, 400);
        assert.match(err.message, /between 1 and 3,650/);
        return true;
      }
    );
  });

  test('4. auditLogSettingService.updateSettings persists valid retentionDays and updates cache', async () => {
    let savedData = null;
    let auditEventLogged = null;

    const origUpdate = auditLogSettingRepository.updateSettings;
    const origGet = auditLogSettingRepository.getSettings;
    const origLog = auditLogService.logEvent;

    auditLogSettingRepository.getSettings = async () => ({ retentionDays: 30 });
    auditLogSettingRepository.updateSettings = async (data) => {
      savedData = data;
      return { retentionDays: data.retentionDays, autoDeleteEnabled: data.autoDeleteEnabled };
    };
    auditLogService.logEvent = async (event) => {
      auditEventLogged = event;
      return {};
    };

    try {
      const res = await auditLogSettingService.updateSettings({ retentionDays: 60 }, { userId: 'admin-123' });
      assert.equal(res.retentionDays, 60);
      assert.equal(savedData.retentionDays, 60);

      // Verify cached value is updated
      const cached = await auditLogSettingService.getRetentionDays();
      assert.equal(cached, 60);

      // Verify audit event was broadcast
      assert.ok(auditEventLogged);
      assert.equal(auditEventLogged.action, 'AUDIT_LOG_RETENTION_SETTINGS_UPDATED');
      assert.equal(auditEventLogged.metadata.newDays, 60);
    } finally {
      auditLogSettingRepository.updateSettings = origUpdate;
      auditLogSettingRepository.getSettings = origGet;
      auditLogService.logEvent = origLog;
    }
  });

  test('5. auditLogRepository.findAllPaginated uses dynamic retentionDays', async () => {
    let capturedPipeline = null;
    const origAggregate = mongoose.model('AuditLog').aggregate;
    mongoose.model('AuditLog').aggregate = async (pipeline) => {
      capturedPipeline = pipeline;
      return [{ metadata: [{ total: 0 }], data: [] }];
    };

    try {
      const testOrgId = new mongoose.Types.ObjectId();
      await auditLogRepository.findAllPaginated(testOrgId, 1, 10, { retentionDays: 60 });
      assert.ok(capturedPipeline);

      const matchStage = capturedPipeline.find((s) => s.$match)?.$match;
      assert.ok(matchStage);
      assert.ok(matchStage.createdAt);
      assert.ok(matchStage.createdAt.$gte);

      // Cutoff should be approximately 60 days ago
      const expectedCutoff = Date.now() - 60 * 24 * 60 * 60 * 1000;
      const actualCutoff = matchStage.createdAt.$gte.getTime();
      assert.ok(Math.abs(actualCutoff - expectedCutoff) < 5000);
    } finally {
      mongoose.model('AuditLog').aggregate = origAggregate;
    }
  });

  test('6. triggerPurge delegates to auditLogService.purgeExpiredLogs with dynamic cutoff', async () => {
    let passedCutoff = null;
    const origGetDays = auditLogSettingService.getRetentionDays;
    const origPurge = auditLogService.purgeExpiredLogs;

    auditLogSettingService.getRetentionDays = async () => 90;
    auditLogService.purgeExpiredLogs = async (cutoff) => {
      passedCutoff = cutoff;
      return { deletedCount: 8 };
    };

    try {
      const res = await auditLogSettingService.triggerPurge();
      assert.equal(res.deletedCount, 8);
      assert.ok(passedCutoff);

      const expectedCutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
      assert.ok(Math.abs(passedCutoff.getTime() - expectedCutoff) < 5000);
    } finally {
      auditLogSettingService.getRetentionDays = origGetDays;
      auditLogService.purgeExpiredLogs = origPurge;
    }
  });
});
