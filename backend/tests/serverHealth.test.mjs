import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDiskForecast,
  getRamUsage,
  getCpuUsagePercent,
} from '../src/features/serverHealth/serverHealth.service.js';

test('getRamUsage returns valid byte counts and percentage', () => {
  const ram = getRamUsage();
  assert.ok(ram.totalBytes > 0);
  assert.ok(ram.usedBytes >= 0);
  assert.ok(ram.usedPercent >= 0 && ram.usedPercent <= 100);
});

test('getCpuUsagePercent returns a number between 0 and 100', () => {
  getCpuUsagePercent();
  const cpu = getCpuUsagePercent();
  assert.equal(typeof cpu, 'number');
  assert.ok(cpu >= 0 && cpu <= 100);
});

test('computeDiskForecast triggers 2-week early alert when daysUntilFull <= 14', () => {
  const GB = 1024 * 1024 * 1024;
  const now = Date.now();
  const snapshots = [
    { diskUsedBytes: 50 * GB, createdAt: new Date(now - 2 * 24 * 60 * 60 * 1000) },
    { diskUsedBytes: 60 * GB, createdAt: new Date(now) },
  ];
  // 5 GB/day growth, 50 GB free -> 10 days until full (<= 14 -> early alert)
  const currentDisk = {
    totalBytes: 110 * GB,
    usedBytes: 60 * GB,
    freeBytes: 50 * GB,
    usedPercent: 54.5,
  };

  const forecast = computeDiskForecast(currentDisk, snapshots);
  assert.equal(forecast.daysUntilFull, 10);
  assert.equal(forecast.isEarlyAlert, true);
});

test('computeDiskForecast does not trigger early alert when daysUntilFull > 14 and usage < 85%', () => {
  const GB = 1024 * 1024 * 1024;
  const now = Date.now();
  const snapshots = [
    { diskUsedBytes: 50 * GB, createdAt: new Date(now - 2 * 24 * 60 * 60 * 1000) },
    { diskUsedBytes: 52 * GB, createdAt: new Date(now) },
  ];
  // 1 GB/day growth, 100 GB free -> 100 days until full
  const currentDisk = {
    totalBytes: 152 * GB,
    usedBytes: 52 * GB,
    freeBytes: 100 * GB,
    usedPercent: 34.2,
  };

  const forecast = computeDiskForecast(currentDisk, snapshots);
  assert.equal(forecast.daysUntilFull, 100);
  assert.equal(forecast.isEarlyAlert, false);
});
