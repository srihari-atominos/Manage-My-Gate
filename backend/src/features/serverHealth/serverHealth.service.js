import os from 'os';
import fs from 'fs/promises';
import serverHealthRepository from './serverHealth.repository.js';
import serverHealthEvents from './serverHealth.events.js';

const EARLY_ALERT_DAYS = 14;
const FALLBACK_DISK_PERCENT_THRESHOLD = 85;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

let prevCpuInfo = null;
let metricsInterval = null;
let lastAlertEmittedAt = 0;

function sampleCpuTimes() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    for (const type of Object.keys(cpu.times)) {
      total += cpu.times[type];
    }
    idle += cpu.times.idle;
  }
  return { idle, total };
}

export function getCpuUsagePercent() {
  const current = sampleCpuTimes();
  if (!prevCpuInfo) {
    prevCpuInfo = current;
    return 0;
  }
  const idleDiff = current.idle - prevCpuInfo.idle;
  const totalDiff = current.total - prevCpuInfo.total;
  prevCpuInfo = current;
  if (totalDiff <= 0) return 0;
  const usage = ((totalDiff - idleDiff) / totalDiff) * 100;
  return Math.round(Math.max(0, Math.min(100, usage)) * 10) / 10;
}

export function getRamUsage() {
  const totalBytes = os.totalmem();
  const freeBytes = os.freemem();
  const usedBytes = totalBytes - freeBytes;
  const usedPercent = totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 1000) / 10 : 0;
  return { totalBytes, usedBytes, freeBytes, usedPercent };
}

export async function getDiskUsage(targetPath = process.cwd()) {
  const stats = await fs.statfs(targetPath);
  const blockSize = stats.bsize || 4096;
  const totalBytes = stats.blocks * blockSize;
  const freeBytes = stats.bavail * blockSize;
  const usedBytes = Math.max(0, totalBytes - freeBytes);
  const usedPercent = totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 1000) / 10 : 0;
  return { totalBytes, usedBytes, freeBytes, usedPercent };
}

/**
 * Computes 2-week (14-day) early disk-full forecast from historical snapshots.
 */
export function computeDiskForecast(currentDisk, snapshots = []) {
  let daysUntilFull = null;
  let avgDailyGrowthBytes = 0;

  if (snapshots.length >= 2) {
    const oldest = snapshots[0];
    const newest = snapshots[snapshots.length - 1];
    const elapsedDays = (new Date(newest.createdAt).getTime() - new Date(oldest.createdAt).getTime()) / MS_PER_DAY;
    if (elapsedDays >= 0.5) {
      const growthBytes = newest.diskUsedBytes - oldest.diskUsedBytes;
      avgDailyGrowthBytes = growthBytes / elapsedDays;
      if (avgDailyGrowthBytes > 0) {
        daysUntilFull = Math.max(0, Math.round((currentDisk.freeBytes / avgDailyGrowthBytes) * 10) / 10);
      }
    }
  }

  const isEarlyAlert =
    (daysUntilFull !== null && daysUntilFull <= EARLY_ALERT_DAYS) ||
    currentDisk.usedPercent >= FALLBACK_DISK_PERCENT_THRESHOLD;

  return {
    ...currentDisk,
    avgDailyGrowthBytes: Math.round(avgDailyGrowthBytes),
    daysUntilFull,
    earlyAlertThresholdDays: EARLY_ALERT_DAYS,
    isEarlyAlert,
  };
}

class ServerHealthService {
  async getCurrentHealth() {
    const cpuPercent = getCpuUsagePercent();
    const ram = getRamUsage();
    const disk = await getDiskUsage();
    const snapshots = await serverHealthRepository.getRecentSnapshots(14);
    const diskForecast = computeDiskForecast(disk, snapshots);

    return {
      cpuPercent,
      ram,
      disk: diskForecast,
      timestamp: new Date().toISOString(),
    };
  }

  async recordSnapshot() {
    const cpuPercent = getCpuUsagePercent();
    const ram = getRamUsage();
    const disk = await getDiskUsage();

    await serverHealthRepository.saveSnapshot({
      diskTotalBytes: disk.totalBytes,
      diskUsedBytes: disk.usedBytes,
      diskFreeBytes: disk.freeBytes,
      diskUsedPercent: disk.usedPercent,
      cpuPercent,
      ramPercent: ram.usedPercent,
    });

    const snapshots = await serverHealthRepository.getRecentSnapshots(14);
    const forecast = computeDiskForecast(disk, snapshots);
    if (forecast.isEarlyAlert) {
      serverHealthEvents.emit('serverHealth:diskAlert', forecast);
    }
    return forecast;
  }

  startLiveMetricsStream(intervalMs = 3000) {
    if (metricsInterval) return;
    // Prime CPU baseline
    getCpuUsagePercent();

    metricsInterval = setInterval(async () => {
      try {
        const payload = await this.getCurrentHealth();
        serverHealthEvents.emit('serverHealth:metrics', payload);

        const now = Date.now();
        if (payload.disk.isEarlyAlert && now - lastAlertEmittedAt > 60 * 60 * 1000) {
          lastAlertEmittedAt = now;
          serverHealthEvents.emit('serverHealth:diskAlert', payload.disk);
        }
      } catch {
        // Keep stream alive on transient read errors
      }
    }, intervalMs);

    if (metricsInterval.unref) {
      metricsInterval.unref();
    }
  }

  stopLiveMetricsStream() {
    if (metricsInterval) {
      clearInterval(metricsInterval);
      metricsInterval = null;
    }
  }
}

export default new ServerHealthService();
