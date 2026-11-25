import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import dockerLogService from '../src/features/dockerLog/dockerLog.service.js';

describe('DockerLogService: Decoupled Container Log Monitoring & Retention Diagnostics', () => {
  test('1. getMonitoredContainers returns all core community containers and retention policy', async () => {
    const res = await dockerLogService.getMonitoredContainers();
    assert.ok(res.containers, 'Should contain list of containers');
    assert.ok(Array.isArray(res.containers), 'Containers should be an array');
    assert.ok(res.containers.length >= 4, 'Should list at least 4 core system containers');

    const containerNames = res.containers.map((c) => c.name);
    assert.ok(containerNames.includes('nahom-backend'), 'Should monitor nahom-backend');
    assert.ok(containerNames.includes('mmg-mongodb'), 'Should monitor mmg-mongodb');
    assert.ok(containerNames.includes('mmg-redis'), 'Should monitor mmg-redis');
    assert.ok(containerNames.includes('nahom-frontend'), 'Should monitor nahom-frontend');
    assert.ok(containerNames.includes('nahom-log-cleaner'), 'Should monitor nahom-log-cleaner');

    assert.ok(res.retentionPolicy, 'Should return container retention policy');
    assert.equal(res.retentionPolicy.autoTruncateDays, 30);
    assert.equal(res.retentionPolicy.maxFileSize, '10m');
    assert.equal(res.retentionPolicy.maxFiles, 5);
  });

  test('2. getContainerLogs rejects unknown or illegal container names', async () => {
    await assert.rejects(
      async () => {
        await dockerLogService.getContainerLogs('malicious_container; rm -rf /', 50);
      },
      /Unauthorized or unknown container name/
    );
  });

  test('3. getContainerLogs returns safe sanitized log lines for whitelisted containers', async () => {
    const res = await dockerLogService.getContainerLogs('nahom-backend', 50);
    assert.equal(res.container, 'nahom-backend');
    assert.equal(res.lines, 50);
    assert.ok(Array.isArray(res.logs));
    assert.ok(res.logs.length > 0, 'Should return at least fallback diagnostic lines if docker CLI unavailable');
    assert.ok(res.retentionDays === 30);

    // Verify sanitization: no Bearer tokens in plain text
    res.logs.forEach((line) => {
      assert.ok(!line.includes('Bearer eyJ'), 'Logs must sanitize bearer tokens');
    });
  });
});
